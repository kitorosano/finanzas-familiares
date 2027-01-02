import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';

import type { FastifyInstance } from 'fastify';

import { EMAIL_PATTERN } from '../../constants/patterns.js';
import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';
import {
  ARGON2_OPTIONS,
  AUTH_NEW_PASSWORD_MIN_LENGTH,
  AUTH_PASSWORD_MAX_LENGTH,
  AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH,
} from '../auth/auth.constants.js';
import {
  findUserByEmailWithClient,
  insertHouseholdMember,
  insertUser,
} from '../auth/auth.db.js';
import { createSessionWithClient } from '../auth/auth.service.js';
import type { SessionMetadata, SessionResult } from '../auth/auth.types.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';

import { HOUSEHOLD_ADMIN_ROLES } from './household.constants.js';
import {
  findInvitationByTokenHash,
  findInvitationByTokenHashForUpdate,
  getHouseholdInvitationByIdWithClient,
  incrementInvitationUses,
  insertHouseholdInvitation,
  listHouseholdInvitations,
  revokeHouseholdInvitation,
} from './invitation.db.js';
import type {
  AcceptInvitationBody,
  CreateInvitationBody,
  CreateInvitationResult,
  HouseholdInvitation,
  InvitationDbRow,
  InvitationRole,
  PublicInvitationDbRow,
  PublicInvitationInfo,
} from './invitation.types.js';

const EMAIL_REGEX = new RegExp(EMAIL_PATTERN);
const DAY_MS = 24 * 60 * 60 * 1000;

function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function mapInvitation(row: InvitationDbRow): HouseholdInvitation {
  return {
    id: row.id,
    role: row.role,
    invitedEmail: row.invited_email,
    maxUses: row.max_uses,
    usesCount: row.uses_count,
    expiresAt: row.expires_at.toISOString(),
    revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
    createdByName: row.created_by_name,
    createdAt: row.created_at.toISOString(),
    status: row.status,
  };
}

function assertAdminRole(memberRole: string): void {
  if (!HOUSEHOLD_ADMIN_ROLES.has(memberRole)) {
    throw new AppError(
      403,
      ERROR_CODES.HOUSEHOLD_ACCESS_DENIED,
      'No tenés permisos para gestionar invitaciones del hogar',
    );
  }
}

function assertInvitationUsable(
  row: PublicInvitationDbRow | undefined,
): asserts row is PublicInvitationDbRow {
  if (!row) {
    throw new AppError(
      404,
      ERROR_CODES.INVITATION_NOT_FOUND,
      'La invitación no existe o el enlace no es válido',
    );
  }

  if (row.revoked_at !== null) {
    throw new AppError(
      410,
      ERROR_CODES.INVITATION_REVOKED,
      'Esta invitación fue revocada por un administrador del hogar',
    );
  }

  if (row.expires_at.getTime() <= Date.now()) {
    throw new AppError(
      410,
      ERROR_CODES.INVITATION_EXPIRED,
      'Esta invitación ya venció',
    );
  }

  if (row.uses_count >= row.max_uses) {
    throw new AppError(
      410,
      ERROR_CODES.INVITATION_ALREADY_USED,
      'Esta invitación ya alcanzó su límite de usos',
    );
  }
}

export async function listInvitations(
  scope: HouseholdScope,
  memberRole: string,
): Promise<HouseholdInvitation[]> {
  assertAdminRole(memberRole);

  const rows = await listHouseholdInvitations(scope.householdId);
  return rows.map(mapInvitation);
}

export async function createInvitation(
  scope: HouseholdScope,
  memberRole: string,
  body: CreateInvitationBody,
): Promise<CreateInvitationResult> {
  assertAdminRole(memberRole);

  const role: InvitationRole = body.role ?? 'member';
  if (role !== 'admin' && role !== 'member') {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_INVITATION_ROLE,
      'El rol de la invitación no es válido',
    );
  }

  const expiresInDays = body.expiresInDays ?? 7;
  if (
    !Number.isInteger(expiresInDays) ||
    expiresInDays < 1 ||
    expiresInDays > 30
  ) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_INVITATION_EXPIRY,
      'La expiración debe estar entre 1 y 30 días',
    );
  }

  const maxUses = body.maxUses ?? 1;
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 20) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'La cantidad máxima de usos debe estar entre 1 y 20',
    );
  }

  let invitedEmail: string | null = null;
  if (body.invitedEmail !== undefined && body.invitedEmail !== null) {
    const normalized = body.invitedEmail.trim().toLowerCase();
    if (normalized.length > 0) {
      if (!EMAIL_REGEX.test(normalized)) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          'El correo electrónico invitado no es válido',
        );
      }
      invitedEmail = normalized;
    }
  }

  const inviteToken = randomBytes(32).toString('base64url');
  const tokenHash = hashInviteToken(inviteToken);
  const expiresAt = new Date(Date.now() + expiresInDays * DAY_MS);

  const invitation = await withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const invitationId = await insertHouseholdInvitation(client, {
      householdId: scope.householdId,
      tokenHash,
      role,
      invitedEmail,
      maxUses,
      expiresAt,
      createdBy: scope.userId,
    });

    if (!invitationId) {
      throw new Error('Could not create household invitation');
    }

    const created = await getHouseholdInvitationByIdWithClient(
      client,
      scope.householdId,
      invitationId,
    );

    if (!created) {
      throw new Error('Created household invitation could not be retrieved');
    }

    await writeAuditLog(client, scope, {
      action: 'create',
      entityName: 'household_invitations',
      entityId: invitationId,
      newValues: {
        role: created.role,
        invitedEmail: created.invited_email,
        maxUses: created.max_uses,
        expiresAt: created.expires_at.toISOString(),
      },
    });

    return mapInvitation(created);
  });

  return {
    invitation,
    inviteToken,
    invitePath: `/unirse/${inviteToken}`,
  };
}

export async function revokeInvitation(
  scope: HouseholdScope,
  memberRole: string,
  invitationId: string,
): Promise<HouseholdInvitation> {
  assertAdminRole(memberRole);

  return withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const revokedId = await revokeHouseholdInvitation(
      client,
      scope.householdId,
      invitationId,
    );

    if (!revokedId) {
      throw new AppError(
        404,
        ERROR_CODES.INVITATION_NOT_FOUND,
        'No se encontró una invitación activa con ese identificador',
      );
    }

    const updated = await getHouseholdInvitationByIdWithClient(
      client,
      scope.householdId,
      revokedId,
    );

    if (!updated) {
      throw new Error('Revoked household invitation could not be retrieved');
    }

    await writeAuditLog(client, scope, {
      action: 'void',
      entityName: 'household_invitations',
      entityId: revokedId,
      oldValues: {
        revokedAt: null,
      },
      newValues: {
        status: updated.status,
        revokedAt: updated.revoked_at?.toISOString() ?? null,
      },
    });

    return mapInvitation(updated);
  });
}

export async function getPublicInvitationInfo(
  rawToken: string,
): Promise<PublicInvitationInfo> {
  const tokenHash = hashInviteToken(rawToken);
  const invitation = await findInvitationByTokenHash(tokenHash);

  assertInvitationUsable(invitation);

  return {
    householdName: invitation.household_name,
    role: invitation.role,
    invitedEmail: invitation.invited_email,
    expiresAt: invitation.expires_at.toISOString(),
  };
}

export async function acceptInvitation(
  app: FastifyInstance,
  rawToken: string,
  body: AcceptInvitationBody,
  metadata: SessionMetadata,
): Promise<SessionResult> {
  const displayName = body.displayName.trim();
  if (
    displayName.length === 0 ||
    displayName.length > AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH
  ) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_DISPLAY_NAME,
      'El nombre debe tener entre 1 y 120 caracteres',
    );
  }

  if (
    body.password.trim().length === 0 ||
    body.password.length < AUTH_NEW_PASSWORD_MIN_LENGTH ||
    body.password.length > AUTH_PASSWORD_MAX_LENGTH
  ) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_PASSWORD,
      'La contraseña debe tener entre 8 y 128 caracteres',
    );
  }

  const normalizedEmail = body.email.trim().toLowerCase();
  const tokenHash = hashInviteToken(rawToken);
  const passwordHash = await argon2.hash(body.password, ARGON2_OPTIONS);

  try {
    return await withTransaction(async (client) => {
      const invitation = await findInvitationByTokenHashForUpdate(
        client,
        tokenHash,
      );

      assertInvitationUsable(invitation);

      if (
        invitation.invited_email !== null &&
        invitation.invited_email.trim().toLowerCase() !== normalizedEmail
      ) {
        throw new AppError(
          400,
          ERROR_CODES.INVITATION_EMAIL_MISMATCH,
          'Esta invitación está restringida a otro correo electrónico',
        );
      }

      const existingUser = await findUserByEmailWithClient(
        client,
        normalizedEmail,
      );

      if (existingUser) {
        throw new AppError(
          409,
          ERROR_CODES.EMAIL_ALREADY_EXISTS,
          'Ya existe una cuenta con ese correo electrónico. La pertenencia a múltiples hogares estará disponible en una próxima versión.',
        );
      }

      const user = await insertUser(
        client,
        normalizedEmail,
        displayName,
        passwordHash,
      );

      if (!user) {
        throw new Error('Could not create user');
      }

      await insertHouseholdMember(
        client,
        invitation.household_id,
        user.id,
        invitation.role,
      );

      const nextUsesCount = await incrementInvitationUses(
        client,
        invitation.id,
      );

      if (nextUsesCount === undefined) {
        throw new AppError(
          410,
          ERROR_CODES.INVITATION_ALREADY_USED,
          'Esta invitación ya alcanzó su límite de usos',
        );
      }

      await setAuditActor(client, user.id);
      await writeAuditLog(
        client,
        {
          householdId: invitation.household_id,
          userId: user.id,
        },
        {
          action: 'update',
          entityName: 'household_invitations',
          entityId: invitation.id,
          oldValues: {
            usesCount: invitation.uses_count,
          },
          newValues: {
            usesCount: nextUsesCount,
            acceptedByUserId: user.id,
            role: invitation.role,
          },
        },
      );

      return createSessionWithClient(
        client,
        app,
        {
          id: user.id,
          email: user.email,
          displayName: user.display_name,
        },
        {
          household_id: invitation.household_id,
          household_name: invitation.household_name,
          base_currency_code: invitation.base_currency_code,
          role: invitation.role,
        },
        metadata,
      );
    });
  } catch (error) {
    const pgError = error as { code?: string; constraint?: string };
    if (pgError?.code === '23505' && pgError?.constraint === 'users_email_unique') {
      throw new AppError(
        409,
        ERROR_CODES.EMAIL_ALREADY_EXISTS,
        'Ya existe una cuenta con ese correo electrónico. La pertenencia a múltiples hogares estará disponible en una próxima versión.',
      );
    }

    throw error;
  }
}

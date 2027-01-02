import argon2 from 'argon2';

import type { FastifyInstance } from 'fastify';

import type { PoolClient } from 'pg';

import { env } from '../../config/env.js';
import { db } from '../../db/pool.js';
import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';
import { seedDefaultHouseholdCategories } from '../categories/category.db.js';
import {
  isActiveCurrency,
  isSupportedPgTimeZone,
} from '../households/household.db.js';
import {
  normalizeAndValidateTimeZone,
  normalizeHouseholdName,
} from '../households/household.utils.js';
import {
  consumeRefreshToken,
  createRefreshToken as insertRefreshToken,
  createSession as insertSession,
  findRefreshSessionForUpdate,
  findUserByEmail,
  findUserByEmailWithClient,
  findUserPasswordById,
  findUserPasswordForUpdate,
  findUserProfileForUpdate,
  insertHousehold,
  insertHouseholdMember,
  insertReplacementRefreshToken,
  insertUser,
  linkReplacementRefreshToken,
  listUserHouseholds,
  revokeOtherUserRefreshTokens,
  revokeOtherUserSessions,
  revokeRefreshTokensForSession,
  revokeRefreshTokensOnLogout,
  revokeSessionForInactiveUser,
  revokeSessionOnLogout,
  revokeSessionOnRefreshTokenReuse,
  updateSessionLastUsed,
  updateUserDisplayName,
  updateUserPasswordHash,
} from './auth.db.js';
import {
  ARGON2_OPTIONS,
  AUTH_NEW_PASSWORD_MIN_LENGTH,
  AUTH_PASSWORD_MAX_LENGTH,
  AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH,
  REFRESH_TTL_MS,
} from './auth.constants.js';
import {
  createAccessToken,
  createAuthResponse,
  createRefreshToken,
  getDummyPasswordHash,
  hashRefreshToken,
  invalidCredentialsError,
  rollbackSafely,
} from './auth.utils.js';

import type {
  AuthUser,
  ChangePasswordBody,
  HouseholdRow,
  RegisterBody,
  SessionMetadata,
  SessionResult,
  UpdateProfileBody,
} from './auth.types.js';

export async function createSessionWithClient(
  client: PoolClient,
  app: FastifyInstance,
  user: AuthUser,
  household: HouseholdRow,
  metadata: SessionMetadata,
): Promise<SessionResult> {
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  const session = await insertSession(
    client,
    household.household_id,
    user.id,
    expiresAt,
    metadata.ipAddress,
    metadata.userAgent,
  );

  const sessionId = session?.id;

  if (!sessionId) {
    throw new Error('Could not create authentication session');
  }

  const refreshToken = createRefreshToken();

  await insertRefreshToken(
    client,
    sessionId,
    hashRefreshToken(refreshToken),
    expiresAt,
  );

  const accessToken = createAccessToken(
    app,
    user.id,
    sessionId,
    household.household_id,
  );

  return {
    refreshToken,
    accessToken,
    authResponse: createAuthResponse(accessToken, user, {
      id: household.household_id,
      name: household.household_name,
      baseCurrencyCode: household.base_currency_code,
      role: household.role,
    }),
  };
}

export async function registerUser(
  app: FastifyInstance,
  body: RegisterBody,
  metadata: SessionMetadata,
): Promise<SessionResult> {
  if (!env.allowPublicRegistration) {
    throw new AppError(
      403,
      ERROR_CODES.PUBLIC_REGISTRATION_DISABLED,
      'El registro público está deshabilitado actualmente. Solicitá una invitación a un hogar.',
    );
  }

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
  const householdName = normalizeHouseholdName(body.householdName);
  const baseCurrencyCode = body.baseCurrencyCode ?? 'UYU';
  const timeZone = normalizeAndValidateTimeZone(
    body.timeZone ?? 'America/Montevideo',
  );

  const passwordHash = await argon2.hash(body.password, ARGON2_OPTIONS);

  try {
    return await withTransaction(async (client) => {
      const existingUser = await findUserByEmailWithClient(
        client,
        normalizedEmail,
      );

      if (existingUser) {
        throw new AppError(
          409,
          ERROR_CODES.EMAIL_ALREADY_EXISTS,
          'Ya existe una cuenta registrada con ese correo electrónico',
        );
      }

      const currencyValid = await isActiveCurrency(client, baseCurrencyCode);
      if (!currencyValid) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_HOUSEHOLD_CURRENCY,
          `La moneda "${baseCurrencyCode}" no está disponible`,
        );
      }

      const tzSupported = await isSupportedPgTimeZone(client, timeZone);
      if (!tzSupported) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_HOUSEHOLD_TIME_ZONE,
          `La zona horaria "${timeZone}" no es compatible con el servidor`,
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

      const household = await insertHousehold(
        client,
        householdName,
        baseCurrencyCode,
        timeZone,
      );

      if (!household) {
        throw new Error('Could not create household');
      }

      await insertHouseholdMember(
        client,
        household.household_id,
        user.id,
        'owner',
      );

      await seedDefaultHouseholdCategories(client, household.household_id);

      await setAuditActor(client, user.id);
      await writeAuditLog(
        client,
        {
          householdId: household.household_id,
          userId: user.id,
        },
        {
          action: 'create',
          entityName: 'households',
          entityId: household.household_id,
          newValues: {
            name: household.household_name,
            baseCurrencyCode: household.base_currency_code,
            timeZone,
            registeredVia: 'public_signup',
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
          household_id: household.household_id,
          household_name: household.household_name,
          base_currency_code: household.base_currency_code,
          role: 'owner',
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
        'Ya existe una cuenta registrada con ese correo electrónico',
      );
    }

    throw error;
  }
}

export async function loginUser(
  app: FastifyInstance,
  email: string,
  password: string,
  householdId: string | undefined,
  metadata: SessionMetadata,
): Promise<SessionResult> {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await findUserByEmail(normalizedEmail);

  // Perform an Argon2 verification even when the email
  // doesn't exist or the user has no password configured.
  const hashToVerify = user?.password_hash ?? (await getDummyPasswordHash());

  const passwordValid = await argon2
    .verify(hashToVerify, password)
    .catch(() => false);

  if (!user || !user.is_active || !user.password_hash || !passwordValid) {
    throw invalidCredentialsError();
  }

  const memberships = await listUserHouseholds(user.id);

  if (memberships.length === 0) {
    throw new AppError(
      403,
      ERROR_CODES.NO_HOUSEHOLD_MEMBERSHIP,
      'El usuario no pertenece a ningún hogar activo',
    );
  }

  let household: HouseholdRow | undefined;

  if (householdId) {
    household = memberships.find(
      (membership) => membership.household_id === householdId,
    );

    if (!household) {
      throw new AppError(
        403,
        ERROR_CODES.HOUSEHOLD_ACCESS_DENIED,
        'El usuario no tiene acceso al hogar solicitado',
      );
    }
  } else if (memberships.length === 1) {
    household = memberships[0];
  } else {
    throw new AppError(
      409,
      ERROR_CODES.HOUSEHOLD_SELECTION_REQUIRED,
      'Se debe seleccionar un hogar para iniciar sesión',
    );
  }

  if (!household) {
    throw new Error('Household resolution failed');
  }

  const client = await db.connect();
  let transactionOpen = false;

  try {
    await client.query('BEGIN');
    transactionOpen = true;

    const result = await createSessionWithClient(
      client,
      app,
      {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
      },
      household,
      metadata,
    );

    await client.query('COMMIT');
    transactionOpen = false;

    return result;
  } catch (error) {
    if (transactionOpen) {
      await rollbackSafely(client);
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function refreshSession(
  app: FastifyInstance,
  rawRefreshToken: string,
): Promise<SessionResult> {
  const client = await db.connect();
  let transactionOpen = false;

  try {
    await client.query('BEGIN');
    transactionOpen = true;

    const row = await findRefreshSessionForUpdate(
      client,
      hashRefreshToken(rawRefreshToken),
    );

    if (!row) {
      throw new AppError(
        401,
        ERROR_CODES.INVALID_REFRESH_TOKEN,
        'La sesión no es válida o ha expirado',
      );
    }

    // Reusing an already rotated token revokes the complete session.
    if (row.token_used_at !== null) {
      await revokeSessionOnRefreshTokenReuse(client, row.session_id);
      await revokeRefreshTokensForSession(client, row.session_id);

      await client.query('COMMIT');
      transactionOpen = false;

      throw new AppError(
        401,
        ERROR_CODES.REFRESH_TOKEN_REUSE_DETECTED,
        'Se detectó la reutilización de un token de renovación',
      );
    }

    const now = Date.now();

    if (
      row.token_revoked_at !== null ||
      row.session_revoked_at !== null ||
      row.token_expires_at.getTime() <= now ||
      row.session_expires_at.getTime() <= now
    ) {
      throw new AppError(
        401,
        ERROR_CODES.INVALID_REFRESH_TOKEN,
        'La sesión no es válida o ha expirado',
      );
    }

    if (!row.is_active) {
      await revokeSessionForInactiveUser(client, row.session_id);
      await revokeRefreshTokensForSession(client, row.session_id);

      await client.query('COMMIT');
      transactionOpen = false;

      throw new AppError(
        401,
        ERROR_CODES.USER_INACTIVE,
        'El usuario no está activo',
      );
    }

    const nextRefreshToken = createRefreshToken();
    const nextExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    // Mark the old token as consumed before inserting the new one.
    const consumedRowCount = await consumeRefreshToken(
      client,
      row.refresh_token_id,
    );

    if (consumedRowCount !== 1) {
      throw new AppError(
        401,
        ERROR_CODES.INVALID_REFRESH_TOKEN,
        'El token de renovación ya no está disponible',
      );
    }

    const nextToken = await insertReplacementRefreshToken(
      client,
      row.session_id,
      hashRefreshToken(nextRefreshToken),
      nextExpiresAt,
    );

    const nextTokenId = nextToken?.id;

    if (!nextTokenId) {
      throw new Error('Could not create replacement refresh token');
    }

    await linkReplacementRefreshToken(
      client,
      row.refresh_token_id,
      nextTokenId,
    );
    await updateSessionLastUsed(client, row.session_id, nextExpiresAt);

    const user = {
      id: row.user_id,
      email: row.email,
      displayName: row.display_name,
    };

    const household = {
      household_id: row.household_id,
      household_name: row.household_name,
      base_currency_code: row.base_currency_code,
      role: row.role,
    };

    const accessToken = createAccessToken(
      app,
      row.user_id,
      row.session_id,
      row.household_id,
    );

    await client.query('COMMIT');
    transactionOpen = false;

    return {
      refreshToken: nextRefreshToken,
      accessToken,
      authResponse: createAuthResponse(accessToken, user, {
        id: household.household_id,
        name: household.household_name,
        baseCurrencyCode: household.base_currency_code,
        role: household.role,
      }),
    };
  } catch (error) {
    if (transactionOpen) {
      await rollbackSafely(client);
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function revokeSession(
  sessionId: string,
  userId: string,
): Promise<void> {
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    await revokeSessionOnLogout(client, sessionId, userId);
    await revokeRefreshTokensOnLogout(client, sessionId, userId);

    await client.query('COMMIT');
  } catch (error) {
    await rollbackSafely(client);
    throw error;
  } finally {
    client.release();
  }
}

export async function changeUserPassword(
  scope: HouseholdScope,
  currentSessionId: string,
  body: ChangePasswordBody,
): Promise<void> {
  if (body.newPassword.trim().length === 0) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'La nueva contraseña no puede estar vacía',
    );
  }

  const user = await findUserPasswordById(scope.userId);
  const hashToVerify = user?.password_hash ?? (await getDummyPasswordHash());

  const currentPasswordValid = await argon2
    .verify(hashToVerify, body.currentPassword)
    .catch(() => false);

  if (!user || !user.is_active) {
    throw new AppError(
      401,
      ERROR_CODES.USER_INACTIVE,
      'El usuario no está activo',
    );
  }

  if (!user.password_hash || !currentPasswordValid) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_CURRENT_PASSWORD,
      'La contraseña actual es incorrecta',
    );
  }

  if (body.newPassword === body.currentPassword) {
    throw new AppError(
      400,
      ERROR_CODES.PASSWORD_UNCHANGED,
      'La nueva contraseña debe ser diferente a la contraseña actual',
    );
  }

  const newPasswordHash = await argon2.hash(body.newPassword, ARGON2_OPTIONS);

  await withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const lockedUser = await findUserPasswordForUpdate(client, scope.userId);

    if (!lockedUser || !lockedUser.is_active) {
      throw new AppError(
        401,
        ERROR_CODES.USER_INACTIVE,
        'El usuario no está activo',
      );
    }

    if (lockedUser.password_hash !== user.password_hash) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_CURRENT_PASSWORD,
        'La contraseña actual es incorrecta',
      );
    }

    await updateUserPasswordHash(client, scope.userId, newPasswordHash);

    const revokedSessionsCount = await revokeOtherUserSessions(
      client,
      scope.userId,
      currentSessionId,
    );
    await revokeOtherUserRefreshTokens(client, scope.userId, currentSessionId);

    await writeAuditLog(client, scope, {
      action: 'update',
      entityName: 'users',
      entityId: scope.userId,
      newValues: {
        passwordChanged: true,
        otherSessionsRevoked: revokedSessionsCount,
      },
    });
  });
}

export async function updateUserProfile(
  scope: HouseholdScope,
  body: UpdateProfileBody,
): Promise<AuthUser> {
  const displayName = body.displayName.trim();

  if (displayName.length === 0) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'El nombre no puede estar vacío',
    );
  }

  return withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const locked = await findUserProfileForUpdate(client, scope.userId);

    if (!locked || !locked.is_active) {
      throw new AppError(
        401,
        ERROR_CODES.USER_INACTIVE,
        'El usuario no está activo',
      );
    }

    const updated = await updateUserDisplayName(
      client,
      scope.userId,
      displayName,
    );

    if (!updated) {
      throw new Error('Could not update user profile');
    }

    await writeAuditLog(client, scope, {
      action: 'update',
      entityName: 'users',
      entityId: scope.userId,
      oldValues: { displayName: locked.display_name },
      newValues: { displayName: updated.display_name },
    });

    return {
      id: updated.id,
      email: updated.email,
      displayName: updated.display_name,
    };
  });
}

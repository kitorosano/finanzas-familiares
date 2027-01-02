import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';

import type {
  InsertInvitationParams,
  InvitationDbRow,
  PublicInvitationDbRow,
} from './invitation.types.js';

const INVITATION_SELECT_COLUMNS = `
  i.id::text AS id,
  i.household_id::text AS household_id,
  i.role,
  i.invited_email,
  i.max_uses,
  i.uses_count,
  i.expires_at,
  i.revoked_at,
  u.display_name AS created_by_name,
  i.created_at,
  CASE
    WHEN i.revoked_at IS NOT NULL THEN 'revoked'
    WHEN i.uses_count >= i.max_uses THEN 'used'
    WHEN i.expires_at <= NOW() THEN 'expired'
    ELSE 'active'
  END AS status
`;

const INVITATION_QUERIES = {
  listByHousehold: `
    SELECT ${INVITATION_SELECT_COLUMNS}
    FROM household_invitations i
    LEFT JOIN users u
      ON u.id = i.created_by
    WHERE i.household_id = $1
    ORDER BY i.created_at DESC, i.id DESC
    LIMIT 50
  `,

  getByIdForHousehold: `
    SELECT ${INVITATION_SELECT_COLUMNS}
    FROM household_invitations i
    LEFT JOIN users u
      ON u.id = i.created_by
    WHERE i.household_id = $1
      AND i.id = $2
    LIMIT 1
  `,

  insert: `
    INSERT INTO household_invitations (
      household_id,
      token_hash,
      role,
      invited_email,
      max_uses,
      expires_at,
      created_by
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING id::text AS id
  `,

  revoke: `
    UPDATE household_invitations
    SET revoked_at = NOW()
    WHERE household_id = $1
      AND id = $2
      AND revoked_at IS NULL
    RETURNING id::text AS id
  `,

  findByTokenHash: `
    SELECT
      i.id::text AS id,
      i.household_id::text AS household_id,
      h.name AS household_name,
      h.base_currency_code,
      i.role,
      i.invited_email,
      i.max_uses,
      i.uses_count,
      i.expires_at,
      i.revoked_at
    FROM household_invitations i
    JOIN households h
      ON h.id = i.household_id
    WHERE i.token_hash = $1
    LIMIT 1
  `,

  findByTokenHashForUpdate: `
    SELECT
      i.id::text AS id,
      i.household_id::text AS household_id,
      h.name AS household_name,
      h.base_currency_code,
      i.role,
      i.invited_email,
      i.max_uses,
      i.uses_count,
      i.expires_at,
      i.revoked_at
    FROM household_invitations i
    JOIN households h
      ON h.id = i.household_id
    WHERE i.token_hash = $1
    FOR UPDATE OF i
  `,

  incrementUses: `
    UPDATE household_invitations
    SET uses_count = uses_count + 1
    WHERE id = $1
      AND uses_count < max_uses
    RETURNING uses_count
  `,
} as const;

export async function listHouseholdInvitations(
  householdId: string,
): Promise<InvitationDbRow[]> {
  const result = await db.query<InvitationDbRow>(
    INVITATION_QUERIES.listByHousehold,
    [householdId],
  );
  return result.rows;
}

export async function getHouseholdInvitationByIdWithClient(
  client: PoolClient,
  householdId: string,
  invitationId: string,
): Promise<InvitationDbRow | undefined> {
  const result = await client.query<InvitationDbRow>(
    INVITATION_QUERIES.getByIdForHousehold,
    [householdId, invitationId],
  );
  return result.rows[0];
}

export async function insertHouseholdInvitation(
  client: PoolClient,
  params: InsertInvitationParams,
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(INVITATION_QUERIES.insert, [
    params.householdId,
    params.tokenHash,
    params.role,
    params.invitedEmail,
    params.maxUses,
    params.expiresAt,
    params.createdBy,
  ]);
  return result.rows[0]?.id;
}

export async function revokeHouseholdInvitation(
  client: PoolClient,
  householdId: string,
  invitationId: string,
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(INVITATION_QUERIES.revoke, [
    householdId,
    invitationId,
  ]);
  return result.rows[0]?.id;
}

export async function findInvitationByTokenHash(
  tokenHash: string,
): Promise<PublicInvitationDbRow | undefined> {
  const result = await db.query<PublicInvitationDbRow>(
    INVITATION_QUERIES.findByTokenHash,
    [tokenHash],
  );
  return result.rows[0];
}

export async function findInvitationByTokenHashForUpdate(
  client: PoolClient,
  tokenHash: string,
): Promise<PublicInvitationDbRow | undefined> {
  const result = await client.query<PublicInvitationDbRow>(
    INVITATION_QUERIES.findByTokenHashForUpdate,
    [tokenHash],
  );
  return result.rows[0];
}

export async function incrementInvitationUses(
  client: PoolClient,
  invitationId: string,
): Promise<number | undefined> {
  const result = await client.query<{ uses_count: number }>(
    INVITATION_QUERIES.incrementUses,
    [invitationId],
  );
  return result.rows[0]?.uses_count;
}

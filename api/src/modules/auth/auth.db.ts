import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';
import type { CurrencyCode } from '../../types/money.js';

import type {
  CreatedIdRow,
  HouseholdRow,
  RefreshRow,
  UserPasswordRow,
  UserProfileRow,
  UserRow,
} from './auth.types.js';

const AUTH_QUERIES = {
  createSession: `
    INSERT INTO auth_sessions (
      household_id,
      user_id,
      expires_at,
      ip_address,
      user_agent
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
  `,
  createRefreshToken: `
    INSERT INTO auth_refresh_tokens (
      session_id,
      token_hash,
      expires_at
    )
    VALUES ($1, $2, $3)
  `,
  findUserByEmail: `
    SELECT
      id,
      email,
      display_name,
      password_hash,
      is_active
    FROM users
    WHERE lower(btrim(email)) = $1
    LIMIT 1
  `,
  insertUser: `
    INSERT INTO users (
      email,
      display_name,
      password_hash,
      is_active
    )
    VALUES ($1, $2, $3, TRUE)
    RETURNING
      id::text AS id,
      email,
      display_name,
      is_active
  `,
  insertHousehold: `
    INSERT INTO households (
      name,
      base_currency_code,
      time_zone
    )
    VALUES ($1, $2, $3)
    RETURNING
      id::text AS household_id,
      name AS household_name,
      base_currency_code
  `,
  insertHouseholdMember: `
    INSERT INTO household_members (
      household_id,
      user_id,
      role
    )
    VALUES ($1, $2, $3)
    RETURNING id::text AS id
  `,
  listUserHouseholds: `
    SELECT
      hm.household_id,
      h.name AS household_name,
      h.base_currency_code,
      hm.role
    FROM household_members hm
    JOIN households h
      ON h.id = hm.household_id
    WHERE hm.user_id = $1
    ORDER BY hm.joined_at, hm.household_id
  `,
  findRefreshSessionForUpdate: `
    SELECT
      rt.id AS refresh_token_id,
      rt.session_id,
      rt.expires_at AS token_expires_at,
      rt.used_at AS token_used_at,
      rt.revoked_at AS token_revoked_at,

      s.user_id,
      s.household_id,
      s.expires_at AS session_expires_at,
      s.revoked_at AS session_revoked_at,

      u.email,
      u.display_name,
      u.is_active,

      h.name AS household_name,
      h.base_currency_code,
      hm.role

    FROM auth_refresh_tokens rt
    JOIN auth_sessions s
      ON s.id = rt.session_id
    JOIN users u
      ON u.id = s.user_id
    JOIN household_members hm
      ON hm.household_id = s.household_id
     AND hm.user_id = s.user_id
    JOIN households h
      ON h.id = s.household_id

    WHERE rt.token_hash = $1

    FOR UPDATE OF rt, s
  `,
  revokeSessionOnRefreshTokenReuse: `
    UPDATE auth_sessions
    SET
      revoked_at = COALESCE(revoked_at, NOW()),
      revoked_reason = 'refresh_token_reuse'
    WHERE id = $1
  `,
  revokeRefreshTokensForSession: `
    UPDATE auth_refresh_tokens
    SET revoked_at = COALESCE(revoked_at, NOW())
    WHERE session_id = $1
  `,
  revokeSessionForInactiveUser: `
    UPDATE auth_sessions
    SET
      revoked_at = COALESCE(revoked_at, NOW()),
      revoked_reason = 'user_inactive'
    WHERE id = $1
  `,
  consumeRefreshToken: `
    UPDATE auth_refresh_tokens
    SET used_at = NOW()
    WHERE id = $1
      AND used_at IS NULL
      AND revoked_at IS NULL
  `,
  insertReplacementRefreshToken: `
    INSERT INTO auth_refresh_tokens (
      session_id,
      token_hash,
      expires_at
    )
    VALUES ($1, $2, $3)
    RETURNING id
  `,
  linkReplacementRefreshToken: `
    UPDATE auth_refresh_tokens
    SET replaced_by_token_id = $2
    WHERE id = $1
  `,
  updateSessionLastUsed: `
    UPDATE auth_sessions
    SET
      last_used_at = NOW(),
      expires_at = $2
    WHERE id = $1
  `,
  revokeSessionOnLogout: `
    UPDATE auth_sessions
    SET
      revoked_at = COALESCE(revoked_at, NOW()),
      revoked_reason = 'logout'
    WHERE id = $1
      AND user_id = $2
  `,
  revokeRefreshTokensOnLogout: `
    UPDATE auth_refresh_tokens rt
    SET revoked_at = COALESCE(rt.revoked_at, NOW())
    FROM auth_sessions s
    WHERE rt.session_id = s.id
      AND s.id = $1
      AND s.user_id = $2
  `,
  findUserPasswordById: `
    SELECT
      id::text AS id,
      password_hash,
      is_active
    FROM users
    WHERE id = $1
    LIMIT 1
  `,
  findUserPasswordForUpdate: `
    SELECT
      id::text AS id,
      password_hash,
      is_active
    FROM users
    WHERE id = $1
    FOR UPDATE
  `,
  findUserProfileForUpdate: `
    SELECT
      id::text AS id,
      email,
      display_name,
      is_active
    FROM users
    WHERE id = $1
    FOR UPDATE
  `,
  updateUserDisplayName: `
    UPDATE users
    SET
      display_name = $2,
      updated_at = NOW()
    WHERE id = $1
    RETURNING
      id::text AS id,
      email,
      display_name,
      is_active
  `,
  updateUserPasswordHash: `
    UPDATE users
    SET
      password_hash = $2,
      updated_at = NOW()
    WHERE id = $1
  `,
  revokeOtherUserSessions: `
    UPDATE auth_sessions
    SET
      revoked_at = COALESCE(revoked_at, NOW()),
      revoked_reason = 'password_change'
    WHERE user_id = $1
      AND id <> $2
      AND revoked_at IS NULL
  `,
  revokeOtherUserRefreshTokens: `
    UPDATE auth_refresh_tokens rt
    SET revoked_at = COALESCE(rt.revoked_at, NOW())
    FROM auth_sessions s
    WHERE rt.session_id = s.id
      AND s.user_id = $1
      AND s.id <> $2
      AND rt.revoked_at IS NULL
  `,
} as const;

export async function createSession(
  client: PoolClient,
  householdId: string,
  userId: string,
  expiresAt: Date,
  ipAddress: string | null,
  userAgent: string | null,
): Promise<CreatedIdRow | undefined> {
  const result = await client.query<CreatedIdRow>(AUTH_QUERIES.createSession, [
    householdId,
    userId,
    expiresAt,
    ipAddress,
    userAgent,
  ]);

  return result.rows[0];
}

export async function createRefreshToken(
  client: PoolClient,
  sessionId: string,
  tokenHash: string,
  expiresAt: Date,
): Promise<void> {
  await client.query(AUTH_QUERIES.createRefreshToken, [
    sessionId,
    tokenHash,
    expiresAt,
  ]);
}

export async function findUserByEmail(
  email: string,
): Promise<UserRow | undefined> {
  const result = await db.query<UserRow>(AUTH_QUERIES.findUserByEmail, [email]);
  return result.rows[0];
}

export async function findUserByEmailWithClient(
  client: PoolClient,
  email: string,
): Promise<UserRow | undefined> {
  const result = await client.query<UserRow>(AUTH_QUERIES.findUserByEmail, [
    email,
  ]);
  return result.rows[0];
}

export async function insertUser(
  client: PoolClient,
  email: string,
  displayName: string,
  passwordHash: string,
): Promise<UserProfileRow | undefined> {
  const result = await client.query<UserProfileRow>(AUTH_QUERIES.insertUser, [
    email,
    displayName,
    passwordHash,
  ]);
  return result.rows[0];
}

export async function insertHousehold(
  client: PoolClient,
  name: string,
  baseCurrencyCode: CurrencyCode,
  timeZone: string,
): Promise<
  | {
      household_id: string;
      household_name: string;
      base_currency_code: CurrencyCode;
    }
  | undefined
> {
  const result = await client.query<{
    household_id: string;
    household_name: string;
    base_currency_code: CurrencyCode;
  }>(AUTH_QUERIES.insertHousehold, [name, baseCurrencyCode, timeZone]);
  return result.rows[0];
}

export async function insertHouseholdMember(
  client: PoolClient,
  householdId: string,
  userId: string,
  role: 'owner' | 'admin' | 'member',
): Promise<CreatedIdRow | undefined> {
  const result = await client.query<CreatedIdRow>(
    AUTH_QUERIES.insertHouseholdMember,
    [householdId, userId, role],
  );
  return result.rows[0];
}

export async function listUserHouseholds(
  userId: string,
): Promise<HouseholdRow[]> {
  const result = await db.query<HouseholdRow>(AUTH_QUERIES.listUserHouseholds, [
    userId,
  ]);

  return result.rows;
}

export async function findRefreshSessionForUpdate(
  client: PoolClient,
  tokenHash: string,
): Promise<RefreshRow | undefined> {
  const result = await client.query<RefreshRow>(
    AUTH_QUERIES.findRefreshSessionForUpdate,
    [tokenHash],
  );

  return result.rows[0];
}

export async function revokeSessionOnRefreshTokenReuse(
  client: PoolClient,
  sessionId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.revokeSessionOnRefreshTokenReuse, [
    sessionId,
  ]);
}

export async function revokeRefreshTokensForSession(
  client: PoolClient,
  sessionId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.revokeRefreshTokensForSession, [sessionId]);
}

export async function revokeSessionForInactiveUser(
  client: PoolClient,
  sessionId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.revokeSessionForInactiveUser, [sessionId]);
}

export async function consumeRefreshToken(
  client: PoolClient,
  refreshTokenId: string,
): Promise<number | null> {
  const result = await client.query(AUTH_QUERIES.consumeRefreshToken, [
    refreshTokenId,
  ]);

  return result.rowCount;
}

export async function insertReplacementRefreshToken(
  client: PoolClient,
  sessionId: string,
  tokenHash: string,
  expiresAt: Date,
): Promise<CreatedIdRow | undefined> {
  const result = await client.query<CreatedIdRow>(
    AUTH_QUERIES.insertReplacementRefreshToken,
    [sessionId, tokenHash, expiresAt],
  );

  return result.rows[0];
}

export async function linkReplacementRefreshToken(
  client: PoolClient,
  refreshTokenId: string,
  replacementTokenId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.linkReplacementRefreshToken, [
    refreshTokenId,
    replacementTokenId,
  ]);
}

export async function updateSessionLastUsed(
  client: PoolClient,
  sessionId: string,
  expiresAt: Date,
): Promise<void> {
  await client.query(AUTH_QUERIES.updateSessionLastUsed, [
    sessionId,
    expiresAt,
  ]);
}

export async function revokeSessionOnLogout(
  client: PoolClient,
  sessionId: string,
  userId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.revokeSessionOnLogout, [sessionId, userId]);
}

export async function revokeRefreshTokensOnLogout(
  client: PoolClient,
  sessionId: string,
  userId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.revokeRefreshTokensOnLogout, [
    sessionId,
    userId,
  ]);
}

export async function findUserPasswordById(
  userId: string,
): Promise<UserPasswordRow | undefined> {
  const result = await db.query<UserPasswordRow>(
    AUTH_QUERIES.findUserPasswordById,
    [userId],
  );
  return result.rows[0];
}

export async function findUserPasswordForUpdate(
  client: PoolClient,
  userId: string,
): Promise<UserPasswordRow | undefined> {
  const result = await client.query<UserPasswordRow>(
    AUTH_QUERIES.findUserPasswordForUpdate,
    [userId],
  );
  return result.rows[0];
}

export async function findUserProfileForUpdate(
  client: PoolClient,
  userId: string,
): Promise<UserProfileRow | undefined> {
  const result = await client.query<UserProfileRow>(
    AUTH_QUERIES.findUserProfileForUpdate,
    [userId],
  );
  return result.rows[0];
}

export async function updateUserDisplayName(
  client: PoolClient,
  userId: string,
  displayName: string,
): Promise<UserProfileRow | undefined> {
  const result = await client.query<UserProfileRow>(
    AUTH_QUERIES.updateUserDisplayName,
    [userId, displayName],
  );
  return result.rows[0];
}

export async function updateUserPasswordHash(
  client: PoolClient,
  userId: string,
  passwordHash: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.updateUserPasswordHash, [
    userId,
    passwordHash,
  ]);
}

export async function revokeOtherUserSessions(
  client: PoolClient,
  userId: string,
  currentSessionId: string,
): Promise<number> {
  const result = await client.query(AUTH_QUERIES.revokeOtherUserSessions, [
    userId,
    currentSessionId,
  ]);
  return result.rowCount ?? 0;
}

export async function revokeOtherUserRefreshTokens(
  client: PoolClient,
  userId: string,
  currentSessionId: string,
): Promise<void> {
  await client.query(AUTH_QUERIES.revokeOtherUserRefreshTokens, [
    userId,
    currentSessionId,
  ]);
}

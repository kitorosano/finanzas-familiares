import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';
import type { CurrencyCode } from '../../types/money.js';

import type {
  HouseholdDbRow,
  HouseholdMemberDbRow,
  UpdateHouseholdParams,
} from './household.types.js';

const HOUSEHOLD_SELECT = `
  SELECT
    h.id::text AS id,
    h.name,
    h.base_currency_code,
    h.time_zone,
    h.card_due_alert_days,
    h.budget_alert_warning_pct,
    h.budget_alert_critical_pct,
    h.whatsapp_alerts_enabled,
    h.created_at,
    h.updated_at
  FROM households h
  WHERE h.id = $1
`;

const HOUSEHOLD_MEMBERS_SELECT = `
  SELECT
    hm.id::text AS id,
    hm.user_id::text AS user_id,
    u.display_name,
    u.email,
    hm.role,
    u.is_active,
    hm.joined_at
  FROM household_members hm
  JOIN users u
    ON u.id = hm.user_id
  WHERE hm.household_id = $1
  ORDER BY
    CASE hm.role
      WHEN 'owner' THEN 0
      WHEN 'admin' THEN 1
      ELSE 2
    END,
    hm.joined_at ASC,
    u.display_name ASC,
    hm.id ASC
`;

const HOUSEHOLD_QUERIES = {
  getById: HOUSEHOLD_SELECT,
  getForUpdate: `${HOUSEHOLD_SELECT} FOR UPDATE`,
  listMembers: HOUSEHOLD_MEMBERS_SELECT,
  checkActiveCurrency: `
    SELECT code
    FROM currencies
    WHERE code = $1
      AND is_active = TRUE
    FOR SHARE
  `,
  checkPgTimeZone: `
    SELECT name
    FROM pg_timezone_names
    WHERE name = $1
    LIMIT 1
  `,
  update: `
    UPDATE households
    SET
      name = $2,
      base_currency_code = $3,
      time_zone = $4,
      card_due_alert_days = $5,
      budget_alert_warning_pct = $6,
      budget_alert_critical_pct = $7,
      whatsapp_alerts_enabled = $8
    WHERE id = $1
    RETURNING
      id::text AS id,
      name,
      base_currency_code,
      time_zone,
      card_due_alert_days,
      budget_alert_warning_pct,
      budget_alert_critical_pct,
      whatsapp_alerts_enabled,
      created_at,
      updated_at
  `,
} as const;

export async function getHouseholdById(
  householdId: string,
): Promise<HouseholdDbRow | undefined> {
  const result = await db.query<HouseholdDbRow>(HOUSEHOLD_QUERIES.getById, [
    householdId,
  ]);
  return result.rows[0];
}

export async function listHouseholdMembers(
  householdId: string,
): Promise<HouseholdMemberDbRow[]> {
  const result = await db.query<HouseholdMemberDbRow>(
    HOUSEHOLD_QUERIES.listMembers,
    [householdId],
  );
  return result.rows;
}

export async function listHouseholdMembersWithClient(
  client: PoolClient,
  householdId: string,
): Promise<HouseholdMemberDbRow[]> {
  const result = await client.query<HouseholdMemberDbRow>(
    HOUSEHOLD_QUERIES.listMembers,
    [householdId],
  );
  return result.rows;
}

export async function getHouseholdForUpdate(
  client: PoolClient,
  householdId: string,
): Promise<HouseholdDbRow | undefined> {
  const result = await client.query<HouseholdDbRow>(
    HOUSEHOLD_QUERIES.getForUpdate,
    [householdId],
  );
  return result.rows[0];
}

export async function isActiveCurrency(
  client: PoolClient,
  currencyCode: CurrencyCode,
): Promise<boolean> {
  const result = await client.query<{ code: string }>(
    HOUSEHOLD_QUERIES.checkActiveCurrency,
    [currencyCode],
  );
  return result.rows.length > 0;
}

export async function isSupportedPgTimeZone(
  client: PoolClient,
  timeZone: string,
): Promise<boolean> {
  const result = await client.query<{ name: string }>(
    HOUSEHOLD_QUERIES.checkPgTimeZone,
    [timeZone],
  );
  return result.rows.length > 0;
}

export async function updateHouseholdInDb(
  client: PoolClient,
  householdId: string,
  params: UpdateHouseholdParams,
): Promise<HouseholdDbRow | undefined> {
  const result = await client.query<HouseholdDbRow>(HOUSEHOLD_QUERIES.update, [
    householdId,
    params.name,
    params.baseCurrencyCode,
    params.timeZone,
    params.cardDueAlertDays,
    params.budgetAlertWarningPct,
    params.budgetAlertCriticalPct,
    params.whatsappAlertsEnabled,
  ]);
  return result.rows[0];
}

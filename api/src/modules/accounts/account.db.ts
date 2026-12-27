import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';
import { CurrencyCode } from '../../types/money.js';
import type {
  AccountCurrencyRow,
  AccountHolderRow,
  AccountLockRow,
  AccountRow,
  CreateAccountBody,
  ListAccountsQuery,
  UpdateAccountBody,
} from './account.types.js';

const ACCOUNT_SELECT = `
  SELECT
    a.id::text AS id,
    a.name,
    a.account_type AS "accountType",
    a.currency_code AS "currencyCode",
    a.institution,

    a.holder_user_id::text AS "holderUserId",
    u.display_name AS "holderName",

    a.opening_balance::text AS "openingBalance",
    a.opening_balance_date::text AS "openingBalanceDate",

    a.credit_limit::text AS "creditLimit",

    a.include_in_net_worth AS "includeInNetWorth",
    a.is_active AS "isActive",
    ab.is_liability AS "isLiability",

    ab.balance::text AS balance,
    ab.base_currency_code AS "baseCurrencyCode",
    ab.exchange_rate_to_base::text AS "exchangeRateToBase",
    ab.balance_base::text AS "balanceBase",
    ab.conversion_status AS "conversionStatus",

    a.statement_closing_day AS "statementClosingDay",
    a.payment_due_day AS "paymentDueDay",
    a.payment_due_month_offset AS "paymentDueMonthOffset",

    a.notes,
    a.created_at AS "createdAt",
    a.updated_at AS "updatedAt"

  FROM accounts a

  JOIN account_balances ab
    ON ab.account_id = a.id
   AND ab.household_id = a.household_id

  LEFT JOIN users u
    ON u.id = a.holder_user_id

  WHERE a.household_id = $1
`;

const ACCOUNT_QUERIES = {
  list: `
    ${ACCOUNT_SELECT}
      AND ($2::varchar IS NULL OR a.account_type = $2)
      AND ($3::char(3) IS NULL OR a.currency_code = $3)
      AND ($4::boolean OR a.is_active = TRUE)

    ORDER BY
      a.account_type,
      a.currency_code,
      a.name,
      a.id
  `,
  getById: `
    ${ACCOUNT_SELECT}
      AND a.id = $2
    LIMIT 1
  `,
  lockAccounts: `
    SELECT
      id::text AS id,
      name,
      account_type,
      currency_code,
      is_active

    FROM accounts

    WHERE household_id = $1
      AND id = ANY($2::uuid[])

    ORDER BY id

    FOR UPDATE
  `,

  getHouseholdMember: `
    SELECT user_id::text AS id
    FROM household_members
    WHERE household_id = $1
      AND user_id = $2
    FOR SHARE
  `,

  getActiveCurrency: `
    SELECT code
    FROM currencies
    WHERE code = $1
      AND is_active = TRUE
    FOR SHARE
  `,

  create: `
    INSERT INTO accounts (
      household_id,
      name,
      account_type,
      currency_code,
      institution,
      holder_user_id,
      opening_balance,
      opening_balance_date,
      credit_limit,
      include_in_net_worth,
      statement_closing_day,
      payment_due_day,
      payment_due_month_offset,
      notes
    )
    VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, COALESCE($8::date, CURRENT_DATE),
      $9, $10, $11, $12, $13, $14
    )
    RETURNING id::text AS id
  `,

  update: `
    UPDATE accounts
    SET
      name = $3,
      institution = $4,
      holder_user_id = $5,
      opening_balance = $6,
      opening_balance_date = $7::date,
      credit_limit = $8,
      include_in_net_worth = $9,
      is_active = $10,
      statement_closing_day = $11,
      payment_due_day = $12,
      payment_due_month_offset = $13,
      notes = $14,
      updated_at = NOW()
    WHERE household_id = $1
      AND id = $2
    RETURNING id::text AS id
  `,
} as const;

export async function lockAccounts(
  client: PoolClient,
  householdId: string,
  accountIds: string[],
): Promise<AccountLockRow[]> {
  const result = await client.query<AccountLockRow>(
    ACCOUNT_QUERIES.lockAccounts,
    [householdId, accountIds],
  );

  return result.rows;
}

export async function listAccounts(
  householdId: string,
  filters: ListAccountsQuery,
): Promise<AccountRow[]> {
  const result = await db.query<AccountRow>(ACCOUNT_QUERIES.list, [
    householdId,
    filters.accountType ?? null,
    filters.currencyCode ?? null,
    filters.includeInactive ?? false,
  ]);

  return result.rows;
}

export async function getAccountById(
  householdId: string,
  accountId: string,
): Promise<AccountRow | undefined> {
  const result = await db.query<AccountRow>(ACCOUNT_QUERIES.getById, [
    householdId,
    accountId,
  ]);

  return result.rows[0];
}

export async function getAccountByIdWithClient(
  client: PoolClient,
  householdId: string,
  accountId: string,
): Promise<AccountRow | undefined> {
  const result = await client.query<AccountRow>(ACCOUNT_QUERIES.getById, [
    householdId,
    accountId,
  ]);

  return result.rows[0];
}

export async function getHouseholdMember(
  client: PoolClient,
  householdId: string,
  userId: string,
): Promise<AccountHolderRow | undefined> {
  const result = await client.query<AccountHolderRow>(
    ACCOUNT_QUERIES.getHouseholdMember,
    [householdId, userId],
  );

  return result.rows[0];
}

export async function getActiveCurrency(
  client: PoolClient,
  currencyCode: CurrencyCode,
): Promise<AccountCurrencyRow | undefined> {
  const result = await client.query<AccountCurrencyRow>(
    ACCOUNT_QUERIES.getActiveCurrency,
    [currencyCode],
  );

  return result.rows[0];
}

export async function createAccount(
  client: PoolClient,
  householdId: string,
  body: CreateAccountBody,
): Promise<AccountRow | undefined> {
  const result = await client.query<{ id: string }>(ACCOUNT_QUERIES.create, [
    householdId,
    body.name,
    body.accountType,
    body.currencyCode,
    body.institution ?? null,
    body.holderUserId ?? null,
    body.openingBalance ?? 0,
    body.openingBalanceDate ?? null,
    body.creditLimit ?? null,
    body.includeInNetWorth ?? true,
    body.statementClosingDay ?? null,
    body.paymentDueDay ?? null,
    body.paymentDueMonthOffset ?? null,
    body.notes ?? null,
  ]);

  const accountId = result.rows[0]?.id;
  if (!accountId) return undefined;

  return getAccountByIdWithClient(client, householdId, accountId);
}

export async function updateAccount(
  client: PoolClient,
  householdId: string,
  accountId: string,
  body: Required<UpdateAccountBody>,
): Promise<AccountRow | undefined> {
  const result = await client.query<{ id: string }>(ACCOUNT_QUERIES.update, [
    householdId,
    accountId,
    body.name,
    body.institution,
    body.holderUserId,
    body.openingBalance,
    body.openingBalanceDate,
    body.creditLimit,
    body.includeInNetWorth,
    body.isActive,
    body.statementClosingDay,
    body.paymentDueDay,
    body.paymentDueMonthOffset,
    body.notes,
  ]);

  if (!result.rows[0]?.id) return undefined;

  return getAccountByIdWithClient(client, householdId, accountId);
}

export async function deactivateRecurringTransactionsByAccountId(
  client: PoolClient,
  householdId: string,
  accountId: string,
): Promise<string[]> {
  const result = await client.query<{ id: string }>(
    `
      UPDATE recurring_transactions
      SET is_active = FALSE
      WHERE household_id = $1
        AND account_id = $2
        AND is_active = TRUE
      RETURNING id::text AS id
    `,
    [householdId, accountId],
  );

  return result.rows.map((row) => row.id);
}

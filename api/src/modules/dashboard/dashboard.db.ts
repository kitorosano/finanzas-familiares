import { db } from '../../db/pool.js';

import type { DashboardSummaryDbRow } from './dashboard.types.js';

const DASHBOARD_SUMMARY_SQL = `
WITH household_context AS (
  SELECT
    h.id AS household_id,
    h.base_currency_code,
    h.time_zone
  FROM households h
  WHERE h.id = $1
),
period_context AS (
  SELECT
    COALESCE(
      $2::date,
      date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date)::date
    ) AS period_from,
    COALESCE(
      $3::date,
      (date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date) + INTERVAL '1 month - 1 day')::date
    ) AS period_to,
    (NOW() AT TIME ZONE hc.time_zone)::date AS today
  FROM household_context hc
),
cash_flow AS (
  SELECT
    COALESCE(SUM(t.amount_base) FILTER (WHERE t.transaction_type = 'income'), 0) AS income,
    COALESCE(SUM(t.amount_base) FILTER (WHERE t.transaction_type = 'expense'), 0) AS expenses
  FROM transactions t
  CROSS JOIN household_context hc
  CROSS JOIN period_context pc
  WHERE t.household_id = hc.household_id
    AND t.status = 'posted'
    AND t.occurred_at >= (pc.period_from::timestamp AT TIME ZONE hc.time_zone)
    AND t.occurred_at < ((pc.period_to + 1)::timestamp AT TIME ZONE hc.time_zone)
),
active_account_balances AS (
  SELECT
    ab.account_id,
    ab.account_name,
    ab.account_type,
    ab.currency_code,
    ab.balance,
    ab.balance_base,
    ab.exchange_rate_to_base,
    ab.conversion_status,
    ab.include_in_net_worth
  FROM account_balances ab
  WHERE ab.household_id = $1
    AND ab.is_active = TRUE
  ORDER BY ab.account_name ASC
),
net_worth_summary AS (
  SELECT
    COALESCE(
      SUM(CASE WHEN ab.balance_base > 0 THEN ab.balance_base ELSE 0 END)
        FILTER (WHERE ab.include_in_net_worth AND ab.balance_base IS NOT NULL),
      0
    ) AS assets,
    COALESCE(
      SUM(CASE WHEN ab.balance_base < 0 THEN -ab.balance_base ELSE 0 END)
        FILTER (WHERE ab.include_in_net_worth AND ab.balance_base IS NOT NULL),
      0
    ) AS liabilities,
    COALESCE(
      SUM(ab.balance_base)
        FILTER (WHERE ab.include_in_net_worth AND ab.balance_base IS NOT NULL),
      0
    ) AS partial_total,
    COUNT(ab.account_id) FILTER (
      WHERE ab.include_in_net_worth
        AND ab.balance <> 0
        AND ab.balance_base IS NULL
    )::int AS unconverted_count
  FROM account_balances ab
  WHERE ab.household_id = $1
),
credit_card_rows AS (
  SELECT
    ccap.account_id,
    ccap.currency_code,
    ccap.debt_balance,
    ab.exchange_rate_to_base,
    ab.conversion_status
  FROM credit_card_account_positions ccap
  JOIN account_balances ab
    ON ab.account_id = ccap.account_id
   AND ab.household_id = ccap.household_id
  WHERE ccap.household_id = $1
    AND ab.is_active = TRUE
),
upcoming_due_dates_rows AS (
  SELECT
    csb.account_id,
    a.name AS account_name,
    csb.statement_id,
    to_char(csb.due_date, 'YYYY-MM-DD') AS due_date,
    a.currency_code,
    csb.outstanding_amount,
    CASE
      WHEN ab.conversion_status = 'base_currency' THEN csb.outstanding_amount
      WHEN ab.exchange_rate_to_base IS NOT NULL
        THEN ROUND(csb.outstanding_amount * ab.exchange_rate_to_base, 2)
      ELSE NULL
    END AS outstanding_amount_base,
    csb.payment_status,
    CASE
      WHEN ab.currency_code = ab.base_currency_code THEN 'base_currency'
      WHEN ab.exchange_rate_to_base IS NOT NULL THEN 'converted'
      ELSE 'missing_rate'
    END AS conversion_status
  FROM credit_card_statement_balances csb
  JOIN accounts a
    ON a.id = csb.account_id
   AND a.household_id = csb.household_id
  JOIN account_balances ab
    ON ab.account_id = csb.account_id
   AND ab.household_id = csb.household_id
  CROSS JOIN period_context pc
  WHERE csb.household_id = $1
    AND ab.is_active = TRUE
    AND csb.outstanding_amount > 0
    AND csb.due_date >= pc.today
    AND csb.due_date <= (pc.today + 30)
  ORDER BY csb.due_date ASC, a.name ASC
)
SELECT
  to_char(pc.period_from, 'YYYY-MM-DD') AS period_from,
  to_char(pc.period_to, 'YYYY-MM-DD') AS period_to,
  hc.base_currency_code,
  ROUND(cf.income, 2)::text AS cash_flow_income,
  ROUND(cf.expenses, 2)::text AS cash_flow_expenses,
  ROUND(nw.assets, 2)::text AS net_worth_assets,
  ROUND(nw.liabilities, 2)::text AS net_worth_liabilities,
  ROUND(nw.partial_total, 2)::text AS net_worth_partial_total,
  nw.unconverted_count AS net_worth_unconverted_count,
  COALESCE(
    (
      SELECT json_agg(
        json_build_object(
          'account_id', aab.account_id,
          'account_name', aab.account_name,
          'account_type', aab.account_type,
          'currency_code', aab.currency_code,
          'balance', ROUND(aab.balance, 2)::text,
          'balance_base', CASE WHEN aab.balance_base IS NOT NULL THEN ROUND(aab.balance_base, 2)::text ELSE NULL END,
          'exchange_rate_to_base', CASE WHEN aab.exchange_rate_to_base IS NOT NULL THEN aab.exchange_rate_to_base::text ELSE NULL END,
          'conversion_status', aab.conversion_status,
          'include_in_net_worth', aab.include_in_net_worth
        )
        ORDER BY aab.account_name ASC
      )
      FROM active_account_balances aab
    ),
    '[]'::json
  ) AS account_balances,
  COALESCE(
    (
      SELECT json_agg(
        json_build_object(
          'account_id', ccr.account_id,
          'currency_code', ccr.currency_code,
          'debt_balance', ccr.debt_balance::text,
          'exchange_rate_to_base', CASE WHEN ccr.exchange_rate_to_base IS NOT NULL THEN ccr.exchange_rate_to_base::text ELSE NULL END,
          'conversion_status', ccr.conversion_status
        )
      )
      FROM credit_card_rows ccr
    ),
    '[]'::json
  ) AS credit_cards,
  COALESCE(
    (
      SELECT json_agg(
        json_build_object(
          'account_id', udd.account_id,
          'account_name', udd.account_name,
          'statement_id', udd.statement_id,
          'due_date', udd.due_date,
          'currency_code', udd.currency_code,
          'outstanding_amount', ROUND(udd.outstanding_amount, 2)::text,
          'outstanding_amount_base', CASE WHEN udd.outstanding_amount_base IS NOT NULL THEN ROUND(udd.outstanding_amount_base, 2)::text ELSE NULL END,
          'payment_status', udd.payment_status,
          'conversion_status', udd.conversion_status
        )
        ORDER BY udd.due_date ASC, udd.account_name ASC
      )
      FROM upcoming_due_dates_rows udd
    ),
    '[]'::json
  ) AS upcoming_due_dates
FROM household_context hc
CROSS JOIN period_context pc
CROSS JOIN cash_flow cf
CROSS JOIN net_worth_summary nw;
`;

export async function queryDashboardSummary(
  householdId: string,
  from: string | null,
  to: string | null,
): Promise<DashboardSummaryDbRow | null> {
  const result = await db.query<DashboardSummaryDbRow>(DASHBOARD_SUMMARY_SQL, [
    householdId,
    from,
    to,
  ]);

  return result.rows[0] ?? null;
}

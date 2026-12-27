import { db } from '../../db/pool.js';

import type {
  BudgetAlertDbRow,
  CardDueAlertDbRow,
  DashboardAvailableBalanceDbRow,
  DashboardSummaryDbRow,
  DashboardTrendsDbRow,
  HouseholdAlertSettingsDbRow,
} from './dashboard.types.js';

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

const DASHBOARD_TRENDS_SQL = `
WITH household_context AS (
  SELECT
    h.id AS household_id,
    h.base_currency_code,
    h.time_zone
  FROM households h
  WHERE h.id = $1
),
months_series AS (
  SELECT
    gs::date AS month_start,
    (gs + INTERVAL '1 month - 1 day')::date AS month_end,
    to_char(gs::date, 'YYYY-MM') AS month_key
  FROM household_context hc
  CROSS JOIN LATERAL generate_series(
    date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date)::date
      - make_interval(months => ($2::int - 1)),
    date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date)::date,
    INTERVAL '1 month'
  ) AS gs
),
series_bounds AS (
  SELECT
    MIN(month_start) AS min_start,
    MAX(month_end) AS max_end
  FROM months_series
),
monthly_tx AS (
  SELECT
    to_char((t.occurred_at AT TIME ZONE hc.time_zone)::date, 'YYYY-MM') AS month_key,
    COALESCE(SUM(t.amount_base) FILTER (WHERE t.transaction_type = 'income'), 0) AS income,
    COALESCE(SUM(t.amount_base) FILTER (WHERE t.transaction_type = 'expense'), 0) AS expenses
  FROM transactions t
  CROSS JOIN household_context hc
  CROSS JOIN series_bounds sb
  WHERE t.household_id = hc.household_id
    AND t.status = 'posted'
    AND t.transaction_type IN ('income', 'expense')
    AND t.occurred_at >= (sb.min_start::timestamp AT TIME ZONE hc.time_zone)
    AND t.occurred_at < ((sb.max_end + 1)::timestamp AT TIME ZONE hc.time_zone)
  GROUP BY 1
),
monthly_cash_flow AS (
  SELECT
    ms.month_start,
    ms.month_key AS month,
    ROUND(COALESCE(mt.income, 0), 2)::text AS income,
    ROUND(COALESCE(mt.expenses, 0), 2)::text AS expenses
  FROM months_series ms
  LEFT JOIN monthly_tx mt
    ON mt.month_key = ms.month_key
  ORDER BY ms.month_start ASC
),
nw_accounts AS (
  SELECT
    a.id AS account_id,
    a.currency_code,
    a.opening_balance,
    a.opening_balance_date
  FROM accounts a
  WHERE a.household_id = $1
    AND a.include_in_net_worth = TRUE
),
ledger_movements AS (
  SELECT
    t.account_id,
    t.occurred_at,
    CASE t.transaction_type
      WHEN 'income' THEN t.amount
      WHEN 'expense' THEN -t.amount
      WHEN 'transfer' THEN -t.amount
    END AS balance_change
  FROM transactions t
  JOIN nw_accounts a
    ON a.account_id = t.account_id
  WHERE t.household_id = $1
    AND t.status = 'posted'

  UNION ALL

  SELECT
    t.transfer_account_id AS account_id,
    t.occurred_at,
    t.transfer_amount AS balance_change
  FROM transactions t
  JOIN nw_accounts a
    ON a.account_id = t.transfer_account_id
  WHERE t.household_id = $1
    AND t.status = 'posted'
    AND t.transaction_type = 'transfer'
),
account_month_raw AS (
  SELECT
    ms.month_start,
    ms.month_key,
    ms.month_end,
    a.account_id,
    a.currency_code,
    hc.base_currency_code,
    (
      CASE
        WHEN a.opening_balance_date <= ms.month_end THEN a.opening_balance
        ELSE 0::numeric
      END
      + COALESCE(mv.movement_sum, 0::numeric)
    ) AS balance
  FROM months_series ms
  CROSS JOIN household_context hc
  CROSS JOIN nw_accounts a
  LEFT JOIN LATERAL (
    SELECT COALESCE(SUM(lm.balance_change), 0::numeric) AS movement_sum
    FROM ledger_movements lm
    WHERE lm.account_id = a.account_id
      AND lm.occurred_at < ((ms.month_end + 1)::timestamp AT TIME ZONE hc.time_zone)
  ) mv ON TRUE
),
account_month_balances AS (
  SELECT
    amr.month_start,
    amr.month_key,
    amr.account_id,
    amr.balance,
    CASE
      WHEN amr.currency_code = amr.base_currency_code THEN amr.balance
      WHEN amr.balance = 0 THEN 0::numeric
      WHEN fx.rate_to_base IS NOT NULL THEN ROUND(amr.balance * fx.rate_to_base, 6)
      ELSE NULL
    END AS balance_base
  FROM account_month_raw amr
  LEFT JOIN LATERAL (
    SELECT
      CASE
        WHEN er.from_currency_code = amr.currency_code THEN er.rate
        ELSE 1 / er.rate
      END AS rate_to_base
    FROM exchange_rates er
    WHERE er.effective_date <= amr.month_end
      AND (
        (
          er.from_currency_code = amr.currency_code
          AND er.to_currency_code = amr.base_currency_code
        )
        OR
        (
          er.from_currency_code = amr.base_currency_code
          AND er.to_currency_code = amr.currency_code
        )
      )
    ORDER BY
      er.effective_date DESC,
      CASE
        WHEN er.from_currency_code = amr.currency_code THEN 0
        ELSE 1
      END,
      er.created_at DESC
    LIMIT 1
  ) fx ON amr.currency_code <> amr.base_currency_code
),
net_worth_history AS (
  SELECT
    ms.month_start,
    ms.month_key AS month,
    ROUND(
      COALESCE(
        SUM(CASE WHEN amb.balance_base > 0 THEN amb.balance_base ELSE 0 END)
          FILTER (WHERE amb.balance_base IS NOT NULL),
        0
      ),
      2
    )::text AS assets,
    ROUND(
      COALESCE(
        SUM(CASE WHEN amb.balance_base < 0 THEN -amb.balance_base ELSE 0 END)
          FILTER (WHERE amb.balance_base IS NOT NULL),
        0
      ),
      2
    )::text AS liabilities,
    ROUND(
      COALESCE(
        SUM(amb.balance_base) FILTER (WHERE amb.balance_base IS NOT NULL),
        0
      ),
      2
    )::text AS net_worth,
    COALESCE(
      COUNT(amb.account_id) FILTER (
        WHERE amb.balance <> 0 AND amb.balance_base IS NULL
      )::int,
      0
    ) AS unconverted_count
  FROM months_series ms
  LEFT JOIN account_month_balances amb
    ON amb.month_key = ms.month_key
  GROUP BY ms.month_start, ms.month_key
  ORDER BY ms.month_start ASC
),
comparison_window AS (
  SELECT
    date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date)::date AS current_month_start,
    (date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date) - INTERVAL '1 month')::date AS previous_month_start,
    (date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date) + INTERVAL '1 month')::date AS next_month_start
  FROM household_context hc
),
category_comparison_rows AS (
  SELECT
    t.category_id::text AS category_id,
    COALESCE(c.name, 'Sin categoría') AS category_name,
    ROUND(
      COALESCE(
        SUM(t.amount_base) FILTER (
          WHERE t.occurred_at >= (cw.current_month_start::timestamp AT TIME ZONE hc.time_zone)
            AND t.occurred_at < (cw.next_month_start::timestamp AT TIME ZONE hc.time_zone)
        ),
        0
      ),
      2
    )::text AS current_amount,
    ROUND(
      COALESCE(
        SUM(t.amount_base) FILTER (
          WHERE t.occurred_at >= (cw.previous_month_start::timestamp AT TIME ZONE hc.time_zone)
            AND t.occurred_at < (cw.current_month_start::timestamp AT TIME ZONE hc.time_zone)
        ),
        0
      ),
      2
    )::text AS previous_amount
  FROM transactions t
  CROSS JOIN household_context hc
  CROSS JOIN comparison_window cw
  LEFT JOIN categories c
    ON c.id = t.category_id
  WHERE t.household_id = hc.household_id
    AND t.status = 'posted'
    AND t.transaction_type = 'expense'
    AND t.occurred_at >= (cw.previous_month_start::timestamp AT TIME ZONE hc.time_zone)
    AND t.occurred_at < (cw.next_month_start::timestamp AT TIME ZONE hc.time_zone)
  GROUP BY t.category_id, c.name
)
SELECT
  hc.base_currency_code,
  to_char(cw.current_month_start, 'YYYY-MM') AS current_month,
  to_char(cw.previous_month_start, 'YYYY-MM') AS previous_month,
  COALESCE(
    (
      SELECT json_agg(
        json_build_object(
          'month', mcf.month,
          'income', mcf.income,
          'expenses', mcf.expenses
        )
        ORDER BY mcf.month_start ASC
      )
      FROM monthly_cash_flow mcf
    ),
    '[]'::json
  ) AS monthly_cash_flow,
  COALESCE(
    (
      SELECT json_agg(
        json_build_object(
          'month', nwh.month,
          'assets', nwh.assets,
          'liabilities', nwh.liabilities,
          'net_worth', nwh.net_worth,
          'unconverted_count', nwh.unconverted_count
        )
        ORDER BY nwh.month_start ASC
      )
      FROM net_worth_history nwh
    ),
    '[]'::json
  ) AS net_worth_history,
  COALESCE(
    (
      SELECT json_agg(
        json_build_object(
          'category_id', ccr.category_id,
          'category_name', ccr.category_name,
          'current_amount', ccr.current_amount,
          'previous_amount', ccr.previous_amount
        )
      )
      FROM category_comparison_rows ccr
    ),
    '[]'::json
  ) AS category_comparison
FROM household_context hc
CROSS JOIN comparison_window cw;
`;

export async function queryDashboardTrends(
  householdId: string,
  monthsCount: number,
): Promise<DashboardTrendsDbRow | null> {
  const result = await db.query<DashboardTrendsDbRow>(DASHBOARD_TRENDS_SQL, [
    householdId,
    monthsCount,
  ]);

  return result.rows[0] ?? null;
}

const HOUSEHOLD_ALERT_SETTINGS_SQL = `
  SELECT
    h.base_currency_code,
    h.time_zone,
    h.card_due_alert_days,
    h.budget_alert_warning_pct,
    h.budget_alert_critical_pct,
    h.whatsapp_alerts_enabled
  FROM households h
  WHERE h.id = $1
  LIMIT 1
`;

const CARD_DUE_ALERTS_SQL = `
  WITH household_today AS (
    SELECT (NOW() AT TIME ZONE h.time_zone)::date AS today
    FROM households h
    WHERE h.id = $1
  )
  SELECT
    csb.statement_id::text AS statement_id,
    csb.account_id::text AS account_id,
    a.name AS account_name,
    to_char(csb.due_date, 'YYYY-MM-DD') AS due_date,
    (csb.due_date - ht.today)::int AS days_until_due,
    a.currency_code,
    ROUND(csb.outstanding_amount, 2)::text AS outstanding_amount,
    CASE
      WHEN ab.conversion_status = 'base_currency'
        THEN ROUND(csb.outstanding_amount, 2)::text
      WHEN ab.exchange_rate_to_base IS NOT NULL
        THEN ROUND(csb.outstanding_amount * ab.exchange_rate_to_base, 2)::text
      ELSE NULL
    END AS outstanding_amount_base,
    csb.payment_status
  FROM credit_card_statement_balances csb
  JOIN accounts a
    ON a.id = csb.account_id
   AND a.household_id = csb.household_id
  JOIN account_balances ab
    ON ab.account_id = csb.account_id
   AND ab.household_id = csb.household_id
  CROSS JOIN household_today ht
  WHERE csb.household_id = $1
    AND ab.is_active = TRUE
    AND csb.payment_status IN ('pending', 'partially_paid')
    AND csb.outstanding_amount > 0
    AND csb.due_date <= (ht.today + $2::int)
  ORDER BY csb.due_date ASC, a.name ASC
`;

const BUDGET_ALERTS_SQL = `
  WITH household_context AS (
    SELECT
      h.id AS household_id,
      h.time_zone,
      (NOW() AT TIME ZONE h.time_zone)::date AS today
    FROM households h
    WHERE h.id = $1
  ),
  evaluated_budgets AS (
    SELECT
      b.id::text AS budget_id,
      b.name,
      b.category_id::text AS category_id,
      c.name AS category_name,
      to_char(b.period_start, 'YYYY-MM-DD') AS period_start,
      to_char(b.period_end, 'YYYY-MM-DD') AS period_end,
      b.currency_code,
      ROUND(b.amount_base, 2)::text AS amount_base,
      ROUND(COALESCE(spending.spent_amount_base, 0), 2)::text AS spent_amount_base,
      ROUND(
        (COALESCE(spending.spent_amount_base, 0) / NULLIF(b.amount_base, 0)) * 100,
        2
      )::double precision AS execution_percentage
    FROM budgets b
    JOIN household_context hc
      ON hc.household_id = b.household_id
    JOIN categories c
      ON c.id = b.category_id
     AND (
       c.household_id = b.household_id
       OR c.household_id IS NULL
     )
    LEFT JOIN LATERAL (
      WITH RECURSIVE category_tree(id) AS (
        SELECT category.id
        FROM categories category
        WHERE category.id = b.category_id
          AND category.category_type = 'expense'
          AND (
            category.household_id = b.household_id
            OR category.household_id IS NULL
          )

        UNION

        SELECT child.id
        FROM categories child
        JOIN category_tree parent
          ON child.parent_id = parent.id
        WHERE child.category_type = 'expense'
          AND (
            child.household_id = b.household_id
            OR child.household_id IS NULL
          )
      )
      SELECT COALESCE(SUM(t.amount_base), 0) AS spent_amount_base
      FROM transactions t
      JOIN category_tree tree
        ON tree.id = t.category_id
      WHERE t.household_id = b.household_id
        AND t.transaction_type = 'expense'
        AND t.status = 'posted'
        AND ((t.occurred_at AT TIME ZONE hc.time_zone)::date)
            BETWEEN b.period_start AND b.period_end
    ) spending ON TRUE
    WHERE b.household_id = $1
      AND b.is_active = TRUE
      AND b.period_start <= hc.today
      AND b.period_end >= hc.today
      AND b.amount_base IS NOT NULL
      AND b.amount_base > 0
  )
  SELECT
    eb.budget_id,
    eb.name,
    eb.category_id,
    eb.category_name,
    eb.period_start,
    eb.period_end,
    eb.currency_code,
    eb.amount_base,
    eb.spent_amount_base,
    eb.execution_percentage
  FROM evaluated_budgets eb
  WHERE eb.execution_percentage >= $2::double precision
  ORDER BY eb.execution_percentage DESC, eb.category_name ASC
`;

export async function queryHouseholdAlertSettings(
  householdId: string,
): Promise<HouseholdAlertSettingsDbRow | null> {
  const result = await db.query<HouseholdAlertSettingsDbRow>(
    HOUSEHOLD_ALERT_SETTINGS_SQL,
    [householdId],
  );

  return result.rows[0] ?? null;
}

export async function queryCardDueAlerts(
  householdId: string,
  cardDueDays: number,
): Promise<CardDueAlertDbRow[]> {
  const result = await db.query<CardDueAlertDbRow>(CARD_DUE_ALERTS_SQL, [
    householdId,
    cardDueDays,
  ]);

  return result.rows;
}

export async function queryBudgetAlerts(
  householdId: string,
  warningPct: number,
): Promise<BudgetAlertDbRow[]> {
  const result = await db.query<BudgetAlertDbRow>(BUDGET_ALERTS_SQL, [
    householdId,
    warningPct,
  ]);

  return result.rows;
}

const DASHBOARD_AVAILABLE_BALANCE_SQL = `
WITH household_context AS (
  SELECT
    h.id AS household_id,
    h.base_currency_code,
    h.time_zone
  FROM households h
  WHERE h.id = $1
),
date_context AS (
  SELECT
    (NOW() AT TIME ZONE hc.time_zone)::date AS today,
    (
      date_trunc('month', (NOW() AT TIME ZONE hc.time_zone)::date)
      + INTERVAL '1 month - 1 day'
    )::date AS month_end
  FROM household_context hc
),
liquid_accounts AS (
  SELECT
    COALESCE(
      SUM(ab.balance_base) FILTER (WHERE ab.balance_base IS NOT NULL),
      0
    ) AS liquid_balance_base,
    COUNT(ab.account_id)::int AS liquid_account_count,
    COUNT(ab.account_id) FILTER (
      WHERE ab.balance <> 0 AND ab.balance_base IS NULL
    )::int AS unconverted_liquid_count
  FROM account_balances ab
  WHERE ab.household_id = $1
    AND ab.is_active = TRUE
    AND ab.include_in_net_worth = TRUE
    AND ab.account_type IN ('cash', 'bank', 'digital_wallet')
),
pending_card_statements AS (
  SELECT
    csb.statement_id,
    csb.due_date,
    CASE
      WHEN ab.conversion_status = 'base_currency'
        THEN csb.outstanding_amount
      WHEN ab.exchange_rate_to_base IS NOT NULL
        THEN csb.outstanding_amount * ab.exchange_rate_to_base
      ELSE NULL
    END AS outstanding_amount_base
  FROM credit_card_statement_balances csb
  JOIN account_balances ab
    ON ab.account_id = csb.account_id
   AND ab.household_id = csb.household_id
  WHERE csb.household_id = $1
    AND ab.is_active = TRUE
    AND csb.payment_status IN ('pending', 'partially_paid')
    AND csb.outstanding_amount > 0
),
card_statements_summary AS (
  SELECT
    COALESCE(
      SUM(pcs.outstanding_amount_base) FILTER (
        WHERE pcs.due_date <= dc.month_end
          AND pcs.outstanding_amount_base IS NOT NULL
      ),
      0
    ) AS pending_card_statements_this_month_base,
    COUNT(pcs.statement_id) FILTER (
      WHERE pcs.due_date <= dc.month_end
    )::int AS pending_statements_this_month_count,
    COALESCE(
      SUM(pcs.outstanding_amount_base) FILTER (
        WHERE pcs.outstanding_amount_base IS NOT NULL
      ),
      0
    ) AS pending_card_statements_all_base,
    COUNT(pcs.statement_id)::int AS pending_statements_all_count,
    (
      COUNT(pcs.statement_id) FILTER (
        WHERE pcs.outstanding_amount_base IS NULL
      ) > 0
    ) AS has_unconverted_cards
  FROM pending_card_statements pcs
  CROSS JOIN date_context dc
),
remaining_recurring AS (
  SELECT
    rt.id,
    CASE
      WHEN ab.conversion_status = 'base_currency'
        THEN rt.amount
      WHEN ab.exchange_rate_to_base IS NOT NULL
        THEN rt.amount * ab.exchange_rate_to_base
      ELSE NULL
    END AS amount_base
  FROM recurring_transactions rt
  JOIN account_balances ab
    ON ab.account_id = rt.account_id
   AND ab.household_id = rt.household_id
  CROSS JOIN date_context dc
  WHERE rt.household_id = $1
    AND rt.is_active = TRUE
    AND rt.transaction_type = 'expense'
    AND rt.next_occurrence >= dc.today
    AND rt.next_occurrence <= dc.month_end
    AND (rt.end_date IS NULL OR rt.next_occurrence <= rt.end_date)
),
recurring_summary AS (
  SELECT
    COALESCE(
      SUM(rr.amount_base) FILTER (WHERE rr.amount_base IS NOT NULL),
      0
    ) AS remaining_recurring_expenses_base,
    COUNT(rr.id)::int AS remaining_recurring_count,
    (
      COUNT(rr.id) FILTER (WHERE rr.amount_base IS NULL) > 0
    ) AS has_unconverted_recurring
  FROM remaining_recurring rr
)
SELECT
  hc.base_currency_code,
  to_char(dc.month_end, 'YYYY-MM-DD') AS month_end,
  ROUND(la.liquid_balance_base, 2)::text AS liquid_balance_base,
  la.liquid_account_count,
  la.unconverted_liquid_count,
  ROUND(css.pending_card_statements_this_month_base, 2)::text
    AS pending_card_statements_this_month_base,
  css.pending_statements_this_month_count,
  ROUND(css.pending_card_statements_all_base, 2)::text
    AS pending_card_statements_all_base,
  css.pending_statements_all_count,
  css.has_unconverted_cards,
  ROUND(rs.remaining_recurring_expenses_base, 2)::text
    AS remaining_recurring_expenses_base,
  rs.remaining_recurring_count,
  rs.has_unconverted_recurring
FROM household_context hc
CROSS JOIN date_context dc
CROSS JOIN liquid_accounts la
CROSS JOIN card_statements_summary css
CROSS JOIN recurring_summary rs;
`;

export async function queryDashboardAvailableBalance(
  householdId: string,
): Promise<DashboardAvailableBalanceDbRow | null> {
  const result = await db.query<DashboardAvailableBalanceDbRow>(
    DASHBOARD_AVAILABLE_BALANCE_SQL,
    [householdId],
  );

  return result.rows[0] ?? null;
}

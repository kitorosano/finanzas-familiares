-- Migration 029: Apply credit card income transactions as statement credits and rollover advances

BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schema_migrations
        WHERE version = '029'
    ) THEN
        RAISE EXCEPTION 'Migration 029 already applied';
    END IF;
END;
$$;


-- =========================================================
-- 1. Helper: compute credit card billing cycle due date
-- =========================================================

CREATE OR REPLACE FUNCTION public.compute_credit_card_cycle_due_date(
    p_occurred_at TIMESTAMPTZ,
    p_time_zone VARCHAR(64),
    p_closing_day SMALLINT,
    p_due_day SMALLINT,
    p_month_offset SMALLINT
)
RETURNS DATE
LANGUAGE plpgsql
STABLE
AS $function$
DECLARE
    v_local_date DATE;
    v_closing_month DATE;
    v_closing_date DATE;
    v_due_month DATE;
    v_days_in_month INTEGER;
BEGIN
    v_local_date := (p_occurred_at AT TIME ZONE p_time_zone)::DATE;
    v_closing_month := DATE_TRUNC('month', v_local_date)::DATE;

    v_days_in_month := EXTRACT(
        DAY FROM (
            v_closing_month + INTERVAL '1 month - 1 day'
        )
    )::INTEGER;

    v_closing_date :=
        v_closing_month
        + LEAST(p_closing_day, v_days_in_month) - 1;

    -- Operations after the closing date belong to the next cycle.
    IF v_local_date > v_closing_date THEN
        v_closing_month := (v_closing_month + INTERVAL '1 month')::DATE;
    END IF;

    v_due_month := (
        v_closing_month
        + MAKE_INTERVAL(months => p_month_offset)
    )::DATE;

    v_days_in_month := EXTRACT(
        DAY FROM (
            v_due_month + INTERVAL '1 month - 1 day'
        )
    )::INTEGER;

    RETURN v_due_month + LEAST(p_due_day, v_days_in_month) - 1;
END;
$function$;

COMMENT ON FUNCTION public.compute_credit_card_cycle_due_date(
    TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT, SMALLINT
) IS
'Computes the statement due date corresponding to a local timestamp and credit card billing cycle.';


-- =========================================================
-- 2. Allow posted income credits on the card in statement payments
-- =========================================================

CREATE OR REPLACE FUNCTION public.validate_credit_card_statement_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
    v_statement_account UUID;
    v_statement_total NUMERIC(20,6);
    v_statement_currency CHAR(3);

    v_source_account UUID;
    v_transfer_account UUID;
    v_transfer_amount NUMERIC(20,6);
    v_transaction_amount NUMERIC(20,6);
    v_transaction_currency CHAR(3);
    v_transfer_currency CHAR(3);

    v_transaction_type VARCHAR(20);
    v_transaction_status VARCHAR(20);
    v_source_account_type VARCHAR(30);

    v_source_capacity NUMERIC(20,6);
    v_statement_allocated NUMERIC(20,6);
    v_tx_allocated NUMERIC(20,6);
BEGIN
    IF NEW.amount IS NULL OR NEW.amount <= 0 THEN
        RAISE EXCEPTION 'El importe asignado debe ser mayor que cero';
    END IF;

    SELECT
        s.account_id,
        s.total_due,
        a.currency_code
    INTO
        v_statement_account,
        v_statement_total,
        v_statement_currency
    FROM credit_card_statements s
    JOIN accounts a
      ON a.id = s.account_id
     AND a.household_id = s.household_id
    WHERE s.id = NEW.statement_id
      AND s.household_id = NEW.household_id
    FOR UPDATE OF s;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Credit card statement not found';
    END IF;

    SELECT
        t.transaction_type,
        t.status,
        t.account_id,
        t.transfer_account_id,
        t.transfer_amount,
        t.amount,
        t.currency_code,
        t.transfer_currency_code,
        src.account_type
    INTO
        v_transaction_type,
        v_transaction_status,
        v_source_account,
        v_transfer_account,
        v_transfer_amount,
        v_transaction_amount,
        v_transaction_currency,
        v_transfer_currency,
        v_source_account_type
    FROM transactions t
    JOIN accounts src
      ON src.id = t.account_id
     AND src.household_id = t.household_id
    WHERE t.id = NEW.transaction_id
      AND t.household_id = NEW.household_id
    FOR UPDATE OF t;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Payment transaction not found';
    END IF;

    IF v_transaction_type = 'transfer'
       AND v_transaction_status = 'posted'
       AND v_transfer_account = v_statement_account
       AND v_source_account_type <> 'credit_card'
       AND v_transaction_currency = v_statement_currency
       AND v_transfer_currency = v_statement_currency
       AND v_transaction_amount = v_transfer_amount
    THEN
        v_source_capacity := v_transfer_amount;
    ELSIF v_transaction_type = 'income'
       AND v_transaction_status = 'posted'
       AND v_source_account = v_statement_account
       AND v_transaction_currency = v_statement_currency
    THEN
        v_source_capacity := v_transaction_amount;
    ELSE
        RAISE EXCEPTION
            'Payment must be a posted transfer to the credit card or a posted income on the same credit card and currency';
    END IF;

    SELECT COALESCE(SUM(amount), 0)
    INTO v_statement_allocated
    FROM credit_card_statement_payments
    WHERE statement_id = NEW.statement_id
      AND id <> NEW.id;

    IF v_statement_allocated + NEW.amount > v_statement_total THEN
        RAISE EXCEPTION
            'Payment allocations exceed statement outstanding amount';
    END IF;

    SELECT COALESCE(SUM(amount), 0)
    INTO v_tx_allocated
    FROM credit_card_statement_payments
    WHERE transaction_id = NEW.transaction_id
      AND id <> NEW.id;

    IF v_tx_allocated + NEW.amount > v_source_capacity THEN
        RAISE EXCEPTION
            'Payment allocations exceed the source transaction amount';
    END IF;

    RETURN NEW;
END;
$function$;


-- =========================================================
-- 3. Protect allocated income credits on direct SQL updates
-- =========================================================

CREATE OR REPLACE FUNCTION public.protect_allocated_card_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
    v_allocated NUMERIC(20,6);
BEGIN
    SELECT COALESCE(SUM(amount), 0)
    INTO v_allocated
    FROM credit_card_statement_payments
    WHERE transaction_id = OLD.id;

    IF v_allocated > 0 THEN
        IF OLD.transaction_type = 'income' THEN
            IF NEW.transaction_type <> 'income'
               OR NEW.status <> 'posted'
               OR NEW.account_id <> OLD.account_id
               OR NEW.household_id <> OLD.household_id
               OR NEW.amount < v_allocated
            THEN
                RAISE EXCEPTION
                    'Cannot invalidate an income transaction with allocated credit card credits';
            END IF;
        ELSE
            IF NEW.transaction_type <> 'transfer'
               OR NEW.status <> 'posted'
               OR NEW.transfer_amount < v_allocated
               OR EXISTS (
                   SELECT 1
                   FROM credit_card_statement_payments p
                   JOIN credit_card_statements s
                     ON s.id = p.statement_id
                    AND s.household_id = p.household_id
                   WHERE p.transaction_id = OLD.id
                     AND (
                         s.account_id <> NEW.transfer_account_id
                         OR p.household_id <> NEW.household_id
                     )
               )
            THEN
                RAISE EXCEPTION
                    'Cannot invalidate a transfer with allocated credit card payments';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;


-- =========================================================
-- 4. Auto-apply transfer advances and income credits to statements
-- =========================================================

CREATE OR REPLACE FUNCTION public.apply_credit_card_advances_to_statement(
    p_statement_id UUID
)
RETURNS NUMERIC(20,6)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_household_id UUID;
    v_card_account_id UUID;
    v_card_currency CHAR(3);
    v_closing_day SMALLINT;
    v_due_day SMALLINT;
    v_month_offset SMALLINT;
    v_timezone VARCHAR(64);
    v_statement_due_date DATE;
    v_total_due NUMERIC(20,6);

    v_paid NUMERIC(20,6);
    v_outstanding NUMERIC(20,6);

    v_advance RECORD;
    v_allocated NUMERIC(20,6);
    v_available NUMERIC(20,6);
    v_allocation NUMERIC(20,6);
    v_total_applied NUMERIC(20,6) := 0;
BEGIN
    SELECT
        s.household_id,
        s.account_id,
        s.due_date,
        s.total_due,
        a.currency_code,
        a.statement_closing_day,
        a.payment_due_day,
        a.payment_due_month_offset,
        h.time_zone
    INTO
        v_household_id,
        v_card_account_id,
        v_statement_due_date,
        v_total_due,
        v_card_currency,
        v_closing_day,
        v_due_day,
        v_month_offset,
        v_timezone
    FROM credit_card_statements s
    JOIN accounts a
      ON a.id = s.account_id
     AND a.household_id = s.household_id
    JOIN households h
      ON h.id = s.household_id
    WHERE s.id = p_statement_id
    FOR UPDATE OF s;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Credit card statement not found';
    END IF;

    SELECT COALESCE(SUM(amount), 0)
    INTO v_paid
    FROM credit_card_statement_payments
    WHERE statement_id = p_statement_id;

    v_outstanding := ROUND(v_total_due - v_paid, 6);

    IF v_outstanding <= 0 THEN
        RETURN 0;
    END IF;

    -- Oldest unapplied advances and eligible card income credits are used first.
    FOR v_advance IN
        SELECT
            t.id,
            t.transaction_type,
            t.description,
            CASE
                WHEN t.transaction_type = 'transfer' THEN t.transfer_amount
                ELSE t.amount
            END AS capacity_amount
        FROM transactions t
        JOIN accounts src
          ON src.id = t.account_id
         AND src.household_id = t.household_id
        WHERE t.household_id = v_household_id
          AND t.status = 'posted'
          AND (
              (
                  t.transaction_type = 'transfer'
                  AND t.transfer_account_id = v_card_account_id
                  AND t.currency_code = v_card_currency
                  AND t.transfer_currency_code = v_card_currency
                  AND t.amount = t.transfer_amount
                  AND src.account_type <> 'credit_card'
                  AND t.transfer_amount > (
                      SELECT COALESCE(SUM(p.amount), 0)
                      FROM credit_card_statement_payments p
                      WHERE p.transaction_id = t.id
                  )
              )
              OR (
                  t.transaction_type = 'income'
                  AND t.account_id = v_card_account_id
                  AND t.currency_code = v_card_currency
                  AND t.amount > (
                      SELECT COALESCE(SUM(p.amount), 0)
                      FROM credit_card_statement_payments p
                      WHERE p.transaction_id = t.id
                  )
                  AND v_statement_due_date >= (
                      CASE
                          WHEN v_closing_day IS NOT NULL
                               AND v_due_day IS NOT NULL
                               AND v_month_offset IS NOT NULL
                          THEN public.compute_credit_card_cycle_due_date(
                              t.occurred_at,
                              v_timezone,
                              v_closing_day,
                              v_due_day,
                              v_month_offset
                          )
                          ELSE (t.occurred_at AT TIME ZONE v_timezone)::DATE
                      END
                  )
              )
          )
        ORDER BY
            t.occurred_at,
            t.created_at,
            t.id
        FOR UPDATE OF t
    LOOP
        SELECT COALESCE(SUM(amount), 0)
        INTO v_allocated
        FROM credit_card_statement_payments
        WHERE transaction_id = v_advance.id;

        v_available := ROUND(
            v_advance.capacity_amount - v_allocated,
            6
        );

        IF v_available <= 0 THEN
            CONTINUE;
        END IF;

        v_allocation := LEAST(v_available, v_outstanding);

        IF v_allocation <= 0 THEN
            EXIT;
        END IF;

        INSERT INTO credit_card_statement_payments (
            household_id,
            statement_id,
            transaction_id,
            amount,
            notes
        )
        VALUES (
            v_household_id,
            p_statement_id,
            v_advance.id,
            v_allocation,
            CASE
                WHEN v_advance.transaction_type = 'income'
                    THEN COALESCE(NULLIF(TRIM(v_advance.description), ''), 'Crédito / ingreso en tarjeta')
                ELSE 'Aplicación automática de saldo a favor'
            END
        )
        ON CONFLICT (statement_id, transaction_id)
        DO UPDATE SET
            amount =
                credit_card_statement_payments.amount
                + EXCLUDED.amount,
            notes = COALESCE(
                credit_card_statement_payments.notes,
                EXCLUDED.notes
            );

        v_outstanding := ROUND(v_outstanding - v_allocation, 6);
        v_total_applied := v_total_applied + v_allocation;

        EXIT WHEN v_outstanding <= 0;
    END LOOP;

    RETURN v_total_applied;
END;
$function$;


-- =========================================================
-- 5. Sync a credit card income transaction to statements
-- =========================================================

CREATE OR REPLACE FUNCTION public.sync_credit_card_income_credit(
    p_transaction_id UUID
)
RETURNS NUMERIC(20,6)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_household_id UUID;
    v_account_id UUID;
    v_account_type VARCHAR(30);
    v_card_currency CHAR(3);
    v_closing_day SMALLINT;
    v_due_day SMALLINT;
    v_month_offset SMALLINT;
    v_timezone VARCHAR(64);

    v_transaction_type VARCHAR(20);
    v_transaction_status VARCHAR(20);
    v_tx_currency CHAR(3);
    v_amount NUMERIC(20,6);
    v_occurred_at TIMESTAMPTZ;
    v_description TEXT;

    v_freed_statement_ids UUID[];
    v_cycle_due_date DATE;
    v_remaining NUMERIC(20,6);
    v_allocation NUMERIC(20,6);
    v_total_applied NUMERIC(20,6) := 0;

    v_statement RECORD;
    v_st_id UUID;
BEGIN
    SELECT
        t.household_id,
        t.account_id,
        t.transaction_type,
        t.status,
        t.currency_code,
        t.amount,
        t.occurred_at,
        t.description,
        a.account_type,
        a.currency_code,
        a.statement_closing_day,
        a.payment_due_day,
        a.payment_due_month_offset,
        h.time_zone
    INTO
        v_household_id,
        v_account_id,
        v_transaction_type,
        v_transaction_status,
        v_tx_currency,
        v_amount,
        v_occurred_at,
        v_description,
        v_account_type,
        v_card_currency,
        v_closing_day,
        v_due_day,
        v_month_offset,
        v_timezone
    FROM transactions t
    JOIN accounts a
      ON a.id = t.account_id
     AND a.household_id = t.household_id
    JOIN households h
      ON h.id = t.household_id
    WHERE t.id = p_transaction_id
    FOR UPDATE OF t, a, h;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction not found';
    END IF;

    -- Clear any previous allocations for this transaction.
    WITH deleted AS (
        DELETE FROM credit_card_statement_payments
        WHERE household_id = v_household_id
          AND transaction_id = p_transaction_id
        RETURNING statement_id
    )
    SELECT ARRAY_AGG(DISTINCT statement_id)
    INTO v_freed_statement_ids
    FROM deleted;

    IF v_transaction_type = 'income'
       AND v_transaction_status = 'posted'
       AND v_account_type = 'credit_card'
       AND v_tx_currency = v_card_currency
    THEN
        -- Lock all statements for this card in deterministic chronological order.
        PERFORM s.id
        FROM credit_card_statements s
        WHERE s.household_id = v_household_id
          AND s.account_id = v_account_id
        ORDER BY s.due_date, s.closing_date, s.id
        FOR UPDATE OF s;

        IF v_closing_day IS NOT NULL
           AND v_due_day IS NOT NULL
           AND v_month_offset IS NOT NULL
        THEN
            v_cycle_due_date := public.compute_credit_card_cycle_due_date(
                v_occurred_at,
                v_timezone,
                v_closing_day,
                v_due_day,
                v_month_offset
            );
        ELSE
            v_cycle_due_date := (v_occurred_at AT TIME ZONE v_timezone)::DATE;
        END IF;

        v_remaining := ROUND(v_amount, 6);

        -- Apply first to the closing cycle matching occurred_at, then roll excess forward.
        FOR v_statement IN
            SELECT
                b.statement_id,
                b.outstanding_amount
            FROM credit_card_statement_balances b
            WHERE b.household_id = v_household_id
              AND b.account_id = v_account_id
              AND b.outstanding_amount > 0
              AND b.due_date >= v_cycle_due_date
            ORDER BY
                b.due_date,
                b.closing_date,
                b.statement_id
        LOOP
            EXIT WHEN v_remaining <= 0;

            v_allocation := LEAST(v_remaining, v_statement.outstanding_amount);

            INSERT INTO credit_card_statement_payments (
                household_id,
                statement_id,
                transaction_id,
                amount,
                notes
            )
            VALUES (
                v_household_id,
                v_statement.statement_id,
                p_transaction_id,
                v_allocation,
                COALESCE(NULLIF(TRIM(v_description), ''), 'Crédito / ingreso en tarjeta')
            );

            v_remaining := ROUND(v_remaining - v_allocation, 6);
            v_total_applied := v_total_applied + v_allocation;
        END LOOP;
    END IF;

    -- Re-apply any other unapplied advances/credits to statements freed above.
    IF COALESCE(array_length(v_freed_statement_ids, 1), 0) > 0 THEN
        FOR v_st_id IN
            SELECT s.id
            FROM credit_card_statements s
            WHERE s.id = ANY(v_freed_statement_ids)
            ORDER BY s.due_date, s.closing_date, s.id
        LOOP
            PERFORM public.apply_credit_card_advances_to_statement(v_st_id);
        END LOOP;
    END IF;

    RETURN v_total_applied;
END;
$function$;

COMMENT ON FUNCTION public.sync_credit_card_income_credit(UUID) IS
'Applies a posted credit card income transaction to the matching closing cycle statement first and rolls any excess forward to subsequent statements.';


-- =========================================================
-- 6. Include unapplied card income credits in card positions view
-- =========================================================

CREATE OR REPLACE VIEW public.credit_card_account_positions AS
WITH statement_totals AS (
    SELECT
        account_id,
        household_id,
        SUM(outstanding_amount) AS outstanding_statement_balance
    FROM credit_card_statement_balances
    GROUP BY account_id, household_id
),
advance_per_source AS (
    SELECT
        t.id,
        CASE
            WHEN t.transaction_type = 'transfer' THEN t.transfer_account_id
            ELSE t.account_id
        END AS card_account_id,
        CASE
            WHEN t.transaction_type = 'transfer' THEN t.transfer_amount
            ELSE t.amount
        END AS source_amount,
        COALESCE(SUM(p.amount), 0) AS allocated_amount
    FROM transactions t
    JOIN accounts src
      ON src.id = t.account_id
     AND src.household_id = t.household_id
    LEFT JOIN accounts target
      ON target.id = t.transfer_account_id
     AND target.household_id = t.household_id
    LEFT JOIN credit_card_statement_payments p
      ON p.transaction_id = t.id
     AND p.household_id = t.household_id
    WHERE t.status = 'posted'
      AND (
          (
              t.transaction_type = 'transfer'
              AND target.account_type = 'credit_card'
              AND src.account_type <> 'credit_card'
              AND t.currency_code = target.currency_code
              AND t.transfer_currency_code = target.currency_code
              AND t.amount = t.transfer_amount
          )
          OR (
              t.transaction_type = 'income'
              AND src.account_type = 'credit_card'
              AND t.currency_code = src.currency_code
          )
      )
    GROUP BY
        t.id,
        t.transaction_type,
        t.transfer_account_id,
        t.account_id,
        t.transfer_amount,
        t.amount
),
advance_totals AS (
    SELECT
        card_account_id AS account_id,
        SUM(
            GREATEST(source_amount - allocated_amount, 0)
        ) AS unapplied_advances
    FROM advance_per_source
    GROUP BY card_account_id
)
SELECT
    a.id AS account_id,
    a.household_id,
    a.name AS card_name,
    a.currency_code,
    a.credit_limit,

    ab.balance AS signed_balance,

    GREATEST(-ab.balance, 0) AS debt_balance,
    GREATEST(ab.balance, 0) AS credit_balance,

    COALESCE(
        st.outstanding_statement_balance,
        0
    ) AS outstanding_statement_balance,

    COALESCE(
        adv.unapplied_advances,
        0
    ) AS unapplied_advances

FROM accounts a
JOIN account_balances ab
  ON ab.account_id = a.id
 AND ab.household_id = a.household_id
LEFT JOIN statement_totals st
  ON st.account_id = a.id
 AND st.household_id = a.household_id
LEFT JOIN advance_totals adv
  ON adv.account_id = a.id
WHERE a.account_type = 'credit_card';


-- =========================================================
-- 7. Backfill existing posted income transactions on credit cards
-- =========================================================

DO $$
DECLARE
    v_tx_id UUID;
BEGIN
    FOR v_tx_id IN
        SELECT t.id
        FROM transactions t
        JOIN accounts a
          ON a.id = t.account_id
         AND a.household_id = t.household_id
        WHERE t.transaction_type = 'income'
          AND t.status = 'posted'
          AND a.account_type = 'credit_card'
          AND t.currency_code = a.currency_code
        ORDER BY t.occurred_at, t.created_at, t.id
    LOOP
        PERFORM public.sync_credit_card_income_credit(v_tx_id);
    END LOOP;
END;
$$;


-- =========================================================
-- 8. Register migration
-- =========================================================

INSERT INTO schema_migrations (version, description)
VALUES (
    '029',
    'Apply credit card income transactions as statement credits and rollover advances'
);

COMMIT;

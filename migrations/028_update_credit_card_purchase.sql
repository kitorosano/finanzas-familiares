BEGIN;

-- Evitar ejecutar dos veces la migración
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schema_migrations
        WHERE version = '028'
    ) THEN
        RAISE EXCEPTION 'La migración 028 ya fue aplicada';
    END IF;
END;
$$;

-- Actualizar atómicamente cuotas y resúmenes de una compra con tarjeta ya registrada
CREATE OR REPLACE FUNCTION public.update_credit_card_purchase_auto(
    p_transaction_id UUID,
    p_installments_count SMALLINT,
    p_updated_by UUID DEFAULT NULL
)
RETURNS TABLE (
    purchase_id UUID,
    old_installments_count SMALLINT,
    new_installments_count SMALLINT,
    old_first_due_date DATE,
    new_first_due_date DATE,
    removed_installments_count INTEGER,
    affected_statement_ids UUID[],
    deleted_empty_statement_ids UUID[]
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_household_id UUID;
    v_account_id UUID;
    v_purchase_id UUID;
    v_old_installments_count SMALLINT;
    v_old_first_due_date DATE;
    v_amount NUMERIC(20,6);
    v_occurred_at TIMESTAMPTZ;
    v_timezone VARCHAR(64);

    v_transaction_type VARCHAR(20);
    v_transaction_status VARCHAR(20);
    v_transaction_currency CHAR(3);
    v_account_currency CHAR(3);
    v_account_type VARCHAR(30);

    v_closing_day SMALLINT;
    v_due_day SMALLINT;
    v_month_offset SMALLINT;

    v_local_purchase_date DATE;
    v_closing_month DATE;
    v_closing_date DATE;
    v_due_month DATE;
    v_new_first_due_date DATE;
    v_expected_due_date DATE;
    v_previous_month DATE;
    v_period_start DATE;
    v_due_date DATE;

    v_days_in_month INTEGER;
    v_previous_days INTEGER;

    v_base_amount NUMERIC(20,6);
    v_installment_amount NUMERIC(20,6);
    v_installment_number INTEGER;

    v_target_period_starts DATE[] := '{}';
    v_target_period_ends DATE[] := '{}';
    v_target_due_dates DATE[] := '{}';

    v_old_statement_ids UUID[] := '{}';
    v_existing_target_statement_ids UUID[] := '{}';
    v_all_lock_statement_ids UUID[] := '{}';
    v_new_statement_ids UUID[] := '{}';
    v_affected_statement_ids UUID[] := '{}';
    v_deleted_empty_statement_ids UUID[] := '{}';

    v_allocated_payments NUMERIC(20,6);
    v_removed_count INTEGER := 0;
    v_statement_id UUID;
BEGIN
    IF p_installments_count IS NULL
       OR p_installments_count NOT BETWEEN 1 AND 240 THEN
        RAISE EXCEPTION
            'Installments count must be between 1 and 240';
    END IF;

    -- Lockear transacción, cuenta, hogar y compra en orden consistente
    SELECT
        t.household_id,
        t.account_id,
        t.amount,
        t.occurred_at,
        t.transaction_type,
        t.status,
        t.currency_code,
        a.currency_code,
        a.account_type,
        a.statement_closing_day,
        a.payment_due_day,
        a.payment_due_month_offset,
        h.time_zone,
        p.id,
        p.installments_count,
        p.first_due_date
    INTO
        v_household_id,
        v_account_id,
        v_amount,
        v_occurred_at,
        v_transaction_type,
        v_transaction_status,
        v_transaction_currency,
        v_account_currency,
        v_account_type,
        v_closing_day,
        v_due_day,
        v_month_offset,
        v_timezone,
        v_purchase_id,
        v_old_installments_count,
        v_old_first_due_date
    FROM transactions t
    JOIN accounts a
      ON a.id = t.account_id
     AND a.household_id = t.household_id
    JOIN households h
      ON h.id = t.household_id
    JOIN credit_card_purchases p
      ON p.transaction_id = t.id
     AND p.household_id = t.household_id
    WHERE t.id = p_transaction_id
    FOR UPDATE OF t, a, h, p;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction or credit card purchase not found';
    END IF;

    IF v_transaction_type <> 'expense'
       OR v_transaction_status <> 'posted'
       OR v_account_type <> 'credit_card' THEN
        RAISE EXCEPTION
            'Transaction must be a posted expense on a credit card';
    END IF;

    IF v_transaction_currency <> v_account_currency THEN
        RAISE EXCEPTION
            'Transaction currency does not match card currency';
    END IF;

    IF v_closing_day IS NULL
       OR v_due_day IS NULL
       OR v_month_offset IS NULL THEN
        RAISE EXCEPTION
            'Credit card billing cycle is not configured';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_timezone_names
        WHERE name = v_timezone
    ) THEN
        RAISE EXCEPTION
            'Invalid household timezone: %', v_timezone;
    END IF;

    v_base_amount := ROUND(
        v_amount / p_installments_count,
        6
    );

    IF v_base_amount <= 0 THEN
        RAISE EXCEPTION
            'Installment amount is too small for the requested number of installments';
    END IF;

    -- Calcular el nuevo primer vencimiento (misma fórmula que migración 015)
    v_local_purchase_date :=
        (v_occurred_at AT TIME ZONE v_timezone)::DATE;

    v_closing_month :=
        DATE_TRUNC('month', v_local_purchase_date)::DATE;

    v_days_in_month := EXTRACT(
        DAY FROM (
            v_closing_month + INTERVAL '1 month - 1 day'
        )
    )::INTEGER;

    v_closing_date :=
        v_closing_month
        + LEAST(v_closing_day, v_days_in_month) - 1;

    IF v_local_purchase_date > v_closing_date THEN
        v_closing_month :=
            (v_closing_month + INTERVAL '1 month')::DATE;
    END IF;

    v_due_month := (
        v_closing_month
        + MAKE_INTERVAL(months => v_month_offset)
    )::DATE;

    v_days_in_month := EXTRACT(
        DAY FROM (
            v_due_month + INTERVAL '1 month - 1 day'
        )
    )::INTEGER;

    v_new_first_due_date :=
        v_due_month
        + LEAST(v_due_day, v_days_in_month) - 1;

    -- Calcular todas las tuplas destino (misma fórmula que migración 012)
    FOR v_installment_number IN 1..p_installments_count LOOP
        v_due_date := (
            v_new_first_due_date
            + MAKE_INTERVAL(months => v_installment_number - 1)
        )::DATE;

        v_closing_month := (
            DATE_TRUNC('month', v_due_date)
            - MAKE_INTERVAL(months => v_month_offset)
        )::DATE;

        v_days_in_month := EXTRACT(
            DAY FROM (
                v_closing_month + INTERVAL '1 month - 1 day'
            )
        )::INTEGER;

        v_closing_date :=
            v_closing_month + LEAST(v_closing_day, v_days_in_month) - 1;

        v_due_month := (
            v_closing_month
            + MAKE_INTERVAL(months => v_month_offset)
        )::DATE;

        v_days_in_month := EXTRACT(
            DAY FROM (
                v_due_month + INTERVAL '1 month - 1 day'
            )
        )::INTEGER;

        v_expected_due_date :=
            v_due_month + LEAST(v_due_day, v_days_in_month) - 1;

        IF v_due_date <> v_expected_due_date THEN
            RAISE EXCEPTION
                'Installment due date % does not match configured card cycle %',
                v_due_date,
                v_expected_due_date;
        END IF;

        v_previous_month := (
            v_closing_month - INTERVAL '1 month'
        )::DATE;

        v_previous_days := EXTRACT(
            DAY FROM (
                v_previous_month + INTERVAL '1 month - 1 day'
            )
        )::INTEGER;

        v_period_start :=
            v_previous_month
            + LEAST(v_closing_day, v_previous_days);

        v_target_period_starts := ARRAY_APPEND(v_target_period_starts, v_period_start);
        v_target_period_ends := ARRAY_APPEND(v_target_period_ends, v_closing_date);
        v_target_due_dates := ARRAY_APPEND(v_target_due_dates, v_due_date);
    END LOOP;

    -- Reunir resúmenes viejos afectados y resúmenes destino ya existentes
    SELECT COALESCE(ARRAY_AGG(DISTINCT i.statement_id), '{}'::UUID[])
    INTO v_old_statement_ids
    FROM credit_card_installments i
    WHERE i.household_id = v_household_id
      AND i.purchase_id = v_purchase_id
      AND i.statement_id IS NOT NULL;

    SELECT COALESCE(ARRAY_AGG(DISTINCT s.id), '{}'::UUID[])
    INTO v_existing_target_statement_ids
    FROM credit_card_statements s
    JOIN UNNEST(v_target_period_starts, v_target_period_ends)
      AS target(period_start, period_end)
      ON target.period_start = s.period_start
     AND target.period_end = s.period_end
    WHERE s.household_id = v_household_id
      AND s.account_id = v_account_id;

    SELECT COALESCE(ARRAY_AGG(DISTINCT stmt_id), '{}'::UUID[])
    INTO v_all_lock_statement_ids
    FROM UNNEST(v_old_statement_ids || v_existing_target_statement_ids) AS stmt_id;

    -- Lockear la unión en orden determinista y verificar pagos aplicados
    IF CARDINALITY(v_all_lock_statement_ids) > 0 THEN
        PERFORM s.id
        FROM credit_card_statements s
        WHERE s.household_id = v_household_id
          AND s.id = ANY(v_all_lock_statement_ids)
        ORDER BY s.id
        FOR UPDATE OF s;

        SELECT COALESCE(SUM(pay.amount), 0)
        INTO v_allocated_payments
        FROM credit_card_statement_payments pay
        WHERE pay.household_id = v_household_id
          AND pay.statement_id = ANY(v_all_lock_statement_ids);

        IF v_allocated_payments > 0 THEN
            RAISE EXCEPTION
                USING
                    ERRCODE = 'P0001',
                    MESSAGE = 'CREDIT_CARD_PURCHASE_HAS_STATEMENT_PAYMENTS: Cannot update credit card purchase because an affected statement already has allocated payments';
        END IF;
    END IF;

    -- Actualizar compra in-place para preservar FK RESTRICT de transaction_idempotency_keys
    UPDATE credit_card_purchases p
    SET
        installments_count = p_installments_count,
        first_due_date = v_new_first_due_date
    WHERE p.id = v_purchase_id
      AND p.household_id = v_household_id;

    -- Eliminar cuotas viejas (el trigger actualiza total_due en resúmenes viejos)
    DELETE FROM credit_card_installments i
    WHERE i.household_id = v_household_id
      AND i.purchase_id = v_purchase_id;

    GET DIAGNOSTICS v_removed_count = ROW_COUNT;

    -- Regenerar cuotas y resúmenes destino
    FOR v_installment_number IN 1..p_installments_count LOOP
        IF v_installment_number = p_installments_count THEN
            v_installment_amount :=
                v_amount
                - (v_base_amount * (p_installments_count - 1));
        ELSE
            v_installment_amount := v_base_amount;
        END IF;

        v_period_start := v_target_period_starts[v_installment_number];
        v_closing_date := v_target_period_ends[v_installment_number];
        v_due_date := v_target_due_dates[v_installment_number];

        INSERT INTO credit_card_statements (
            household_id,
            account_id,
            period_start,
            period_end,
            closing_date,
            due_date,
            created_by
        )
        VALUES (
            v_household_id,
            v_account_id,
            v_period_start,
            v_closing_date,
            v_closing_date,
            v_due_date,
            p_updated_by
        )
        ON CONFLICT (account_id, period_start, period_end)
        DO NOTHING;

        SELECT s.id
        INTO v_statement_id
        FROM credit_card_statements s
        WHERE s.account_id = v_account_id
          AND s.period_start = v_period_start
          AND s.period_end = v_closing_date;

        v_new_statement_ids := ARRAY_APPEND(v_new_statement_ids, v_statement_id);

        INSERT INTO credit_card_installments (
            household_id,
            purchase_id,
            installment_number,
            due_date,
            amount,
            statement_id
        )
        VALUES (
            v_household_id,
            v_purchase_id,
            v_installment_number,
            v_due_date,
            v_installment_amount,
            v_statement_id
        );
    END LOOP;

    -- Eliminar resúmenes viejos que hayan quedado vacíos (0 cuotas y 0 pagos)
    IF CARDINALITY(v_old_statement_ids) > 0 THEN
        WITH deleted_statements AS (
            DELETE FROM credit_card_statements s
            WHERE s.household_id = v_household_id
              AND s.id = ANY(v_old_statement_ids)
              AND NOT EXISTS (
                  SELECT 1
                  FROM credit_card_installments i
                  WHERE i.statement_id = s.id
              )
              AND NOT EXISTS (
                  SELECT 1
                  FROM credit_card_statement_payments pay
                  WHERE pay.statement_id = s.id
              )
            RETURNING s.id
        )
        SELECT COALESCE(ARRAY_AGG(id ORDER BY id), '{}'::UUID[])
        INTO v_deleted_empty_statement_ids
        FROM deleted_statements;
    END IF;

    SELECT COALESCE(ARRAY_AGG(DISTINCT stmt_id ORDER BY stmt_id), '{}'::UUID[])
    INTO v_affected_statement_ids
    FROM UNNEST(v_old_statement_ids || v_new_statement_ids) AS stmt_id;

    RETURN QUERY SELECT
        v_purchase_id,
        v_old_installments_count,
        p_installments_count,
        v_old_first_due_date,
        v_new_first_due_date,
        v_removed_count,
        v_affected_statement_ids,
        v_deleted_empty_statement_ids;
END;
$function$;

COMMENT ON FUNCTION public.update_credit_card_purchase_auto(
    UUID, SMALLINT, UUID
) IS
'Atomically recalculates installments and statements for an existing credit card purchase when no affected old or destination statement has allocated payments.';

INSERT INTO schema_migrations (version, description)
VALUES ('028', 'Support atomic financial update of credit card purchases');

COMMIT;

BEGIN;

-- Evitar ejecutar dos veces la migración
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schema_migrations
        WHERE version = '026'
    ) THEN
        RAISE EXCEPTION 'La migración 026 ya fue aplicada';
    END IF;
END;
$$;

-- Permitir anular compras con tarjeta siempre que no mantengan cuotas activas
CREATE OR REPLACE FUNCTION validate_credit_card_installments_total()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_purchase_id UUID;
    v_expected_count SMALLINT;
    v_transaction_amount NUMERIC(20,6);
    v_transaction_status VARCHAR(20);
    v_installment_count BIGINT;
    v_installment_total NUMERIC(20,6);
BEGIN
    IF TG_TABLE_NAME = 'credit_card_purchases' THEN
        v_purchase_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        v_purchase_id := OLD.purchase_id;
    ELSE
        v_purchase_id := NEW.purchase_id;
    END IF;

    SELECT
        p.installments_count,
        t.amount,
        t.status
    INTO
        v_expected_count,
        v_transaction_amount,
        v_transaction_status
    FROM credit_card_purchases p
    JOIN transactions t ON t.id = p.transaction_id
    WHERE p.id = v_purchase_id;

    -- La compra pudo haber sido eliminada en cascada
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT
        COUNT(*),
        COALESCE(SUM(amount), 0)
    INTO
        v_installment_count,
        v_installment_total
    FROM credit_card_installments
    WHERE purchase_id = v_purchase_id;

    IF v_transaction_status = 'void' THEN
        IF v_installment_count <> 0 THEN
            RAISE EXCEPTION
                'Una compra con tarjeta anulada no puede mantener cuotas activas (%)',
                v_installment_count;
        END IF;

        RETURN NULL;
    END IF;

    IF v_installment_count <> v_expected_count THEN
        RAISE EXCEPTION
            'La compra requiere % cuotas, pero se encontraron %',
            v_expected_count,
            v_installment_count;
    END IF;

    IF v_installment_total <> v_transaction_amount THEN
        RAISE EXCEPTION
            'El total de cuotas (%) no coincide con la compra (%)',
            v_installment_total,
            v_transaction_amount;
    END IF;

    RETURN NULL;
END;
$$;

-- Registrar migración
INSERT INTO schema_migrations (version, description)
VALUES ('026', 'Allow voiding credit card purchases without installments');

COMMIT;

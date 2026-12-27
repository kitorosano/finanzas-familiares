BEGIN;

-- =========================================================
-- 1. PRE-FLIGHT CHECK
-- =========================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schema_migrations
        WHERE version = '022'
    ) THEN
        RAISE EXCEPTION 'Migration 022 has already been applied';
    END IF;
END;
$$;


-- =========================================================
-- 2. TRANSACTION IDEMPOTENCY KEYS
-- =========================================================

CREATE TABLE transaction_idempotency_keys (
    household_id UUID NOT NULL
        REFERENCES households(id)
        ON DELETE RESTRICT,

    idempotency_key VARCHAR(128) NOT NULL
        CHECK (char_length(btrim(idempotency_key)) > 0),

    request_hash CHAR(64) NOT NULL
        CHECK (char_length(request_hash) = 64),

    transaction_id UUID NOT NULL
        REFERENCES transactions(id)
        ON DELETE RESTRICT,

    credit_card_purchase_id UUID
        REFERENCES credit_card_purchases(id)
        ON DELETE RESTRICT,

    created_by UUID
        REFERENCES users(id)
        ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (household_id, idempotency_key)
);


-- =========================================================
-- 3. INDEXES
-- =========================================================

CREATE UNIQUE INDEX transaction_idempotency_keys_transaction_unique
    ON transaction_idempotency_keys (transaction_id);

CREATE INDEX transaction_idempotency_keys_created_at_idx
    ON transaction_idempotency_keys (created_at DESC);


-- =========================================================
-- 4. COMMENTS
-- =========================================================

COMMENT ON TABLE transaction_idempotency_keys IS
'Idempotency keys scoped by household for POST /transactions to prevent duplicate financial entries on client retries.';

COMMENT ON COLUMN transaction_idempotency_keys.request_hash IS
'SHA-256 hex digest of the canonicalized POST /transactions payload.';


-- =========================================================
-- 5. RECORD MIGRATION
-- =========================================================

INSERT INTO schema_migrations (version, description)
VALUES (
    '022',
    'Create transaction idempotency keys table for POST /transactions'
);

COMMIT;


BEGIN;

-- =========================================================
-- 1. PRE-FLIGHT CHECK
-- =========================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schema_migrations
        WHERE version = '021'
    ) THEN
        RAISE EXCEPTION 'Migration 021 has already been applied';
    END IF;
END;
$$;


-- =========================================================
-- 2. RECURRING TRANSACTION EXECUTION HISTORY
-- =========================================================

CREATE TABLE recurring_transaction_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    recurring_transaction_id UUID NOT NULL
        REFERENCES recurring_transactions(id)
        ON DELETE RESTRICT,

    -- Local calendar date scheduled by the recurrence.
    scheduled_date DATE NOT NULL,

    status VARCHAR(20) NOT NULL
        CHECK (status IN ('succeeded', 'failed')),

    transaction_id UUID
        REFERENCES transactions(id)
        ON DELETE RESTRICT,

    attempt_count INTEGER NOT NULL DEFAULT 1
        CHECK (attempt_count > 0),

    last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_retry_at TIMESTAMPTZ,

    executed_at TIMESTAMPTZ,

    error_code VARCHAR(100),
    error_message TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Exactly one execution record per scheduled occurrence.
    UNIQUE (recurring_transaction_id, scheduled_date),

    -- A successful execution must reference its generated transaction.
    -- A failed execution must remain retryable without a transaction.
    CONSTRAINT recurring_transaction_executions_lifecycle_check
        CHECK (
            (
                status = 'succeeded'
                AND transaction_id IS NOT NULL
                AND executed_at IS NOT NULL
                AND next_retry_at IS NULL
                AND error_code IS NULL
                AND error_message IS NULL
            )
            OR
            (
                status = 'failed'
                AND transaction_id IS NULL
                AND executed_at IS NULL
                AND next_retry_at IS NOT NULL
                AND error_code IS NOT NULL
                AND error_message IS NOT NULL
            )
        )
);


-- =========================================================
-- 3. EXECUTION INDEXES
-- =========================================================

-- A transaction can only belong to one recurring execution.
CREATE UNIQUE INDEX recurring_transaction_executions_transaction_unique
    ON recurring_transaction_executions (transaction_id)
    WHERE transaction_id IS NOT NULL;

-- Retrieve execution history for a recurrence.
CREATE INDEX recurring_transaction_executions_history_idx
    ON recurring_transaction_executions (
        recurring_transaction_id,
        scheduled_date DESC
    );

-- Find failed executions eligible for retry.
CREATE INDEX recurring_transaction_executions_retry_idx
    ON recurring_transaction_executions (next_retry_at)
    WHERE status = 'failed';


-- =========================================================
-- 4. UPDATED_AT TRIGGER
-- =========================================================

CREATE TRIGGER recurring_transaction_executions_updated_at
    BEFORE UPDATE ON recurring_transaction_executions
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();


-- =========================================================
-- 5. COMMENTS
-- =========================================================

COMMENT ON TABLE recurring_transaction_executions IS
'Execution history for scheduled recurring transactions, including failures and retry information.';

COMMENT ON COLUMN recurring_transaction_executions.scheduled_date IS
'Local calendar date of the scheduled occurrence, using the household timezone.';

COMMENT ON COLUMN recurring_transaction_executions.attempt_count IS
'Total number of processing attempts for this scheduled occurrence.';

COMMENT ON COLUMN recurring_transaction_executions.next_retry_at IS
'Next eligible retry timestamp for a failed execution.';


-- =========================================================
-- 6. RECORD MIGRATION
-- =========================================================

INSERT INTO schema_migrations (version, description)
VALUES (
    '021',
    'Create recurring transaction execution history and retry tracking'
);

COMMIT;

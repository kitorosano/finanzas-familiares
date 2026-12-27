-- Migration 023: Household alert settings

BEGIN;

-- =========================================================
-- 1. ADD ALERT CONFIGURATION COLUMNS TO HOUSEHOLDS
-- =========================================================

ALTER TABLE public.households
    ADD COLUMN IF NOT EXISTS card_due_alert_days SMALLINT NOT NULL DEFAULT 3
        CHECK (card_due_alert_days >= 0 AND card_due_alert_days <= 30);

ALTER TABLE public.households
    ADD COLUMN IF NOT EXISTS budget_alert_warning_pct SMALLINT NOT NULL DEFAULT 80
        CHECK (budget_alert_warning_pct >= 1 AND budget_alert_warning_pct <= 100);

ALTER TABLE public.households
    ADD COLUMN IF NOT EXISTS budget_alert_critical_pct SMALLINT NOT NULL DEFAULT 100
        CHECK (budget_alert_critical_pct >= 1 AND budget_alert_critical_pct <= 500);

ALTER TABLE public.households
    ADD COLUMN IF NOT EXISTS whatsapp_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'households_budget_alert_pct_order_check'
          AND conrelid = 'public.households'::regclass
    ) THEN
        ALTER TABLE public.households
            ADD CONSTRAINT households_budget_alert_pct_order_check
            CHECK (budget_alert_critical_pct >= budget_alert_warning_pct);
    END IF;
END;
$$;


-- =========================================================
-- 2. COMMENTS
-- =========================================================

COMMENT ON COLUMN public.households.card_due_alert_days IS
'Days before credit card statement due date to trigger proactive due-soon alerts (0..30).';

COMMENT ON COLUMN public.households.budget_alert_warning_pct IS
'Budget execution percentage threshold for warning alerts (1..100).';

COMMENT ON COLUMN public.households.budget_alert_critical_pct IS
'Budget execution percentage threshold for critical alerts (1..500, >= warning threshold).';

COMMENT ON COLUMN public.households.whatsapp_alerts_enabled IS
'Whether proactive WhatsApp alert notifications are enabled for this household.';


-- =========================================================
-- 3. RECORD MIGRATION
-- =========================================================

INSERT INTO schema_migrations (version, description)
VALUES (
    '023',
    'Add household alert settings for credit card due dates and budgets'
)
ON CONFLICT (version) DO NOTHING;

COMMIT;

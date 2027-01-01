-- =============================================================================
-- Esquema aislado para la integración WhatsApp Cloud API + n8n
-- Gestionado exclusivamente por n8n (no forma parte del dominio financiero).
-- Script idempotente: puede ejecutarse de forma segura más de una vez.
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS whatsapp_integration;

-- -----------------------------------------------------------------------------
-- 1. Deduplicación de webhooks de WhatsApp Cloud API (wamid)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whatsapp_integration.processed_messages (
    external_message_id TEXT PRIMARY KEY,
    sender_phone TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS whatsapp_processed_messages_sender_idx
    ON whatsapp_integration.processed_messages (sender_phone, processed_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Borradores conversacionales de transacciones
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whatsapp_integration.transaction_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_phone TEXT NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'collecting'
        CHECK (status IN ('collecting', 'awaiting_confirmation', 'confirmed', 'cancelled', 'expired')),

    transaction_type VARCHAR(20)
        CHECK (transaction_type IS NULL OR transaction_type IN ('expense', 'income', 'transfer')),

    account_id UUID,
    account_name TEXT,
    account_currency_code CHAR(3),
    account_type VARCHAR(30),

    transfer_account_id UUID,
    transfer_account_name TEXT,
    transfer_account_currency_code CHAR(3),

    category_id UUID,
    category_name TEXT,

    amount NUMERIC(18, 6) CHECK (amount IS NULL OR amount > 0),
    transfer_amount NUMERIC(18, 6) CHECK (transfer_amount IS NULL OR transfer_amount > 0),
    currency_hint CHAR(3),

    occurred_at TIMESTAMPTZ,
    description TEXT,
    notes TEXT,

    installments_count INTEGER CHECK (installments_count IS NULL OR (installments_count >= 1 AND installments_count <= 240)),
    exchange_rate_to_base NUMERIC(18, 10) CHECK (exchange_rate_to_base IS NULL OR exchange_rate_to_base > 0),
    transfer_exchange_rate_to_base NUMERIC(18, 10) CHECK (transfer_exchange_rate_to_base IS NULL OR transfer_exchange_rate_to_base > 0),

    pending_field VARCHAR(40),
    confirmed_transaction_id UUID,

    draft_mode VARCHAR(10) NOT NULL DEFAULT 'create'
        CONSTRAINT transaction_drafts_draft_mode_check CHECK (draft_mode IN ('create', 'edit')),
    target_transaction_id UUID,
    original_snapshot JSONB,

    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 minutes'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migraciones idempotentes para instalaciones existentes (VPS)
ALTER TABLE whatsapp_integration.transaction_drafts
    ADD COLUMN IF NOT EXISTS draft_mode VARCHAR(10) NOT NULL DEFAULT 'create';

ALTER TABLE whatsapp_integration.transaction_drafts
    ADD COLUMN IF NOT EXISTS target_transaction_id UUID;

ALTER TABLE whatsapp_integration.transaction_drafts
    ADD COLUMN IF NOT EXISTS original_snapshot JSONB;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'whatsapp_integration'
          AND t.relname = 'transaction_drafts'
          AND c.conname = 'transaction_drafts_draft_mode_check'
    ) THEN
        ALTER TABLE whatsapp_integration.transaction_drafts
            ADD CONSTRAINT transaction_drafts_draft_mode_check
            CHECK (draft_mode IN ('create', 'edit'));
    END IF;
END $$;

-- A lo sumo un borrador abierto por conversación (teléfono)
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_transaction_drafts_one_open_per_phone_idx
    ON whatsapp_integration.transaction_drafts (sender_phone)
    WHERE status IN ('collecting', 'awaiting_confirmation');

CREATE INDEX IF NOT EXISTS whatsapp_transaction_drafts_expires_idx
    ON whatsapp_integration.transaction_drafts (expires_at)
    WHERE status IN ('collecting', 'awaiting_confirmation');

-- Trigger de updated_at propio del esquema
CREATE OR REPLACE FUNCTION whatsapp_integration.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS transaction_drafts_updated_at ON whatsapp_integration.transaction_drafts;

CREATE TRIGGER transaction_drafts_updated_at
    BEFORE UPDATE ON whatsapp_integration.transaction_drafts
    FOR EACH ROW
    EXECUTE FUNCTION whatsapp_integration.set_updated_at();

COMMIT;

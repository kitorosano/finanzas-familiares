BEGIN;

-- Evitar ejecutar dos veces la migración
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schema_migrations
        WHERE version = '027'
    ) THEN
        RAISE EXCEPTION 'La migración 027 ya fue aplicada';
    END IF;
END;
$$;

-- Invitaciones para sumarse a un hogar existente (solo se persiste SHA-256 del token)
CREATE TABLE household_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    role VARCHAR(20) NOT NULL DEFAULT 'member'
        CHECK (role IN ('admin', 'member')),
    invited_email VARCHAR(255),
    max_uses SMALLINT NOT NULL DEFAULT 1
        CHECK (max_uses BETWEEN 1 AND 50),
    uses_count SMALLINT NOT NULL DEFAULT 0
        CHECK (uses_count >= 0 AND uses_count <= max_uses),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX household_invitations_household_created_idx
    ON household_invitations (household_id, created_at DESC);

CREATE INDEX household_invitations_active_idx
    ON household_invitations (household_id, expires_at)
    WHERE revoked_at IS NULL;

INSERT INTO schema_migrations (version, description)
VALUES ('027', 'Create household invitations table');

COMMIT;

-- Migration 024: Transaction tags (free-form labels per household)

BEGIN;

CREATE TABLE IF NOT EXISTS public.tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    name VARCHAR(40) NOT NULL CHECK (btrim(name) <> ''),
    color VARCHAR(20) NOT NULL DEFAULT 'blue'
        CHECK (color IN ('blue', 'emerald', 'rose', 'amber', 'violet', 'cyan', 'slate')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS tags_household_name_unique
    ON public.tags (household_id, lower(btrim(name)));

CREATE TABLE IF NOT EXISTS public.transaction_tags (
    transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
    PRIMARY KEY (transaction_id, tag_id)
);

CREATE INDEX IF NOT EXISTS transaction_tags_tag_idx
    ON public.transaction_tags (tag_id, transaction_id);

COMMENT ON TABLE public.tags IS
'Free-form household tags for cross-cutting transaction grouping (e.g. vacaciones, auto, salud).';

COMMENT ON TABLE public.transaction_tags IS
'Many-to-many join between transactions and household tags.';

INSERT INTO schema_migrations (version, description)
VALUES (
    '024',
    'Add household tags and transaction_tags tables'
)
ON CONFLICT (version) DO NOTHING;

COMMIT;

-- Migration 025: Convert global system categories into household-owned editable categories

BEGIN;

DO $$
DECLARE
    v_household_count INTEGER;
    v_household_id UUID;
BEGIN
    SELECT COUNT(*) INTO v_household_count FROM public.households;

    IF v_household_count = 1 THEN
        SELECT id INTO v_household_id FROM public.households LIMIT 1;

        UPDATE public.categories g
        SET
            household_id = v_household_id,
            is_system = FALSE
        WHERE g.household_id IS NULL
          AND g.is_system = TRUE
          AND NOT EXISTS (
              SELECT 1
              FROM public.categories existing
              WHERE existing.household_id = v_household_id
                AND existing.name = g.name
                AND existing.category_type = g.category_type
          );
    END IF;
END;
$$;

INSERT INTO schema_migrations (version, description)
VALUES (
    '025',
    'Convert global system categories into household-owned editable categories'
)
ON CONFLICT (version) DO NOTHING;

COMMIT;

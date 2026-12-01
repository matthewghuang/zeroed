-- Hibernate update adds columns but does not replace existing check constraints.
DO '
DECLARE
    legacy_check text;
BEGIN
    SELECT conname INTO legacy_check
    FROM pg_constraint
    WHERE conrelid = ''expenses''::regclass AND contype = ''c''
      AND strpos(pg_get_constraintdef(oid), ''(split_type)::text = ''''EQUAL''''::text'') > 0;

    IF legacy_check IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = ''expenses''::regclass AND conname = ''expenses_values_check''
        ) THEN
            ALTER TABLE expenses ADD CONSTRAINT expenses_values_check CHECK (
                amount_minor > 0 AND currency_exponent BETWEEN 0 AND 4
                AND split_type IN (''EQUAL'', ''PERCENTAGE'', ''RATIO'', ''EXACT'')
                AND converted_amount_minor >= 0 AND exchange_rate > 0
            );
        END IF;
        EXECUTE format(''ALTER TABLE expenses DROP CONSTRAINT %I'', legacy_check);
    END IF;
END
';

CREATE SCHEMA IF NOT EXISTS private;

CREATE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    -- Trim Unicode whitespace at the edges without changing internal spacing.
    whitespace CONSTANT text := E' \t\n\r\f\013\u0085\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF';
    resolved_name text;
BEGIN
    resolved_name := COALESCE(
        CASE WHEN jsonb_typeof(NEW.raw_user_meta_data -> 'full_name') = 'string'
            THEN NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name', whitespace), '')
        END,
        CASE WHEN jsonb_typeof(NEW.raw_user_meta_data -> 'name') = 'string'
            THEN NULLIF(btrim(NEW.raw_user_meta_data ->> 'name', whitespace), '')
        END,
        'User'
    );

    INSERT INTO public.profiles (id, full_name)
    VALUES (NEW.id, resolved_name)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.handle_new_user()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION private.handle_new_user();

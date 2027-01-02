-- MonerKhata | Backend 8.3
-- Limit API access to profiles, notes and user_settings.
-- Expect the Phase 3 default-deny state and trusted migration ownership.
-- Stop on policy drift because permissive policies can combine with OR.
DO $$
BEGIN
    IF EXISTS (
        SELECT FROM pg_class c
        WHERE c.oid IN ('public.profiles'::regclass, 'public.notes'::regclass,
                        'public.user_settings'::regclass)
          AND (NOT c.relrowsecurity OR EXISTS (
              SELECT FROM pg_policy WHERE polrelid = c.oid
          ))
    ) THEN
        RAISE EXCEPTION 'Expected enabled RLS and no existing application policies';
    END IF;
END;
$$;

-- PostgreSQL table revocation also clears corresponding column grants.
REVOKE ALL PRIVILEGES ON TABLE public.profiles, public.notes, public.user_settings
    FROM PUBLIC, anon, authenticated;

-- Signup creates profiles and settings through private.handle_new_user().
GRANT SELECT, UPDATE (full_name, avatar_path)
    ON public.profiles TO authenticated;

-- Leave UUIDs and timestamps to defaults. Trash is a subsequent edit.
GRANT SELECT, DELETE,
    INSERT (user_id, title, doc, is_pinned, is_favorite),
    UPDATE (title, doc, is_pinned, is_favorite, deleted_at)
    ON public.notes TO authenticated;

GRANT SELECT, UPDATE (theme, default_view, auto_save, sort_preferences)
    ON public.user_settings TO authenticated;

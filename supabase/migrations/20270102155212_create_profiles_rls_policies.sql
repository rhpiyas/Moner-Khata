-- MonerKhata | Backend 8.4
-- Owner access to public.profiles under the restricted Phase 8.3 grants.
-- Supabase Auth supplies the trusted request UUID.

CREATE POLICY profiles_select_own ON public.profiles
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = id);

CREATE POLICY profiles_update_own ON public.profiles
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);

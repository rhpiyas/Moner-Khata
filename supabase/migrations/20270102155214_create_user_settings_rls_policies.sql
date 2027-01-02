-- MonerKhata | Backend 8.6
-- Owner access to public.user_settings under the restricted Phase 8.3 grants.
-- Supabase Auth supplies the trusted request UUID.

CREATE POLICY user_settings_select_own ON public.user_settings
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_settings_update_own ON public.user_settings
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

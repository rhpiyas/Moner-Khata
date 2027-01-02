-- MonerKhata | Backend 8.5
-- Owner access to public.notes under the restricted Phase 8.3 grants.
-- Supabase Auth supplies the trusted request UUID.

CREATE POLICY notes_select_own ON public.notes
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY notes_insert_own ON public.notes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY notes_update_own ON public.notes
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Owners may immediately purge after moving to Trash. No retention period.
CREATE POLICY notes_delete_own_trash ON public.notes
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id AND deleted_at IS NOT NULL);

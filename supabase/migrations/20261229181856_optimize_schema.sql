-- MonerKhata
-- Migration: Optimize database schema
-- Phase: Backend 3.6
-- Purpose: Support common note queries and enforce JSONB structure.

-- Find all notes for an owner, including Trash, during account deletion.
CREATE INDEX idx_notes_user_id
    ON public.notes (user_id);

-- All Notes: pinned first, then most recent edits, with stable ties.
CREATE INDEX idx_notes_active_user_pinned_updated
    ON public.notes (user_id, is_pinned DESC, updated_at DESC, id ASC)
    WHERE deleted_at IS NULL;

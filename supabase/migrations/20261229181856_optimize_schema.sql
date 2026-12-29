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

-- Favorites: use the same pinned-first order within active favorites.
CREATE INDEX idx_notes_favorites_user_pinned_updated
    ON public.notes (user_id, is_pinned DESC, updated_at DESC, id ASC)
    WHERE is_favorite = TRUE AND deleted_at IS NULL;

-- Trash: show each owner's most recently deleted notes first.
CREATE INDEX idx_notes_trash_user_deleted
    ON public.notes (user_id, deleted_at DESC, id ASC)
    WHERE deleted_at IS NOT NULL;

-- Require a Tiptap root. IS TRUE prevents an unknown result from passing.
ALTER TABLE public.notes
    ADD CONSTRAINT notes_doc_structure_check
    CHECK ((
        jsonb_typeof(doc) = 'object'
        AND doc ? 'type'
        AND doc ->> 'type' = 'doc'
        AND doc ? 'content'
        AND jsonb_typeof(doc -> 'content') = 'array'
    ) IS TRUE);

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

-- Allow partial objects and future keys. Known keys require supported strings.
ALTER TABLE public.user_settings
    ADD CONSTRAINT user_settings_sort_object_check
    CHECK (jsonb_typeof(sort_preferences) = 'object'),

    ADD CONSTRAINT user_settings_notes_sort_check
    CHECK (
        NOT (sort_preferences ? 'notes') OR (
            jsonb_typeof(sort_preferences -> 'notes') = 'string'
            AND (sort_preferences ->> 'notes') IN (
                'updatedAt', 'createdAt', 'title', 'reverseTitle'
            )
        ) IS TRUE
    ),

    ADD CONSTRAINT user_settings_favorites_sort_check
    CHECK (
        NOT (sort_preferences ? 'favorites') OR (
            jsonb_typeof(sort_preferences -> 'favorites') = 'string'
            AND (sort_preferences ->> 'favorites') IN (
                'updatedAt', 'createdAt', 'title', 'reverseTitle'
            )
        ) IS TRUE
    ),

    ADD CONSTRAINT user_settings_trash_sort_check
    CHECK (
        NOT (sort_preferences ? 'trash') OR (
            jsonb_typeof(sort_preferences -> 'trash') = 'string'
            AND (sort_preferences ->> 'trash') IN (
                'deletedAt', 'oldest', 'updatedAt', 'createdAt', 'title', 'reverseTitle'
            )
        ) IS TRUE
    );

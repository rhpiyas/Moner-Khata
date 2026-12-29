-- MonerKhata
-- Migration: Create notes table
-- Phase: Backend 3.4
-- Purpose: Store personal rich-text notes.
-- Relationship: Each Auth user may own zero or more notes.

CREATE TABLE public.notes (
    -- Each note has its own UUID. Generate one if the app omits it.
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Deleting the Auth user removes their note rows.
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    -- Start the Tiptap document with one empty paragraph.
    doc JSONB NOT NULL DEFAULT
        '{"type":"doc","content":[{"type":"paragraph","content":[]}]}'::jsonb,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    -- NULL means active. Restoring a note clears the Trash timestamp.
    deleted_at TIMESTAMPTZ,
    -- These defaults apply on insert. A future trigger will track edits.
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Deny ordinary API users row access until policies are added in Phase 8.
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

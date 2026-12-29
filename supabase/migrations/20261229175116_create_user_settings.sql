-- MonerKhata
-- Migration: Create user settings table
-- Phase: Backend 3.5
-- Purpose: Store account-specific application preferences.
-- Relationship: Each Auth user may have at most one settings row.

CREATE TABLE public.user_settings (
    -- Reuse the Auth UUID and remove settings when the account is deleted.
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Keep the selected theme so each device can resolve 'system' locally.
    theme TEXT NOT NULL DEFAULT 'paper'
        CHECK (theme IN ('paper', 'dark', 'system')),
    -- All collections share the same two layout choices.
    default_view TEXT NOT NULL DEFAULT 'grid'
        CHECK (default_view IN ('grid', 'list')),
    -- FALSE selects the editor's manual save workflow.
    auto_save BOOLEAN NOT NULL DEFAULT TRUE,
    -- Missing collection keys fall back to the app's default sort orders.
    sort_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- This default applies on insert. A future trigger will track changes.
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Deny ordinary API users row access until policies are added in Phase 8.
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- MonerKhata
-- Migration: Create profiles table
-- Phase: Backend 3.3
-- Purpose: Store application-specific user profiles.
-- Relationship: Each Auth user may have at most one profile.

CREATE TABLE public.profiles (
    -- Reuse the Auth user ID and remove the profile when that user is deleted.
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    -- Optional Storage object path for users who choose a profile picture.
    avatar_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Deny ordinary API users row access until policies are added in Phase 8.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

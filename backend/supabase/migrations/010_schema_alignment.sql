-- ============================================================
-- Migration 010: Align the schema with what the application uses
-- The app reads/writes these columns and enum values, but no earlier
-- migration created them (they only ever existed in the hosted DB).
-- Safe to run more than once, and on databases that already have them.
-- ============================================================

ALTER TYPE attendance_method ADD VALUE IF NOT EXISTS 'manual';

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS check_in_time   timestamptz,
  ADD COLUMN IF NOT EXISTS periods_present text[] NOT NULL DEFAULT '{}';

-- General duties are date-based and have no event.
ALTER TABLE public.volunteer_assignments
  ADD COLUMN IF NOT EXISTS assignment_date date,
  ADD COLUMN IF NOT EXISTS purpose         text NOT NULL DEFAULT 'event',
  ADD COLUMN IF NOT EXISTS check_in_time   timestamptz;
ALTER TABLE public.volunteer_assignments ALTER COLUMN event_id DROP NOT NULL;

-- site_settings: migration 005 created a key/value table, but the app uses a
-- single row (id = true) with one column per field. Keep the old table as
-- site_settings_legacy rather than dropping it.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'site_settings' AND column_name = 'key'
  ) THEN
    ALTER TABLE public.site_settings RENAME TO site_settings_legacy;
    ALTER INDEX IF EXISTS public.site_settings_pkey RENAME TO site_settings_legacy_pkey;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.site_settings (
  id                 boolean PRIMARY KEY DEFAULT true CHECK (id),
  about_title        text NOT NULL,
  about_inauguration text NOT NULL,
  mission            jsonb NOT NULL,
  vision             text NOT NULL,
  objectives         jsonb NOT NULL,
  highlights         jsonb NOT NULL,
  team_members       jsonb NOT NULL,
  updated_at         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

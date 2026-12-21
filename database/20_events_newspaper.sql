-- =============================================================================
-- GenZone — The GenZone Times (Events Newspaper + Dedicated Event Page)
-- File: 20_events_newspaper.sql
-- Additive & idempotent: safe to re-run on BOTH TEST and LIVE Supabase projects.
-- Never drops, renames, or alters existing tables, columns, or rows.
-- Apply to TEST (foifnuwpshspbomopgfy) first and verify before LIVE.
-- =============================================================================

-- ─────────────────────────────────────────────
-- 1. ENSURE EXTENDED EVENT COLUMNS EXIST (from 08_event_fields.sql)
--    Included with IF NOT EXISTS so 20_events_newspaper.sql works standalone
--    even on databases where 08_event_fields.sql was not yet applied.
-- ─────────────────────────────────────────────

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS google_form_url        TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS register_button_label  TEXT        DEFAULT 'Register Now';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS closed_label           TEXT        DEFAULT 'Registration Closed';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS featured               BOOLEAN     DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS highlights             JSONB       DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS full_description       TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS schedule               JSONB       DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS event_end_time         TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS entry_fee              TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eligibility            TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS dress_code             TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS seats_note             TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS speakers               JSONB       DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS sponsor_logos          JSONB       DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS extra_gallery          JSONB       DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS faqs                   JSONB       DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS tags                   TEXT[]      DEFAULT '{}'::text[];
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS contact_name           TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS contact_whatsapp       TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS whatsapp_group_url     TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS brochure_url           TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS status_badge_override  TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS accent_color_hex       TEXT;

-- ─────────────────────────────────────────────
-- 2. NEW NEWSPAPER COLUMNS ON public.events
--    All nullable or safely defaulted so existing rows (e.g. undated events)
--    continue working untouched.
-- ─────────────────────────────────────────────

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS slug                   TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS headline               TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS kicker                 TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS deck                   TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS story                  TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS byline                 TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS dateline               TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS pull_quote             TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS newspaper_role         TEXT        NOT NULL DEFAULT 'auto';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS archived_at            TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS story_gallery          JSONB       NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cover_focal_point      TEXT        NOT NULL DEFAULT '50% 50%';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS show_in_archive        BOOLEAN     NOT NULL DEFAULT true;

-- Guard CHECK constraint idempotently so re-runs never error
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'events_newspaper_role_check'
      AND conrelid = 'public.events'::regclass
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_newspaper_role_check
      CHECK (newspaper_role IN ('auto', 'current', 'archive'));
  END IF;
END $$;

-- Partial unique index for non-empty slugs (leaves existing NULL slugs untouched)
CREATE UNIQUE INDEX IF NOT EXISTS events_slug_unique_idx
  ON public.events (lower(slug))
  WHERE slug IS NOT NULL AND btrim(slug) <> '';

-- Helpful index for archive ordering
CREATE INDEX IF NOT EXISTS events_newspaper_role_date_idx
  ON public.events (is_published, newspaper_role, event_date DESC NULLS LAST);

-- ─────────────────────────────────────────────
-- 3. ENSURE site_config EXISTS + RLS (draft/published JSONB config)
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.site_config (
  key        TEXT        NOT NULL,
  status     TEXT        NOT NULL DEFAULT 'published'
                         CHECK (status IN ('draft', 'published')),
  value      JSONB       NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (key, status)
);

ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.site_config TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_config TO authenticated;

DROP POLICY IF EXISTS "site_config: anon select published" ON public.site_config;
CREATE POLICY "site_config: anon select published"
  ON public.site_config FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "site_config: admin select" ON public.site_config;
CREATE POLICY "site_config: admin select"
  ON public.site_config FOR SELECT
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "site_config: admin insert" ON public.site_config;
CREATE POLICY "site_config: admin insert"
  ON public.site_config FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "site_config: admin update" ON public.site_config;
CREATE POLICY "site_config: admin update"
  ON public.site_config FOR UPDATE
  TO authenticated
  USING  (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "site_config: admin delete" ON public.site_config;
CREATE POLICY "site_config: admin delete"
  ON public.site_config FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- 4. SEED 'events.newspaper' CONFIG (ON CONFLICT DO NOTHING)
--    Preserves any edits made in Admin -> GenZone Times.
-- ─────────────────────────────────────────────

INSERT INTO public.site_config (key, status, value, updated_at)
VALUES (
  'events.newspaper',
  'published',
  '{
    "mastheadTitle": "THE GENZONE TIMES",
    "topLeftBrand": "GENZONE",
    "topLeftCampus": "VIT BHOPAL",
    "issueLabel": "VOL. 1 · ISSUE 1",
    "dateLine": "NOV 2025",
    "autoDate": true,
    "subRibbon": "EVENTS · CULTURE · COMMUNITY",
    "mainHeadline": "GENZONE EVENT WAS A SUCCESS",
    "pastPageLabel": "PAST EVENTS",
    "currentPageLabel": "CURRENT EVENT",
    "emptyCurrentHeading": "NEXT EDITION COMING SOON",
    "emptyCurrentBody": "Our newsroom is putting the finishing touches on the upcoming campus event. Watch this column for dates, venue, and registration.",
    "archiveLimitMobile": 3,
    "registerLabel": "REGISTER NOW",
    "closedLabel": "REGISTRATION CLOSED",
    "autoArchive": true,
    "graceDays": 0,
    "pastPaperTint": "#e9e9e6",
    "currentPaperTint": "#f2ebdc",
    "grainOpacity": 0.22,
    "foldOpacity": 0.28,
    "archiveContrast": 1.3,
    "archiveBrightness": 0.95,
    "mastheadFont": "ultra",
    "headlineFont": "oswald",
    "bodyFont": "old-standard"
  }'::jsonb,
  now()
)
ON CONFLICT (key, status) DO NOTHING;

INSERT INTO public.site_config (key, status, value, updated_at)
VALUES (
  'events.newspaper',
  'draft',
  '{
    "mastheadTitle": "THE GENZONE TIMES",
    "topLeftBrand": "GENZONE",
    "topLeftCampus": "VIT BHOPAL",
    "issueLabel": "VOL. 1 · ISSUE 1",
    "dateLine": "NOV 2025",
    "autoDate": true,
    "subRibbon": "EVENTS · CULTURE · COMMUNITY",
    "mainHeadline": "GENZONE EVENT WAS A SUCCESS",
    "pastPageLabel": "PAST EVENTS",
    "currentPageLabel": "CURRENT EVENT",
    "emptyCurrentHeading": "NEXT EDITION COMING SOON",
    "emptyCurrentBody": "Our newsroom is putting the finishing touches on the upcoming campus event. Watch this column for dates, venue, and registration.",
    "archiveLimitMobile": 3,
    "registerLabel": "REGISTER NOW",
    "closedLabel": "REGISTRATION CLOSED",
    "autoArchive": true,
    "graceDays": 0,
    "pastPaperTint": "#e9e9e6",
    "currentPaperTint": "#f2ebdc",
    "grainOpacity": 0.22,
    "foldOpacity": 0.28,
    "archiveContrast": 1.3,
    "archiveBrightness": 0.95,
    "mastheadFont": "ultra",
    "headlineFont": "oswald",
    "bodyFont": "old-standard"
  }'::jsonb,
  now()
)
ON CONFLICT (key, status) DO NOTHING;

-- ─────────────────────────────────────────────
-- 5. ENSURE 'events' PUBLIC STORAGE BUCKET EXISTS (DO NOTHING IF PRESENT)
--    Used for event posters and newspaper archive story gallery photos.
-- ─────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'events',
  'events',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "events: public read"   ON storage.objects;
DROP POLICY IF EXISTS "events: admin insert"  ON storage.objects;
DROP POLICY IF EXISTS "events: admin update"  ON storage.objects;
DROP POLICY IF EXISTS "events: admin delete"  ON storage.objects;

CREATE POLICY "events: public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'events');

CREATE POLICY "events: admin insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'events'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "events: admin update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'events'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "events: admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'events'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

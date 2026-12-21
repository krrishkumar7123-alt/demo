-- =============================================================================
-- GenZone — Scene 2 (Phone Chat, Info Cards, & RGB TV Panel Messages)
-- File: 19_scene2.sql
-- Additive & safe to re-run: IF NOT EXISTS, DROP POLICY IF EXISTS, ON CONFLICT DO NOTHING.
-- Target: TEST Supabase project (foifnuwpshspbomopgfy) first.
-- Does NOT drop or overwrite any existing tables, columns, or edited rows.
-- =============================================================================

-- ─────────────────────────────────────────────
-- 1. PHONE CHAT TURNS TABLE
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.scene2_chat_turns (
  id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order   INTEGER       NOT NULL DEFAULT 0,
  kind         TEXT          NOT NULL CHECK (kind IN ('out', 'in', 'separator', 'cards')),
  text         TEXT,
  seen_label   BOOLEAN       NOT NULL DEFAULT false,
  threshold    NUMERIC(4, 3) NOT NULL DEFAULT 0.100,
  pre_delay_ms INTEGER       NOT NULL DEFAULT 600,
  typing_ms    INTEGER       NOT NULL DEFAULT 1000,
  is_visible   BOOLEAN       NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS scene2_chat_turns_sort_idx
  ON public.scene2_chat_turns (sort_order ASC, created_at ASC);

ALTER TABLE public.scene2_chat_turns ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.scene2_chat_turns TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.scene2_chat_turns TO authenticated;

DROP POLICY IF EXISTS "scene2_chat_turns: anon select visible" ON public.scene2_chat_turns;
CREATE POLICY "scene2_chat_turns: anon select visible"
  ON public.scene2_chat_turns FOR SELECT
  TO anon
  USING (is_visible = true);

DROP POLICY IF EXISTS "scene2_chat_turns: authenticated select" ON public.scene2_chat_turns;
CREATE POLICY "scene2_chat_turns: authenticated select"
  ON public.scene2_chat_turns FOR SELECT
  TO authenticated
  USING (
    is_visible = true
    OR auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

DROP POLICY IF EXISTS "scene2_chat_turns: admin insert" ON public.scene2_chat_turns;
CREATE POLICY "scene2_chat_turns: admin insert"
  ON public.scene2_chat_turns FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "scene2_chat_turns: admin update" ON public.scene2_chat_turns;
CREATE POLICY "scene2_chat_turns: admin update"
  ON public.scene2_chat_turns FOR UPDATE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "scene2_chat_turns: admin delete" ON public.scene2_chat_turns;
CREATE POLICY "scene2_chat_turns: admin delete"
  ON public.scene2_chat_turns FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- 2. PHONE EXPANDABLE INFO CARDS TABLE
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.scene2_info_cards (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  card_number TEXT        NOT NULL DEFAULT '01',
  title       TEXT        NOT NULL,
  teaser      TEXT        NOT NULL,
  body        TEXT        NOT NULL,
  is_visible  BOOLEAN     NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS scene2_info_cards_sort_idx
  ON public.scene2_info_cards (sort_order ASC, created_at ASC);

ALTER TABLE public.scene2_info_cards ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.scene2_info_cards TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.scene2_info_cards TO authenticated;

DROP POLICY IF EXISTS "scene2_info_cards: anon select visible" ON public.scene2_info_cards;
CREATE POLICY "scene2_info_cards: anon select visible"
  ON public.scene2_info_cards FOR SELECT
  TO anon
  USING (is_visible = true);

DROP POLICY IF EXISTS "scene2_info_cards: authenticated select" ON public.scene2_info_cards;
CREATE POLICY "scene2_info_cards: authenticated select"
  ON public.scene2_info_cards FOR SELECT
  TO authenticated
  USING (
    is_visible = true
    OR auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

DROP POLICY IF EXISTS "scene2_info_cards: admin insert" ON public.scene2_info_cards;
CREATE POLICY "scene2_info_cards: admin insert"
  ON public.scene2_info_cards FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "scene2_info_cards: admin update" ON public.scene2_info_cards;
CREATE POLICY "scene2_info_cards: admin update"
  ON public.scene2_info_cards FOR UPDATE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "scene2_info_cards: admin delete" ON public.scene2_info_cards;
CREATE POLICY "scene2_info_cards: admin delete"
  ON public.scene2_info_cards FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- 3. TV PANEL MESSAGES (REUSES public.about_messages + 'messages' BUCKET)
--    Guarded with IF NOT EXISTS so running 19_scene2.sql alone works cleanly
--    even if 17_about_messages.sql has not been applied yet on TEST.
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.about_messages (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  heading     TEXT        NOT NULL,
  message     TEXT        NOT NULL,
  person_name TEXT        NOT NULL,
  person_role TEXT,
  photo_url   TEXT,
  photo_path  TEXT,
  accent      TEXT        NOT NULL DEFAULT 'pink'
                          CHECK (accent IN ('pink', 'cyan', 'yellow')),
  is_visible  BOOLEAN     NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.about_messages
  ADD COLUMN IF NOT EXISTS photo_path TEXT;

CREATE INDEX IF NOT EXISTS about_messages_sort_idx
  ON public.about_messages (sort_order ASC, created_at ASC);

ALTER TABLE public.about_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.about_messages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_messages TO authenticated;

DROP POLICY IF EXISTS "about_messages: anon select visible" ON public.about_messages;
CREATE POLICY "about_messages: anon select visible"
  ON public.about_messages FOR SELECT
  TO anon
  USING (is_visible = true);

DROP POLICY IF EXISTS "about_messages: authenticated select" ON public.about_messages;
CREATE POLICY "about_messages: authenticated select"
  ON public.about_messages FOR SELECT
  TO authenticated
  USING (
    is_visible = true
    OR auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

DROP POLICY IF EXISTS "about_messages: admin insert" ON public.about_messages;
CREATE POLICY "about_messages: admin insert"
  ON public.about_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "about_messages: admin update" ON public.about_messages;
CREATE POLICY "about_messages: admin update"
  ON public.about_messages FOR UPDATE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "about_messages: admin delete" ON public.about_messages;
CREATE POLICY "about_messages: admin delete"
  ON public.about_messages FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'messages',
  'messages',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
  SET public             = EXCLUDED.public,
      file_size_limit    = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "messages: public read"  ON storage.objects;
DROP POLICY IF EXISTS "messages: admin insert" ON storage.objects;
DROP POLICY IF EXISTS "messages: admin update" ON storage.objects;
DROP POLICY IF EXISTS "messages: admin delete" ON storage.objects;

CREATE POLICY "messages: public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'messages');

CREATE POLICY "messages: admin insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'messages'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "messages: admin update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'messages'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "messages: admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'messages'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

-- ─────────────────────────────────────────────
-- 4. SETTINGS KEYS (ON CONFLICT DO NOTHING)
-- ─────────────────────────────────────────────

INSERT INTO public.settings (key, value) VALUES
  ('scene2_profile_name',      'GenZone'),
  ('scene2_profile_status',    'Active now'),
  ('scene2_timestamp_label',   'TODAY'),
  ('scene2_input_placeholder', 'Message…'),
  ('scene2_tv_heading',        'Broadcasting panel messages'),
  ('scene2_tv_autoplay',       'true')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- 5. IDEMPOTENT SEEDS (ONLY WHEN EACH TABLE IS EMPTY)
-- ─────────────────────────────────────────────

INSERT INTO public.scene2_chat_turns (
  sort_order, kind, text, seen_label, threshold, pre_delay_ms, typing_ms, is_visible
)
SELECT v.sort_order, v.kind, v.text, v.seen_label, v.threshold, v.pre_delay_ms, v.typing_ms, v.is_visible
FROM (
  VALUES
    (0, 'out',       'Have you heard about GenZone?',                         true,  0.100, 550, 0,    true),
    (1, 'in',        'Nooo, what is it?',                                     false, 0.190, 0,   950,  true),
    (2, 'out',       'Let me give you the tea on GenZone' || E'\u00A0' || '☕', false, 0.280, 650, 0,    true),
    (3, 'in',        '☕ Okayyy, spill it!',                                   false, 0.370, 0,   1050, true),
    (4, 'separator', 'THE TEA IS SERVED ☕',                                  false, 0.460, 320, 0,    true),
    (5, 'cards',     NULL::text,                                              false, 0.540, 300, 0,    true),
    (6, 'in',        'Okayyy, but who''s actually behind all this? 👀',        false, 0.650, 0,   1200, true),
    (7, 'out',       'Meet the people making GenZone happen.',                false, 0.730, 650, 0,    true)
) AS v(sort_order, kind, text, seen_label, threshold, pre_delay_ms, typing_ms, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM public.scene2_chat_turns);

INSERT INTO public.scene2_info_cards (
  sort_order, card_number, title, teaser, body, is_visible
)
SELECT v.sort_order, v.card_number, v.title, v.teaser, v.body, v.is_visible
FROM (
  VALUES
    (0, '01', 'About GenZone',          'Get to know the people and the vibe.',
     'GenZone is the college''s creative and technical club — a crew of designers, coders, filmmakers, artists and curious minds who''d rather build than sit still.', true),
    (1, '02', 'Our Mission',            'What we''re here to do.',
     'Build things worth showing up for. We give students a space where bold experiments, hands-on projects, and creative teamwork turn ideas into real experiences beyond the classroom.', true),
    (2, '03', 'Our Vision',             'Where we''re headed.',
     'Where creativity gets louder, ideas get bolder, and possibilities have no limits — a campus stage where every maker can code, design, film, or organize together.', true),
    (3, '04', 'The GenZone Experience', 'What makes us different.',
     'Not another club. Hands-on workshops, hackathons, showcases and campus experiences built because students step up with wild ideas and back each other to ship them.', true)
) AS v(sort_order, card_number, title, teaser, body, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM public.scene2_info_cards);

INSERT INTO public.about_messages (
  sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible
)
SELECT v.sort_order, v.heading, v.message, v.person_name, v.person_role, v.photo_url, v.accent, v.is_visible
FROM (
  VALUES
    (0, 'From the Faculty',
     'GenZone turns curiosity into craft — giving students a space where bold experiments, late-night builds, and creative teamwork thrive beyond the classroom.',
     'Faculty Advisor', 'Faculty Coordinator', NULL::text, 'cyan', true),
    (1, 'From the President',
     'We started with one simple promise: build things worth showing up for. Whether you code, design, film, or organize, there is a stage waiting for you here.',
     'Club President', 'President, GenZone', NULL::text, 'pink', true),
    (2, 'From the Vice President',
     'Every workshop, hackathon, and showcase happens because students step up with wild ideas and back each other to ship them on campus.',
     'Vice President', 'Vice President, GenZone', NULL::text, 'yellow', true)
) AS v(sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM public.about_messages);

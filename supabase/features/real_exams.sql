-- =============================================================================
-- FEATURE: Real Exams & Submissions System
-- =============================================================================
-- Allows ADMIN and WEBSITE_MANAGER to create secure timed exam links from
-- DMO practice sets (including hidden sets) or mixed question pools, with
-- scheduled start times, anti-cheat telemetry, and date-grouped submissions.
--
-- Safe to re-run (idempotent).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.exams (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              TEXT UNIQUE NOT NULL,
    title             TEXT NOT NULL,
    description       TEXT,
    time_limit        INTEGER NOT NULL DEFAULT 60,
    mode              TEXT NOT NULL DEFAULT 'single_set' CHECK (mode IN ('single_set', 'mixed')),
    source_set_ids    UUID[] NOT NULL DEFAULT '{}',
    question_count    INTEGER,
    shuffle_questions BOOLEAN DEFAULT TRUE,
    allow_calculator  BOOLEAN DEFAULT TRUE,
    strict_anti_cheat BOOLEAN DEFAULT TRUE,
    is_active         BOOLEAN DEFAULT TRUE,
    starts_at         TIMESTAMPTZ NULL,
    created_by        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ DEFAULT NOW(),
    updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure starts_at exists on databases created before scheduled-start support
ALTER TABLE public.exams
    ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS public.exam_submissions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id            UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    student_name       TEXT NOT NULL,
    grade              TEXT NOT NULL,
    section            TEXT,
    question_ids       UUID[] NOT NULL DEFAULT '{}',
    answers            JSONB NOT NULL DEFAULT '{}',
    score              INTEGER NOT NULL DEFAULT 0,
    total_marks        INTEGER NOT NULL DEFAULT 0,
    correct_count      INTEGER NOT NULL DEFAULT 0,
    wrong_count        INTEGER NOT NULL DEFAULT 0,
    unanswered_count   INTEGER NOT NULL DEFAULT 0,
    time_taken_seconds INTEGER NOT NULL DEFAULT 0,
    is_security_breach BOOLEAN DEFAULT FALSE,
    breach_reason      TEXT,
    security_events    JSONB DEFAULT '[]',
    is_auto_submitted  BOOLEAN DEFAULT FALSE,
    started_at         TIMESTAMPTZ DEFAULT NOW(),
    submitted_at       TIMESTAMPTZ DEFAULT NOW()
);


-- -----------------------------------------------------------------------------
-- 2. INDEXES
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_exams_slug
    ON public.exams (slug);

CREATE INDEX IF NOT EXISTS idx_exams_starts_at
    ON public.exams (starts_at)
    WHERE starts_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_exam_submissions_exam_id
    ON public.exam_submissions (exam_id);

CREATE INDEX IF NOT EXISTS idx_exam_submissions_submitted_at
    ON public.exam_submissions (submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_exam_submissions_identity_cooldown
    ON public.exam_submissions (exam_id, LOWER(student_name), grade, submitted_at DESC);


-- -----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin/WebsiteManager manage exams" ON public.exams;
CREATE POLICY "Admin/WebsiteManager manage exams"
    ON public.exams FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
              AND role IN ('ADMIN', 'SUPER_ADMIN', 'SYSTEM_ADMIN', 'WEBSITE_MANAGER')
        )
    );

DROP POLICY IF EXISTS "Admin/WebsiteManager read exam submissions" ON public.exam_submissions;
CREATE POLICY "Admin/WebsiteManager read exam submissions"
    ON public.exam_submissions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
              AND role IN ('ADMIN', 'SUPER_ADMIN', 'SYSTEM_ADMIN', 'WEBSITE_MANAGER')
        )
    );

DROP POLICY IF EXISTS "Admin/WebsiteManager delete exam submissions" ON public.exam_submissions;
CREATE POLICY "Admin/WebsiteManager delete exam submissions"
    ON public.exam_submissions FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
              AND role IN ('ADMIN', 'SUPER_ADMIN', 'SYSTEM_ADMIN', 'WEBSITE_MANAGER')
        )
    );


-- -----------------------------------------------------------------------------
-- 4. RELOAD POSTGREST SCHEMA CACHE
-- -----------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';

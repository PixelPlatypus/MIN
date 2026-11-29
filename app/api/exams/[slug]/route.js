import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function shuffleArray(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function getCooldownCookieName(slug) {
  return `min_exam_hold_${String(slug).replace(/[^a-zA-Z0-9_-]/g, '_')}`
}

export async function GET(request, { params }) {
  const { slug } = await params
  const supabaseAdmin = await createAdminClient()

  const { data: exam, error: examError } = await supabaseAdmin
    .from('exams')
    .select('id, slug, title, description, time_limit, mode, source_set_ids, question_count, shuffle_questions, allow_calculator, strict_anti_cheat, is_active, starts_at')
    .eq('slug', slug)
    .maybeSingle()

  if (examError || !exam) {
    return NextResponse.json({ error: 'Exam not found' }, { status: 404 })
  }

  if (!exam.is_active) {
    return NextResponse.json({ error: 'This exam is currently closed or inactive.' }, { status: 403 })
  }

  // Enforce post-submission hold (30s in dev, 20m in production) so students cannot immediately retake with a different name
  const holdCookie = request.cookies.get(getCooldownCookieName(slug))?.value
  const cooldownUntil = holdCookie ? Number(holdCookie) : 0
  if (cooldownUntil > Date.now()) {
    return NextResponse.json(
      {
        error: 'You recently submitted this exam. Please wait before starting another attempt.',
        code: 'COOLDOWN_ACTIVE',
        cooldown_until: cooldownUntil,
        exam_title: exam.title,
      },
      { status: 429 }
    )
  }

  if (!exam.source_set_ids || exam.source_set_ids.length === 0) {
    return NextResponse.json({ error: 'This exam has no question sets configured.' }, { status: 404 })
  }

  // Fetch questions from selected sets (works for both published and hidden sets)
  // Explicitly omit correct_option and youtube_url so students cannot inspect answers via DevTools
  const { data: questions, error: qError } = await supabaseAdmin
    .from('practice_questions')
    .select('id, set_id, question_text, option_a, option_b, option_c, option_d, image_url, marks, sort_order')
    .in('set_id', exam.source_set_ids)
    .order('sort_order', { ascending: true })

  if (qError) {
    return NextResponse.json({ error: qError.message }, { status: 500 })
  }

  let pool = questions || []
  if (exam.mode === 'mixed') {
    pool = shuffleArray(pool)
    if (exam.question_count && exam.question_count > 0) {
      pool = pool.slice(0, exam.question_count)
    }
    if (exam.shuffle_questions !== false) {
      pool = shuffleArray(pool)
    }
  } else if (exam.shuffle_questions !== false) {
    pool = shuffleArray(pool)
  }

  if (pool.length === 0) {
    return NextResponse.json({ error: 'No questions available in the configured sets.' }, { status: 404 })
  }

  const safeExam = {
    id: exam.id,
    slug: exam.slug,
    title: exam.title,
    description: exam.description,
    time_limit: exam.time_limit,
    mode: exam.mode,
    allow_calculator: exam.allow_calculator,
    strict_anti_cheat: exam.strict_anti_cheat,
    total_questions: pool.length,
    starts_at: exam.starts_at || null,
  }

  const startsAtMs = exam.starts_at ? new Date(exam.starts_at).getTime() : 0
  if (startsAtMs > Date.now()) {
    return NextResponse.json(
      {
        exam: safeExam,
        questions: [],
        locked_until: exam.starts_at,
        server_now: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  }

  return NextResponse.json(
    { exam: safeExam, questions: pool, locked_until: null },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  )
}

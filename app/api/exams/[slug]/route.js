import { NextResponse } from 'next/server'
import { getCachedExamBySlug, getCachedQuestionPool } from '@/lib/examCache'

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

  let exam
  try {
    exam = await getCachedExamBySlug(slug)
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }

  if (!exam) {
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

  const startsAtMs = exam.starts_at ? new Date(exam.starts_at).getTime() : 0
  if (startsAtMs > Date.now()) {
    const lockedExam = {
      id: exam.id,
      slug: exam.slug,
      title: exam.title,
      description: exam.description,
      time_limit: exam.time_limit,
      mode: exam.mode,
      allow_calculator: exam.allow_calculator,
      strict_anti_cheat: exam.strict_anti_cheat,
      total_questions: exam.question_count || 0,
      starts_at: exam.starts_at || null,
    }
    return NextResponse.json(
      {
        exam: lockedExam,
        questions: [],
        locked_until: exam.starts_at,
        server_now: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  }

  // Fetch cached questions from selected sets and strip correct_option before sending to client
  let questions
  try {
    questions = await getCachedQuestionPool(exam.source_set_ids)
  } catch (qError) {
    return NextResponse.json({ error: qError.message }, { status: 500 })
  }

  // Explicitly omit correct_option so students cannot inspect answers via DevTools
  let pool = (questions || []).map(({ correct_option, ...safeQ }) => safeQ)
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

  return NextResponse.json(
    { exam: safeExam, questions: pool, locked_until: null },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  )
}

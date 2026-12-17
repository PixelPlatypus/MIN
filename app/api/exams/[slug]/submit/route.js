import { NextResponse, after } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getCachedExamBySlug, getCachedQuestionPool } from '@/lib/examCache'
import { submitWithBatching, drainSubmissionShards } from '@/lib/examQueue'
import { rateLimit } from '@/lib/rateLimit'
import { redis } from '@/lib/redis'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const IS_PROD = process.env.NODE_ENV === 'production'
const COOLDOWN_SECONDS = IS_PROD ? 20 * 60 : 30
const COOLDOWN_MS = COOLDOWN_SECONDS * 1000

function getCooldownCookieName(slug) {
  return `min_exam_hold_${String(slug).replace(/[^a-zA-Z0-9_-]/g, '_')}`
}

export async function POST(request, { params }) {
  const { slug } = await params

  // High burst limit (500/min per IP+exam) with fail-open so large school halls sharing one NAT IP
  // or transient Redis latency never block legitimate student submissions.
  const limited = await rateLimit(request, {
    requests: 500,
    window: '1m',
    identifier: `exam:${slug}`,
    failOpen: true,
  })
  if (limited) {
    return NextResponse.json(
      { error: 'Submission server is busy. Retrying automatically...' },
      { status: 429, headers: { 'Retry-After': '2' } }
    )
  }

  const holdCookie = request.cookies.get(getCooldownCookieName(slug))?.value
  const existingCooldown = holdCookie ? Number(holdCookie) : 0
  if (existingCooldown > Date.now()) {
    return NextResponse.json(
      {
        error: 'You recently submitted this exam. Please wait before submitting again.',
        code: 'COOLDOWN_ACTIVE',
        cooldown_until: existingCooldown,
      },
      { status: 429 }
    )
  }

  const body = await request.json()

  const studentName = (body.student_name || '').trim().replace(/\s+/g, ' ')
  const grade = (body.grade || '').trim()
  const section = (body.section || '').trim() || null

  const nameParts = studentName.split(' ').filter(Boolean)
  const nameLetters = studentName.replace(/[^a-zA-Z\u00C0-\u024F]/g, '')
  if (nameParts.length < 2 || nameLetters.length < 3) {
    return NextResponse.json(
      { error: 'Please enter a valid full name (minimum 3 letters and a space).' },
      { status: 400 }
    )
  }

  if (!grade) {
    return NextResponse.json({ error: 'Grade is required.' }, { status: 400 })
  }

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
    return NextResponse.json({ error: 'This exam is no longer accepting submissions.' }, { status: 403 })
  }
  if (exam.starts_at && new Date(exam.starts_at).getTime() > Date.now()) {
    return NextResponse.json({ error: 'This exam has not started yet.' }, { status: 403 })
  }

  // Cross-browser cooldown check by normalized student identity (blocks Incognito / other browsers)
  const identityKey = `${studentName.toLowerCase()}::${grade.toLowerCase()}`
  const cooldownRedisKey = `exam_cd:${exam.id}:${identityKey}`
  const startRedisKey = `exam_start:${exam.id}:${identityKey}`
  try {
    const cachedCooldown = await redis.get(cooldownRedisKey)
    const identityCooldownUntil = cachedCooldown ? Number(cachedCooldown) : 0
    if (identityCooldownUntil > Date.now()) {
      return NextResponse.json(
        {
          error: 'You recently submitted this exam. Please wait before submitting again.',
          code: 'COOLDOWN_ACTIVE',
          cooldown_until: identityCooldownUntil,
        },
        { status: 429 }
      )
    }
  } catch {
    // Non-fatal
  }

  const questionIds = Array.isArray(body.question_ids) ? body.question_ids.filter(Boolean) : []
  const answers = body.answers && typeof body.answers === 'object' ? body.answers : {}

  // Read authoritative question bank from server cache (0 Supabase SELECTs in the hot path)
  let dbQuestions
  try {
    dbQuestions = await getCachedQuestionPool(exam.source_set_ids)
  } catch (qError) {
    return NextResponse.json({ error: qError.message }, { status: 500 })
  }

  const questionMap = new Map((dbQuestions || []).map(q => [q.id, q]))
  const validQuestionIds = questionIds.filter(id => questionMap.has(id))

  let score = 0
  let totalMarks = 0
  let correctCount = 0
  let wrongCount = 0
  let unansweredCount = 0

  for (const qId of validQuestionIds) {
    const q = questionMap.get(qId)
    const marks = q.marks || 1
    totalMarks += marks
    const userAns = answers[qId] ? String(answers[qId]).trim().toUpperCase() : ''
    const correctOpt = q.correct_option ? String(q.correct_option).trim().toUpperCase() : ''

    if (!userAns) {
      unansweredCount += 1
    } else if (userAns === correctOpt) {
      score += marks
      correctCount += 1
    } else {
      wrongCount += 1
    }
  }

  const timeTakenSeconds = Math.max(0, parseInt(body.time_taken_seconds, 10) || 0)
  const isSecurityBreach = Boolean(body.is_security_breach)
  const securityEvents = Array.isArray(body.security_events)
    ? body.security_events.slice(0, 100).map(ev => ({
        type: String(ev?.type || 'EVENT').slice(0, 64),
        detail: String(ev?.detail || '').slice(0, 240),
        at: ev?.at ? String(ev.at).slice(0, 40) : new Date().toISOString(),
      }))
    : []
  const rawBreachReason = body.breach_reason ? String(body.breach_reason).trim().slice(0, 250) : null
  const fallbackBreach = securityEvents.find(e => e.type === 'SECURITY_BREACH')?.detail || null
  const breachReason = isSecurityBreach
    ? (rawBreachReason || fallbackBreach || '[SECURITY_BREACH] Exam terminated due to security violation')
    : rawBreachReason
  const isAutoSubmitted = Boolean(body.is_auto_submitted)

  const submissionId = UUID_RE.test(body.client_submission_id || '')
    ? body.client_submission_id
    : randomUUID()
  const submittedAt = new Date().toISOString()

  const row = {
    id: submissionId,
    exam_id: exam.id,
    student_name: studentName,
    grade,
    section,
    question_ids: validQuestionIds,
    answers,
    score,
    total_marks: totalMarks,
    correct_count: correctCount,
    wrong_count: wrongCount,
    unanswered_count: unansweredCount,
    time_taken_seconds: timeTakenSeconds,
    is_security_breach: isSecurityBreach,
    breach_reason: breachReason,
    security_events: securityEvents,
    is_auto_submitted: isAutoSubmitted,
    started_at: body.started_at || submittedAt,
    submitted_at: submittedAt,
  }

  let submission
  try {
    submission = await submitWithBatching(row)
  } catch (insertError) {
    return NextResponse.json({ error: insertError.message || 'Submission failed' }, { status: 500 })
  }

  const cooldownUntil = Date.now() + COOLDOWN_MS

  // Persist cross-browser cooldown & clear active timer key in Redis
  after(async () => {
    await Promise.all([
      redis.set(cooldownRedisKey, String(cooldownUntil), { ex: COOLDOWN_SECONDS }).catch(() => {}),
      redis.del(startRedisKey).catch(() => {}),
      !submission.queued ? drainSubmissionShards({ maxPerShard: 50 }) : Promise.resolve(),
    ])
  })

  // Real exam: DO NOT return score, marks, or any answer feedback
  const response = NextResponse.json({
    success: true,
    submission_id: submission.id,
    submitted_at: submission.submitted_at,
    queued: Boolean(submission.queued),
    exam_title: exam.title,
    student_name: studentName,
    grade,
    section,
    time_taken_seconds: timeTakenSeconds,
    is_security_breach: isSecurityBreach,
    is_auto_submitted: isAutoSubmitted,
    cooldown_until: cooldownUntil,
  })

  response.cookies.set(getCooldownCookieName(slug), String(cooldownUntil), {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    path: '/',
    maxAge: COOLDOWN_SECONDS,
  })

  return response
}

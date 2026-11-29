import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { rateLimit } from '@/lib/rateLimit'

const IS_PROD = process.env.NODE_ENV === 'production'
const COOLDOWN_SECONDS = IS_PROD ? 20 * 60 : 30
const COOLDOWN_MS = COOLDOWN_SECONDS * 1000

function getCooldownCookieName(slug) {
  return `min_exam_hold_${String(slug).replace(/[^a-zA-Z0-9_-]/g, '_')}`
}

export async function POST(request, { params }) {
  const limited = await rateLimit(request, { requests: 10, window: '1m' })
  if (limited) return NextResponse.json({ error: 'Too many submission attempts. Please wait a moment.' }, { status: 429 })

  const { slug } = await params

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

  const supabaseAdmin = await createAdminClient()

  const { data: exam, error: examError } = await supabaseAdmin
    .from('exams')
    .select('id, title, source_set_ids, is_active, starts_at')
    .eq('slug', slug)
    .maybeSingle()

  if (examError || !exam) {
    return NextResponse.json({ error: 'Exam not found' }, { status: 404 })
  }
  if (!exam.is_active) {
    return NextResponse.json({ error: 'This exam is no longer accepting submissions.' }, { status: 403 })
  }
  if (exam.starts_at && new Date(exam.starts_at).getTime() > Date.now()) {
    return NextResponse.json({ error: 'This exam has not started yet.' }, { status: 403 })
  }

  const questionIds = Array.isArray(body.question_ids) ? body.question_ids.filter(Boolean) : []
  const answers = body.answers && typeof body.answers === 'object' ? body.answers : {}

  // Fetch authoritative questions belonging to this exam's source sets
  const { data: dbQuestions, error: qError } = await supabaseAdmin
    .from('practice_questions')
    .select('id, correct_option, marks')
    .in('set_id', exam.source_set_ids)

  if (qError) {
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
  const breachReason = body.breach_reason ? String(body.breach_reason).slice(0, 200) : null
  const securityEvents = Array.isArray(body.security_events) ? body.security_events.slice(0, 50) : []
  const isAutoSubmitted = Boolean(body.is_auto_submitted)

  const { data: submission, error: insertError } = await supabaseAdmin
    .from('exam_submissions')
    .insert([{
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
      started_at: body.started_at || new Date().toISOString(),
      submitted_at: new Date().toISOString(),
    }])
    .select('id, submitted_at')
    .single()

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  const cooldownUntil = Date.now() + COOLDOWN_MS

  // Real exam: DO NOT return score, marks, or any answer feedback
  const response = NextResponse.json({
    success: true,
    submission_id: submission.id,
    submitted_at: submission.submitted_at,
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

import { NextResponse } from 'next/server'
import { getCachedExamBySlug } from '@/lib/examCache'
import { createServiceClient } from '@/lib/supabase/server'
import { redis } from '@/lib/redis'

const IS_PROD = process.env.NODE_ENV === 'production'
const COOLDOWN_SECONDS = IS_PROD ? 20 * 60 : 30
const COOLDOWN_MS = COOLDOWN_SECONDS * 1000

function normalizeIdentity(name, grade) {
  const n = String(name || '').trim().replace(/\s+/g, ' ').toLowerCase()
  const g = String(grade || '').trim().toLowerCase()
  return `${n}::${g}`
}

export async function POST(request, { params }) {
  const { slug } = await params
  const body = await request.json().catch(() => ({}))

  const studentName = (body.student_name || '').trim().replace(/\s+/g, ' ')
  const grade = (body.grade || '').trim()

  const nameParts = studentName.split(' ').filter(Boolean)
  const nameLetters = studentName.replace(/[^a-zA-Z\u00C0-\u024F]/g, '')
  if (nameParts.length < 2 || nameLetters.length < 3 || !grade) {
    return NextResponse.json({ error: 'Valid full name and grade are required.' }, { status: 400 })
  }

  let exam
  try {
    exam = await getCachedExamBySlug(slug)
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }

  if (!exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 })
  if (!exam.is_active) return NextResponse.json({ error: 'This exam is currently closed.' }, { status: 403 })
  if (exam.starts_at && new Date(exam.starts_at).getTime() > Date.now()) {
    return NextResponse.json({ error: 'This exam has not started yet.' }, { status: 403 })
  }

  const identityKey = normalizeIdentity(studentName, grade)
  const cooldownRedisKey = `exam_cd:${exam.id}:${identityKey}`
  const startRedisKey = `exam_start:${exam.id}:${identityKey}`
  const now = Date.now()

  // 1. Cross-browser cooldown check (Redis first, then DB fallback)
  try {
    const cachedCooldown = await redis.get(cooldownRedisKey)
    const cooldownUntil = cachedCooldown ? Number(cachedCooldown) : 0
    if (cooldownUntil > now) {
      return NextResponse.json(
        {
          error: 'You recently submitted this exam. Please wait before starting another attempt.',
          code: 'COOLDOWN_ACTIVE',
          cooldown_until: cooldownUntil,
        },
        { status: 429 }
      )
    }
  } catch {
    // Non-fatal: fall through to DB check
  }

  try {
    const cutoffIso = new Date(now - COOLDOWN_MS).toISOString()
    const supabase = createServiceClient()
    const { data: recentSub } = await supabase
      .from('exam_submissions')
      .select('submitted_at')
      .eq('exam_id', exam.id)
      .ilike('student_name', studentName)
      .eq('grade', grade)
      .gte('submitted_at', cutoffIso)
      .order('submitted_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (recentSub?.submitted_at) {
      const cooldownUntil = new Date(recentSub.submitted_at).getTime() + COOLDOWN_MS
      if (cooldownUntil > now) {
        await redis.set(cooldownRedisKey, String(cooldownUntil), { ex: Math.ceil((cooldownUntil - now) / 1000) }).catch(() => {})
        return NextResponse.json(
          {
            error: 'You recently submitted this exam. Please wait before starting another attempt.',
            code: 'COOLDOWN_ACTIVE',
            cooldown_until: cooldownUntil,
          },
          { status: 429 }
        )
      }
    }
  } catch {
    // Non-fatal
  }

  // 2. Cross-browser timer persistence so switching browsers mid-exam doesn't reset the clock
  const totalSeconds = Math.max(60, (exam.time_limit || 60) * 60)
  let startedAtMs = now
  try {
    const existingStart = await redis.get(startRedisKey)
    if (existingStart && Number(existingStart) > 0) {
      startedAtMs = Number(existingStart)
    } else {
      await redis.set(startRedisKey, String(now), { ex: totalSeconds + 180 })
    }
  } catch {
    // Non-fatal: use current time
  }

  const elapsedSec = Math.max(0, Math.floor((now - startedAtMs) / 1000))
  const remainingSeconds = Math.max(1, totalSeconds - elapsedSec)

  return NextResponse.json({
    ok: true,
    started_at: new Date(startedAtMs).toISOString(),
    remaining_seconds: remainingSeconds,
  })
}

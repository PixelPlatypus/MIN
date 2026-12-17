import { NextResponse } from 'next/server'
import { withRole } from '@/lib/rbac'
import { createAdminClient } from '@/lib/supabase/server'
import { drainSubmissionShards } from '@/lib/examQueue'

export async function GET() {
  const { error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  await drainSubmissionShards({ maxPerShard: 100 })
  const supabaseAdmin = await createAdminClient()

  const { data: submissions, error } = await supabaseAdmin
    .from('exam_submissions')
    .select('id, exam_id, student_name, grade, section, score, total_marks, correct_count, wrong_count, unanswered_count, time_taken_seconds, is_security_breach, is_auto_submitted, submitted_at, exams(title, slug)')
    .order('score', { ascending: false })
    .order('time_taken_seconds', { ascending: true })
    .limit(500)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const normalized = (submissions || []).map(s => ({
    ...s,
    exam_title: s.exams?.title || 'Unknown Exam',
    exam_slug: s.exams?.slug || '',
    percentage: s.total_marks > 0 ? Math.round((s.score / s.total_marks) * 10000) / 100 : 0,
  }))

  // Sort by percentage DESC, then score DESC, then fastest time ASC
  normalized.sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage
    if (b.score !== a.score) return b.score - a.score
    return (a.time_taken_seconds || 0) - (b.time_taken_seconds || 0)
  })

  return NextResponse.json({ submissions: normalized })
}

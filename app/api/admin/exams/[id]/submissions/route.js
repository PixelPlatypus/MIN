import { NextResponse } from 'next/server'
import { withRole } from '@/lib/rbac'
import { createAdminClient } from '@/lib/supabase/server'
import { drainSubmissionShards } from '@/lib/examQueue'
import { logAudit } from '@/lib/audit'

export async function GET(request, { params }) {
  const { error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  const { id } = await params
  await drainSubmissionShards({ maxPerShard: 100 })
  const supabaseAdmin = await createAdminClient()

  const [{ data: exam, error: examError }, { data: submissions, error: subError }] = await Promise.all([
    supabaseAdmin.from('exams').select('*').eq('id', id).single(),
    supabaseAdmin
      .from('exam_submissions')
      .select('*')
      .eq('exam_id', id)
      .order('submitted_at', { ascending: false })
  ])

  if (examError || !exam) {
    return NextResponse.json({ error: examError?.message || 'Exam not found' }, { status: 404 })
  }
  if (subError) {
    return NextResponse.json({ error: subError.message }, { status: 500 })
  }

  return NextResponse.json({ exam, submissions: submissions || [] })
}

export async function DELETE(request, { params }) {
  const { error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  const { id } = await params
  const { searchParams } = new URL(request.url)
  const submissionId = searchParams.get('submission_id')
  const idsParam = searchParams.get('ids')
  const idList = idsParam ? idsParam.split(',').map(s => s.trim()).filter(Boolean) : []
  const supabaseAdmin = await createAdminClient()

  let query = supabaseAdmin.from('exam_submissions').delete().eq('exam_id', id)
  if (submissionId) {
    query = query.eq('id', submissionId)
  } else if (idList.length > 0) {
    query = query.in('id', idList)
  }

  const { error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAudit({
    action: submissionId
      ? 'DELETE_EXAM_SUBMISSION'
      : idList.length > 0
        ? 'CLEAR_EXAM_SUBMISSIONS_BY_DATE'
        : 'CLEAR_EXAM_SUBMISSIONS',
    entity_type: 'exam_submissions',
    entity_id: submissionId || id,
    meta: idList.length > 0 ? { count: idList.length } : undefined,
  })

  return NextResponse.json({ success: true })
}

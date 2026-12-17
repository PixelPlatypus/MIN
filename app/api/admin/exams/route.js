import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { withRole } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { createAdminClient } from '@/lib/supabase/server'
import { slugify } from '@/lib/slugify'

export async function GET() {
  const { error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  const supabaseAdmin = await createAdminClient()
  const { data, error } = await supabaseAdmin
    .from('exams')
    .select('*, exam_submissions(count)')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data || [])
}

export async function POST(request) {
  const { user, error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  const body = await request.json()
  const title = (body.title || '').trim()
  if (!title) {
    return NextResponse.json({ error: 'Exam title is required' }, { status: 400 })
  }

  const rawSlug = (body.slug || '').trim() || title
  const baseSlug = slugify(rawSlug) || `exam-${Date.now()}`
  const sourceSetIds = Array.isArray(body.source_set_ids) ? body.source_set_ids.filter(Boolean) : []
  if (sourceSetIds.length === 0) {
    return NextResponse.json({ error: 'Select at least one practice set' }, { status: 400 })
  }

  const mode = body.mode === 'mixed' ? 'mixed' : 'single_set'
  const timeLimit = Math.max(1, parseInt(body.time_limit, 10) || 60)
  const questionCount = mode === 'mixed' ? Math.max(1, parseInt(body.question_count, 10) || 10) : null

  const supabaseAdmin = await createAdminClient()

  // Ensure slug uniqueness
  const { data: existing } = await supabaseAdmin
    .from('exams')
    .select('id')
    .eq('slug', baseSlug)
    .maybeSingle()

  const finalSlug = existing ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}` : baseSlug

  const startsAt = body.starts_at ? new Date(body.starts_at) : null
  const validStartsAt = startsAt && !Number.isNaN(startsAt.getTime()) ? startsAt.toISOString() : null

  const payload = {
    title,
    slug: finalSlug,
    description: (body.description || '').trim() || null,
    time_limit: timeLimit,
    mode,
    source_set_ids: sourceSetIds,
    question_count: questionCount,
    shuffle_questions: body.shuffle_questions !== false,
    allow_calculator: body.allow_calculator !== false,
    strict_anti_cheat: body.strict_anti_cheat !== false,
    is_active: body.is_active !== false,
    starts_at: validStartsAt,
    created_by: user.id,
  }

  const { data, error } = await supabaseAdmin
    .from('exams')
    .insert([payload])
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAudit({
    action: 'CREATE_EXAM',
    entity_type: 'exams',
    entity_id: data.id,
    meta: { title: data.title, slug: data.slug, mode: data.mode }
  })

  revalidateTag('exams', { expire: 0 })
  revalidateTag(`exam:${data.slug}`, { expire: 0 })

  return NextResponse.json(data)
}

export async function PATCH(request) {
  const { error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  const body = await request.json()
  const { id, ...rawUpdates } = body
  if (!id) return NextResponse.json({ error: 'Exam ID is required' }, { status: 400 })

  const updates = { updated_at: new Date().toISOString() }
  if (rawUpdates.title !== undefined) updates.title = String(rawUpdates.title).trim()
  if (rawUpdates.slug !== undefined) updates.slug = slugify(String(rawUpdates.slug).trim())
  if (rawUpdates.description !== undefined) updates.description = String(rawUpdates.description || '').trim() || null
  if (rawUpdates.time_limit !== undefined) updates.time_limit = Math.max(1, parseInt(rawUpdates.time_limit, 10) || 60)
  if (rawUpdates.mode !== undefined) updates.mode = rawUpdates.mode === 'mixed' ? 'mixed' : 'single_set'
  if (rawUpdates.source_set_ids !== undefined) updates.source_set_ids = Array.isArray(rawUpdates.source_set_ids) ? rawUpdates.source_set_ids : []
  if (rawUpdates.question_count !== undefined) updates.question_count = rawUpdates.question_count ? Math.max(1, parseInt(rawUpdates.question_count, 10)) : null
  if (rawUpdates.shuffle_questions !== undefined) updates.shuffle_questions = Boolean(rawUpdates.shuffle_questions)
  if (rawUpdates.allow_calculator !== undefined) updates.allow_calculator = Boolean(rawUpdates.allow_calculator)
  if (rawUpdates.strict_anti_cheat !== undefined) updates.strict_anti_cheat = Boolean(rawUpdates.strict_anti_cheat)
  if (rawUpdates.is_active !== undefined) updates.is_active = Boolean(rawUpdates.is_active)
  if (rawUpdates.starts_at !== undefined) {
    if (!rawUpdates.starts_at) {
      updates.starts_at = null
    } else {
      const parsed = new Date(rawUpdates.starts_at)
      updates.starts_at = !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null
    }
  }

  const supabaseAdmin = await createAdminClient()
  const { data, error } = await supabaseAdmin
    .from('exams')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAudit({
    action: 'UPDATE_EXAM',
    entity_type: 'exams',
    entity_id: id,
    meta: updates
  })

  revalidateTag('exams', { expire: 0 })
  if (data?.slug) revalidateTag(`exam:${data.slug}`, { expire: 0 })

  return NextResponse.json(data)
}

export async function DELETE(request) {
  const { error: rbacError } = await withRole(['ADMIN', 'WEBSITE_MANAGER'])
  if (rbacError) return NextResponse.json({ error: rbacError.message }, { status: rbacError.status })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Exam ID is required' }, { status: 400 })

  const supabaseAdmin = await createAdminClient()

  // Explicitly clean up all student submission records for this exam first
  const { error: subCleanupError } = await supabaseAdmin
    .from('exam_submissions')
    .delete()
    .eq('exam_id', id)

  if (subCleanupError) {
    return NextResponse.json({ error: subCleanupError.message }, { status: 500 })
  }

  const { error } = await supabaseAdmin
    .from('exams')
    .delete()
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAudit({
    action: 'DELETE_EXAM',
    entity_type: 'exams',
    entity_id: id
  })

  revalidateTag('exams', { expire: 0 })

  return NextResponse.json({ success: true })
}

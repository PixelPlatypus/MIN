// app/api/programs/route.js
import { revalidateTag } from 'next/cache'
import { createClient, createPublicClient } from '@/lib/supabase/server'
import { withRole } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status')
  const fresh = searchParams.has('fresh')

  const supabase = fresh ? await createClient() : createPublicClient()

  let query = supabase
    .from('programs')
    .select('*')
    .order('display_order', { ascending: true })

  if (status) {
    query = query.eq('status', status)
  }

  const { data, error } = await query

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(
    data,
    fresh
      ? { headers: { 'Cache-Control': 'no-store' } }
      : { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
  )
}

export async function POST(request) {
  const { user, profile, supabase, error } = await withRole(['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'HR'])
  if (error) return Response.json({ error: error.message }, { status: error.status })

  const body = await request.json()
  const { data, error: insertError } = await supabase
    .from('programs')
    .insert([body])
    .select()
    .single()

  if (insertError) {
    return Response.json({ error: insertError.message }, { status: 500 })
  }

  await logAudit({
    actor_id: user.id,
    actor_name: profile.name,
    action: 'CREATED_PROGRAM',
    entity_type: 'programs',
    entity_id: data.id,
    meta: { name: data.name }
  })

  revalidateTag('programs', { expire: 0 })
  return Response.json(data)
}

export async function PATCH(request) {
  const { user, profile, supabase, error } = await withRole(['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'HR'])
  if (error) return Response.json({ error: error.message }, { status: error.status })

  const { items } = await request.json() // Expect [{id, display_order}]

  for (const item of items) {
    await supabase.from('programs').update({ display_order: item.display_order }).eq('id', item.id)
  }

  await logAudit({
    actor_id: user.id,
    actor_name: profile.name,
    action: 'REORDERED_PROGRAMS',
    entity_type: 'programs',
  })

  revalidateTag('programs', { expire: 0 })
  return Response.json({ success: true })
}

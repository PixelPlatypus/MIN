import { createClient, createPublicClient, createAdminClient } from '@/lib/supabase/server'
import { withRole } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const album = searchParams.get('album')
  const tag = searchParams.get('tag')
  const fresh = searchParams.has('fresh')

  const supabase = fresh ? await createClient() : createPublicClient()

  let query = supabase
    .from('gallery')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (album && album !== 'ALL') {
    query = query.eq('album', album)
  }

  if (tag && tag !== 'ALL') {
    query = query.contains('tags', [tag])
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
  const { user, profile, error } = await withRole(['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'HR'])
  if (error) return Response.json({ error: error.message }, { status: error.status })

  const body = await request.json()
  const supabaseAdmin = await createAdminClient()
  
  const insertData = {
    image_url: body.image_url || body.url,
    caption: body.caption || '',
    album: body.album || 'General',
    tags: body.tags || [],
    display_order: body.display_order || 0
  }

  // Attempt 1: Full insert with tags
  let result = await supabaseAdmin
    .from('gallery')
    .insert([insertData])
    .select()
    .single()

  // FALLBACK: If tags column is missing, retry without tags
  if (result.error && result.error.message.includes('column "tags" of relation "gallery" does not exist')) {
    console.warn('API Gallery: "tags" column missing. Retrying without tags...')
    const { tags, ...dataWithoutTags } = insertData
    result = await supabaseAdmin
      .from('gallery')
      .insert([dataWithoutTags])
      .select()
      .single()
  }

  if (result.error) {
    console.error('API Gallery: Fatal Insert Error:', result.error)
    return Response.json({ 
      error: result.error.message,
      hint: 'Ensure your gallery table has a tags (text[]) column and album (text) column.'
    }, { status: 500 })
  }

  await logAudit({
    actor_id: user.id,
    actor_name: profile.name,
    action: 'UPLOADED_GALLERY_IMAGE',
    entity_type: 'gallery',
    entity_id: result.data.id
  })

  return Response.json(result.data)
}

export async function PATCH(request) {
  const { user, profile, error } = await withRole(['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'])
  if (error) return Response.json({ error: error.message }, { status: error.status })

  const body = await request.json()
  const items = Array.isArray(body) ? body : [body]
  const supabaseAdmin = await createAdminClient()

  // Prepare updates: Only include id and display_order to avoid overwriting other fields
  const updates = items
    .filter(item => item.id)
    .map(item => ({
      id: item.id,
      image_url: item.image_url,
      display_order: item.display_order
    }))

  if (updates.length === 0) {
    return Response.json({ error: 'No valid items to update' }, { status: 400 })
  }

  const { error: updateError } = await supabaseAdmin
    .from('gallery')
    .upsert(updates, { onConflict: 'id' })

  if (updateError) {
    console.error('API Gallery Reorder Error:', updateError)
    return Response.json({ error: updateError.message }, { status: 500 })
  }

  await logAudit({
    actor_id: user.id,
    actor_name: profile.name,
    action: 'REORDERED_GALLERY',
    entity_type: 'gallery',
    meta: { count: items.length }
  })

  return Response.json({ success: true, count: updates.length })
}

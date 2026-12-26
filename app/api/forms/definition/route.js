import { unstable_cache } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'

function getCachedFormBySlug(slug) {
  return unstable_cache(
    async () => {
      const supabase = createServiceClient()
      const { data, error } = await supabase
        .from('form_definitions')
        .select('id, slug, title, description, fields, batch_name, category, is_active, deadline')
        .eq('slug', slug)
        .single()

      if (error) return null
      return data
    },
    ['form-definition', slug],
    {
      tags: ['forms', `form:${slug}`],
      revalidate: 60,
    }
  )()
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const slug = searchParams.get('slug')

  if (!slug) return Response.json({ error: "Missing slug" }, { status: 400 })

  const data = await getCachedFormBySlug(slug)
  if (!data) return Response.json({ error: "Form not found" }, { status: 404 })

  // Check if deadline has passed
  const isPastDeadline = data.deadline && new Date() > new Date(data.deadline)
  const effectivelyActive = data.is_active && !isPastDeadline

  // If inactive or past deadline, sanitize the payload to hide fields but keep identity for waitlist
  if (!effectivelyActive) {
    return Response.json({ 
      id: data.id, 
      slug: data.slug, 
      title: data.title, 
      category: data.category, 
      is_active: false,
      deadline_passed: isPastDeadline
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' }
    })
  }

  return Response.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' }
  })
}

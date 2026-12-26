import { createPublicClient, getSiteSettings } from '@/lib/supabase/server'
import ContentLibraryView from '@/components/public/ContentLibraryView'
import ContentLibraryHero from '@/components/public/ContentLibraryHero'

export default async function ContentLibraryPage() {
  const supabase = createPublicClient()

  // Fetch settings and initial content in parallel with error logging
  const [
    settingsResult,
    contentResult
  ] = await Promise.all([
    getSiteSettings().then(data => ({ data })),
    supabase.from('content')
      .select('id, title, slug, type, content_type, excerpt, cover_url, video_url, video_metadata, author_name, tags, published_at, published_date, created_at, display_order, status')
      .eq('status', 'PUBLISHED')
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(12)
  ])

  if (settingsResult.error) {
    console.error('ContentPage: Settings Fetch Error:', settingsResult.error)
  }
  if (contentResult.error) {
    console.error('ContentPage: Content Fetch Error:', contentResult.error)
  }

  const settings = settingsResult.data
  const initialContent = contentResult.data || []
  const fallbackImage = settings?.default_notice_image || null

  return (
    <div className="pb-24">
      <ContentLibraryHero />
      
      <ContentLibraryView 
        initialContent={initialContent}
        fallbackImage={fallbackImage}
      />
    </div>
  )
}

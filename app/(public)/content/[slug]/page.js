import { createPublicClient } from '@/lib/supabase/server'
import ContentDetailView from '@/components/public/ContentDetailView'
import Link from 'next/link'
import { SITE_URL, SITE_NAME } from '@/lib/site'

// Empty list = render each slug on first visit, then cache (ISR).
export async function generateStaticParams() { return [] }

export async function generateMetadata({ params }) {
  const { slug } = await params
  const supabase = createPublicClient()
  const { data: content } = await supabase
    .from('content')
    .select('title, summary, excerpt, cover_url, slug, updated_at, created_at')
    .eq('slug', slug)
    .eq('status', 'PUBLISHED')
    .single()

  if (!content) {
    return { title: 'Article Not Found' }
  }

  const description = content.summary || content.excerpt || `Read "${content.title}" published by Mathematics Initiatives in Nepal (MIN Nepal).`

  return {
    title: content.title,
    description,
    openGraph: {
      type: 'article',
      title: `${content.title} | MIN Nepal`,
      description,
      url: `/content/${content.slug}`,
      ...(content.cover_url ? { images: [{ url: content.cover_url, alt: content.title }] } : {}),
    },
    alternates: { canonical: `/content/${content.slug}` },
  }
}

export default async function ContentDetailPage({ params }) {
  const { slug } = await params
  const supabase = createPublicClient()

  const { data: content, error } = await supabase
    .from('content')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'PUBLISHED')
    .single()

  if (error || !content) {
    if (error) console.error('ContentDetailPage Error:', error)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center pt-36 pb-24 px-6 text-center space-y-8">
        <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-gradient-brand pb-1">Content Not Found</h1>
        <p className="text-lg text-auto-secondary">We couldn't find the resource you're looking for.</p>
        <Link href="/content" className="btn-brand">
          Back to Library
        </Link>
      </div>
    )
  }

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: content.title,
    description: content.summary || content.excerpt || content.title,
    url: `${SITE_URL}/content/${content.slug}`,
    datePublished: content.created_at,
    dateModified: content.updated_at || content.created_at,
    ...(content.cover_url ? { image: content.cover_url } : {}),
    author: {
      '@type': 'Organization',
      name: content.author_name || SITE_NAME,
    },
    publisher: {
      '@type': 'NGO',
      name: SITE_NAME,
      url: SITE_URL,
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <ContentDetailView content={content} />
    </>
  )
}

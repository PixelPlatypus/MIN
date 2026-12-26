import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google'
import '@/styles/globals.css'
import { ThemeProvider } from '@/components/shared/ThemeProvider'
import { ClientProviders } from './providers'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import SitePreloader from '@/components/shared/SitePreloader'
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_SHORT_DESCRIPTION, SITE_SUMMARY, SITE_KEYWORDS, SITE_ALTERNATE_NAMES, SOCIAL_LINKS, ORG_CONTACT } from '@/lib/site'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  preload: true,
})

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  preload: false,
})

const BASE_URL = SITE_URL

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    template: '%s | MIN Nepal',
    default: 'Mathematics Initiatives in Nepal (MIN Nepal)'
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  authors: [{ name: SITE_NAME, url: BASE_URL }],
  creator: 'MIN Nepal Team',
  publisher: SITE_NAME,
  category: 'Education',
  classification: 'Non-profit Educational Organization',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }
    ],
    shortcut: '/favicon.ico',
  },
  manifest: '/site.webmanifest',
  openGraph: {
    type: 'website',
    locale: 'en_NP',
    alternateLocale: ['en_US'],
    url: BASE_URL,
    siteName: 'Mathematics Initiatives in Nepal (MIN Nepal)',
    title: 'Mathematics Initiatives in Nepal (MIN Nepal)',
    description: SITE_SHORT_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    site: '@minnepal',
    creator: '@minnepal',
    title: 'Mathematics Initiatives in Nepal (MIN Nepal)',
    description: SITE_SHORT_DESCRIPTION,
  }
}

const orgJsonLd = {
  '@context': 'https://schema.org',
  '@type': ['NGO', 'EducationalOrganization'],
  '@id': `${BASE_URL}/#organization`,
  name: SITE_NAME,
  alternateName: SITE_ALTERNATE_NAMES,
  url: BASE_URL,
  logo: {
    '@type': 'ImageObject',
    url: `${BASE_URL}/images/logo.png`,
  },
  description: SITE_SUMMARY,
  slogan: 'Empowering every student in Nepal to become a mathmagician',
  foundingDate: ORG_CONTACT.foundingDate,
  foundingLocation: {
    '@type': 'Place',
    name: 'Kathmandu, Nepal',
  },
  nonprofitStatus: 'NonprofitType',
  knowsLanguage: ['en', 'ne'],
  areaServed: {
    '@type': 'Country',
    name: 'Nepal',
  },
  address: {
    '@type': 'PostalAddress',
    addressLocality: ORG_CONTACT.addressLocality,
    addressCountry: ORG_CONTACT.addressCountry,
  },
  contactPoint: {
    '@type': 'ContactPoint',
    email: ORG_CONTACT.email,
    contactType: 'general inquiry',
    availableLanguage: ['English', 'Nepali'],
  },
  sameAs: SOCIAL_LINKS,
  award: ORG_CONTACT.award,
  email: ORG_CONTACT.email,
  knowsAbout: [
    'Mathematics education',
    'Mathematics accessibility',
    'Math Olympiad training',
    'District-level Mathematics Olympiad (DMO)',
    'Road to Olympiad (RTO)',
    'Mathematics workshops',
    'STEM education in Nepal',
  ],
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Preconnect to external domains for faster resource loading */}
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://vitals.vercel-insights.com" />
        {/* Intro plays once per session and never on admin/login, bots, or data-saver: hide it before first paint otherwise */}
        <script dangerouslySetInnerHTML={{ __html: "try{var p=location.pathname;if(navigator.webdriver||navigator.connection&&navigator.connection.saveData||sessionStorage.getItem('min-preloaded')||/^\\/(admin|login)/.test(p))document.documentElement.classList.add('preloaded');else sessionStorage.setItem('min-preloaded','1')}catch(e){document.documentElement.classList.add('preloaded')}" }} />
        {/* Global Organization JSON-LD Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
      </head>
      <body className="min-h-screen" suppressHydrationWarning>
        <ThemeProvider>
          <ClientProviders>
            <SitePreloader />
            {children}
            <Analytics />
            <SpeedInsights />
          </ClientProviders>
        </ThemeProvider>
      </body>
    </html>
  )
}

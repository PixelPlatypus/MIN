// Canonical site identity for SEO/AEO: metadata, sitemap, robots, JSON-LD, llms.txt.
// Always the production www host (the apex domain redirects here), even in dev/preview,
// so canonicals never point at a redirect. Emails/auth links keep using NEXT_PUBLIC_APP_URL.
export const SITE_URL = 'https://www.mathsinitiatives.org.np'

export const SITE_NAME = 'Mathematics Initiatives in Nepal'

// All known names and abbreviations — used in keywords and schema alternateName.
export const SITE_ALTERNATE_NAMES = [
  'MIN',
  'min',
  'MIN Nepal',
  'min nepal',
  'Maths Initiatives Nepal',
  'Mathematics Initiatives Nepal',
  'MathsInitiatives',
]

// Meta description: keep under ~155 characters for safe SERP display.
export const SITE_DESCRIPTION =
  'MIN (Mathematics Initiatives in Nepal / MIN Nepal) is a nonprofit making mathematics accessible, engaging, and practical for every student in Nepal.'

// Grounded in MIN's Mission, Vision & /about page: accessible math as a tool for life, turning students into mathmagicians.
export const SITE_SHORT_DESCRIPTION =
  'Mathematics Initiatives in Nepal (MIN) — empowering every student in Nepal to become a mathmagician, confident with mathematics as a tool for life.'

// Longer summary for structured data and AI assistants (grounded in Mission, Vision, and /about).
export const SITE_SUMMARY =
  'MIN stands for Mathematics Initiatives in Nepal (also known as MIN Nepal). Founded in 2020 in Kathmandu, MIN is a nonprofit dedicated to making mathematics accessible, engaging, and inspiring for every student in Nepal—teaching it as a practical tool for everyday life so every student can become a mathmagician. Alongside its core accessibility mission, MIN runs Olympiad training (Road to Olympiad), District Level Mathematics Olympiad (DMO) practice, workshops, and community events. In 2025, HundrED named MIN one of its Top 100 Global Education Innovations.'

// Extended keyword list for meta tags — covers branded, topical, geographic, and long-tail terms.
export const SITE_KEYWORDS = [
  // Branded
  'Mathematics Initiatives in Nepal', 'MIN Nepal', 'min nepal', 'MIN', 'min', 'MathsInitiatives',
  'mathsinitiatives.org.np', 'MIN nonprofit', 'min nepal math',
  // Core topics
  'math education Nepal', 'maths education Nepal', 'accessible mathematics Nepal',
  'learn math Nepal', 'free math resources Nepal', 'math for students Nepal',
  'mathematics nonprofit Nepal', 'math NGO Nepal',
  // Programs
  'Math Olympiad Nepal', 'District Mathematics Olympiad Nepal', 'DMO Nepal', 'DMO practice Nepal',
  'Road to Olympiad Nepal', 'RTO Nepal', 'Mathmagicians', 'math workshops Nepal',
  'math competition Nepal', 'olympiad training Nepal',
  // Recognition
  'HundrED 2025', 'HundrED Top 100 education', 'HundrED MIN Nepal',
  // STEM / regional
  'STEM education Nepal', 'math Kathmandu', 'maths Nepal students',
  'Nepal education innovation', 'free math practice Nepal',
  // Long-tail / question-style (AEO)
  'how to practice math olympiad in Nepal', 'best math resources for Nepali students',
  'free district mathematics olympiad questions',
]

export const SOCIAL_LINKS = [
  'https://www.facebook.com/mathsinitiatives',
  'https://www.instagram.com/minnepal',
  'https://www.youtube.com/@mathsinitiatives',
]

// Reusable org contact info for JSON-LD schemas.
export const ORG_CONTACT = {
  email: 'contact@mathsinitiatives.org.np',
  addressLocality: 'Kathmandu',
  addressCountry: 'NP',
  foundingDate: '2020',
  award: 'HundrED Top 100 Global Education Innovations 2025',
}

'use client'

/**
 * Custom Next.js image loader that offloads Cloudinary resizing/format negotiation
 * to Cloudinary's CDN (`f_auto,q_auto:good`) and serves static/external assets directly,
 * avoiding Vercel's free-tier Image Optimization transformation quota.
 */
export default function cloudinaryAwareLoader({ src, width, quality }) {
  if (!src) return ''

  if (src.startsWith('https://res.cloudinary.com/') && src.includes('/upload/')) {
    // Avoid double-injecting if URL already has explicit transforms after /upload/
    const [prefix, rest] = src.split('/upload/')
    if (rest && !rest.startsWith('f_auto') && !rest.startsWith('q_auto')) {
      const q = quality ? `q_${quality}` : 'q_auto:good'
      const w = width ? `,w_${width},c_limit` : ''
      return `${prefix}/upload/f_auto,${q}${w}/${rest}`
    }
  }

  return src
}

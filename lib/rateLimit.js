// lib/rateLimit.js
import { Ratelimit } from '@upstash/ratelimit'
import { redis } from './redis'

const limiterCache = new Map()

function getLimiter(requests, window) {
  const key = `${requests}:${window}`
  let limiter = limiterCache.get(key)
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(requests, window),
      prefix: '@upstash/ratelimit/ip',
    })
    limiterCache.set(key, limiter)
  }
  return limiter
}

/**
 * Basic IP-based sliding window rate limiter.
 * Supports optional `identifier` suffix and `failOpen` so transient Redis errors
 * don't block critical flows like exam submissions.
 */
export async function rateLimit(request, { requests, window, identifier = '', failOpen = false }) {
  const forwarded = request.headers.get('x-forwarded-for') || ''
  const ip = forwarded.split(',')[0].trim() || 'anonymous'
  const key = identifier ? `${ip}:${identifier}` : ip

  try {
    const ratelimit = getLimiter(requests, window)
    const { success } = await ratelimit.limit(key)
    return !success
  } catch (err) {
    if (failOpen) return false
    throw err
  }
}

/**
 * Specialized progressive lockout for login attempts
 * - 3 failures -> 5 minute lockout
 * - 5+ failures -> 15 minute lockout
 */
export async function getLoginLockout(ip) {
  const failureKey = `login_fail_count:${ip}`
  const count = await redis.get(failureKey) || 0
  
  if (count >= 5) return { locked: true, minutes: 15, remaining: await redis.ttl(failureKey) }
  if (count >= 3) return { locked: true, minutes: 5, remaining: await redis.ttl(failureKey) }
  
  return { locked: false, count }
}

export async function recordLoginFailure(ip) {
  const failureKey = `login_fail_count:${ip}`
  const count = await redis.incr(failureKey)
  
  // Set expiry based on failure tier if not already set
  // This essentially creates the "lockout" duration
  if (count === 3) {
    await redis.expire(failureKey, 300) // 5 minutes
  } else if (count >= 5) {
    await redis.expire(failureKey, 900) // 15 minutes
  } else if (count < 3) {
    // Small window to track sequential failures (e.g. 1 hour)
    const ttl = await redis.ttl(failureKey)
    if (ttl < 0) await redis.expire(failureKey, 3600)
  }
  
  return count
}

export async function resetLoginFailures(ip) {
  const failureKey = `login_fail_count:${ip}`
  await redis.del(failureKey)
}

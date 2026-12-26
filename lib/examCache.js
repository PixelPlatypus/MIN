import { unstable_cache } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'

/**
 * Cached exam metadata lookup by slug.
 * Revalidates every 10s and immediately on admin exam updates via revalidateTag('exams').
 */
export function getCachedExamBySlug(slug) {
  return unstable_cache(
    async () => {
      const supabase = createServiceClient()
      const { data, error } = await supabase
        .from('exams')
        .select('id, slug, title, description, time_limit, mode, source_set_ids, question_count, shuffle_questions, allow_calculator, strict_anti_cheat, is_active, starts_at')
        .eq('slug', slug)
        .maybeSingle()

      if (error) throw new Error(error.message)
      return data
    },
    ['exam-by-slug', slug],
    {
      tags: ['exams', `exam:${slug}`],
      revalidate: 10,
    }
  )()
}

/**
 * Cached question bank for an exam's source_set_ids.
 * Contains `correct_option` ONLY on the server — callers serving students must strip it.
 * Revalidates every 5 minutes and immediately on admin question edits via revalidateTag('practice-questions').
 */
export function getCachedQuestionPool(setIds) {
  const normalized = [...(setIds || [])].filter(Boolean).sort()
  const key = normalized.join(',')

  return unstable_cache(
    async () => {
      if (normalized.length === 0) return []
      const supabase = createServiceClient()
      const { data, error } = await supabase
        .from('practice_questions')
        .select('id, set_id, question_text, option_a, option_b, option_c, option_d, image_url, marks, sort_order, correct_option')
        .in('set_id', normalized)
        .order('sort_order', { ascending: true })

      if (error) throw new Error(error.message)
      return data || []
    },
    ['exam-question-pool', key],
    {
      tags: ['practice-questions'],
      revalidate: 300,
    }
  )()
}

const questionMapCache = new WeakMap()

/**
 * Returns a cached Map<questionId, question> for a cached question pool array.
 */
export function getQuestionMap(pool) {
  if (!Array.isArray(pool)) return new Map()
  let map = questionMapCache.get(pool)
  if (!map) {
    map = new Map(pool.map(q => [q.id, q]))
    questionMapCache.set(pool, map)
  }
  return map
}

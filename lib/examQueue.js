import { createServiceClient } from '@/lib/supabase/server'
import { redis } from '@/lib/redis'

const SHARD_COUNT = 8
const SHARD_PREFIX = 'exam_sub_shard:'
const BATCH_MAX_SIZE = 25

// Warm-instance in-memory group-commit batcher:
// First arrival flushes IMMEDIATELY (0ms wait); concurrent arrivals during an in-flight
// DB write automatically coalesce into the next bulk upsert.
let pendingQueue = []
let isFlushing = false

function shardIndexForId(id) {
  let hash = 0
  const str = String(id || '')
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0
  }
  return Math.abs(hash) % SHARD_COUNT
}

async function bulkInsertRows(rows) {
  if (!rows || rows.length === 0) return { error: null }
  const supabase = createServiceClient()
  const { error } = await supabase
    .from('exam_submissions')
    .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
  return { error }
}

async function spilloverToRedisShard(rows) {
  const grouped = Array.from({ length: SHARD_COUNT }, () => [])
  for (const row of rows) {
    grouped[shardIndexForId(row.id)].push(JSON.stringify(row))
  }
  await Promise.all(
    grouped.map((items, idx) =>
      items.length > 0 ? redis.rpush(`${SHARD_PREFIX}${idx}`, ...items) : Promise.resolve()
    )
  )
}

async function flushMicroBatch() {
  if (isFlushing || pendingQueue.length === 0) return
  isFlushing = true

  try {
    while (pendingQueue.length > 0) {
      const batch = pendingQueue.splice(0, BATCH_MAX_SIZE)
      const rows = batch.map(item => item.row)

      try {
        const { error } = await bulkInsertRows(rows)
        if (!error) {
          for (const item of batch) {
            item.resolve({ queued: false, id: item.row.id, submitted_at: item.row.submitted_at })
          }
          continue
        }
        throw new Error(error.message)
      } catch (err) {
        // DB under heavy load or transient error -> spill over to sharded Redis queue
        try {
          await spilloverToRedisShard(rows)
          for (const item of batch) {
            item.resolve({ queued: true, id: item.row.id, submitted_at: item.row.submitted_at })
          }
        } catch {
          for (const item of batch) {
            item.reject(err)
          }
        }
      }
    }
  } finally {
    isFlushing = false
    if (pendingQueue.length > 0) {
      queueMicrotask(flushMicroBatch)
    }
  }
}

/**
 * Enqueues an already-graded submission into the group-commit batcher.
 * Flushes immediately (0ms delay) when idle, and automatically coalesces up to 25
 * concurrent submissions arriving during an in-flight write into a single bulk upsert.
 */
export function submitWithBatching(row) {
  return new Promise((resolve, reject) => {
    pendingQueue.push({ row, resolve, reject })
    if (!isFlushing) {
      queueMicrotask(flushMicroBatch)
    }
  })
}

/**
 * Drains any spilled-over submissions from the 8 Redis shards into Supabase in bulk batches.
 * Safe to call concurrently thanks to idempotent `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`.
 */
export async function drainSubmissionShards({ maxPerShard = 50 } = {}) {
  let drainedTotal = 0
  try {
    const shardIndices = Array.from({ length: SHARD_COUNT }, (_, i) => i)
    const rawPerShard = await Promise.all(
      shardIndices.map(idx => redis.lrange(`${SHARD_PREFIX}${idx}`, 0, maxPerShard - 1))
    )

    const allRows = []
    const shardCounts = []
    for (let i = 0; i < SHARD_COUNT; i++) {
      const items = rawPerShard[i] || []
      shardCounts.push(items.length)
      for (const raw of items) {
        try {
          allRows.push(typeof raw === 'string' ? JSON.parse(raw) : raw)
        } catch {
          // Skip malformed entry
        }
      }
    }

    if (allRows.length === 0) return 0

    const { error } = await bulkInsertRows(allRows)
    if (error) return 0

    // Trim drained items from each shard only after Supabase confirmed persistence
    await Promise.all(
      shardCounts.map((count, idx) =>
        count > 0 ? redis.ltrim(`${SHARD_PREFIX}${idx}`, count, -1) : Promise.resolve()
      )
    )
    drainedTotal = allRows.length
  } catch {
    // Non-fatal: shards remain safely in Redis for next drain
  }
  return drainedTotal
}

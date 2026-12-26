'use client'
import { memo, useEffect, useRef, useState } from 'react'
import { Clock } from '@phosphor-icons/react'

function formatTime(s) {
  const safe = Math.max(0, s)
  return `${Math.floor(safe / 60)}:${(safe % 60).toString().padStart(2, '0')}`
}

/**
 * Isolated 1-second countdown timer.
 * Owns its own tick state so the parent exam page (questions, navigator, Desmos)
 * never re-renders every second. Uses wall-clock deadline for drift-free accuracy.
 */
const ExamTimer = memo(function ExamTimer({
  initialSeconds = 0,
  active = false,
  onExpire,
  iconSize = 14,
  className = '',
}) {
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.floor(initialSeconds)))
  const onExpireRef = useRef(onExpire)
  const expiredRef = useRef(false)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  useEffect(() => {
    setSecondsLeft(Math.max(0, Math.floor(initialSeconds)))
    expiredRef.current = false
  }, [initialSeconds])

  useEffect(() => {
    if (!active) return
    const deadlineMs = Date.now() + Math.max(0, Math.floor(initialSeconds)) * 1000

    const update = () => {
      const remaining = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining === 0 && !expiredRef.current) {
        expiredRef.current = true
        onExpireRef.current?.()
      }
    }

    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [active, initialSeconds])

  const isLow = secondsLeft < 120

  return (
    <div
      data-tour="exam-timer"
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-black tabular-nums shrink-0 ${
        isLow
          ? 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-300 animate-pulse'
          : 'bg-primary/5 dark:bg-white/5 border-primary/15 dark:border-white/15 text-dynamic'
      } ${className}`.trim()}
      title="Remaining Time"
    >
      <Clock size={iconSize} weight="bold" /> {formatTime(secondsLeft)}
    </div>
  )
})

export default ExamTimer

'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { m, AnimatePresence } from 'framer-motion'
import { useParams } from 'next/navigation'
import { useTheme } from 'next-themes'
const DesmosCalculator = dynamic(() => import('@/components/ui/DesmosCalculator'), { ssr: false })
import { startExamTour } from '@/lib/examTour'
import { useExamSecurity } from '@/components/shared/useExamSecurity'
import FullscreenExitWarningModal from '@/components/shared/FullscreenExitWarningModal'
import {
  Clock, CaretRight as ChevronRight, CaretLeft as ChevronLeft, CaretDown, ArrowRight, PaperPlaneTilt as Send, Calculator,
  CheckCircle as CheckCircle2, Warning as AlertTriangle, X, ShieldWarning as ShieldAlert,
  SquaresFour as Grid3X3, Lightning as Zap, Layout, MagnifyingGlassPlus, Question,
  ShieldCheck, User, GraduationCap, IdentificationBadge, Eraser, Lock, Sun, Moon, ListChecks
} from '@phosphor-icons/react'
import MathText from '@/components/shared/MathText'

function SubmitModal({ questions, answers, onConfirm, onCancel, submitting }) {
  const unanswered = questions.filter(q => !answers[q.id])
  const answered = questions.length - unanswered.length
  return (
    <AnimatePresence>
      <m.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
        onClick={onCancel}
      >
        <m.div
          initial={{ opacity: 0, scale: 0.9, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 16 }}
          className="bg-white dark:bg-primary-dark rounded-[2.5rem] p-6 sm:p-8 max-w-md w-full border border-primary/10 dark:border-white/15 shadow-2xl max-h-[90vh] overflow-y-auto"
          onClick={e => e.stopPropagation()}
        >
          <div className="text-center space-y-6">
            <div className={`w-20 h-20 rounded-[1.5rem] mx-auto flex items-center justify-center ${unanswered.length > 0 ? 'bg-amber-500/10' : 'bg-primary/10 dark:bg-secondary/15'}`}>
              {unanswered.length > 0 ? <AlertTriangle size={40} className="text-amber-500" /> : <Send size={40} className="text-primary dark:text-secondary" />}
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black tracking-tight">
                {unanswered.length > 0 ? 'Unanswered Questions' : 'Submit Final Exam?'}
              </h3>
              <p className="text-auto-secondary text-sm">
                {unanswered.length > 0
                  ? `You have ${unanswered.length} unanswered question${unanswered.length > 1 ? 's' : ''}. Once submitted, you cannot change your answers.`
                  : 'You have answered all questions. Ready to submit your exam?'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 text-center">
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{answered}</p>
                <p className="text-[11px] font-bold text-auto-tertiary mt-1">Attempted</p>
              </div>
              <div className={`border rounded-2xl p-4 text-center ${unanswered.length > 0 ? 'bg-amber-500/5 border-amber-500/20' : 'bg-primary/5 dark:bg-white/5 border-primary/10 dark:border-white/10'}`}>
                <p className={`text-2xl font-black ${unanswered.length > 0 ? 'text-amber-500' : 'text-auto-tertiary'}`}>{unanswered.length}</p>
                <p className="text-[11px] font-bold text-auto-tertiary mt-1">Unanswered</p>
              </div>
            </div>
            {unanswered.length > 0 && (
              <div className="bg-amber-500/5 border border-amber-500/15 rounded-2xl p-4 text-left space-y-2">
                <p className="text-xs font-bold text-amber-600 dark:text-amber-300">Skipped / Unanswered</p>
                <div className="flex flex-wrap gap-2">
                  {unanswered.map(q => {
                    const idx = questions.findIndex(qq => qq.id === q.id)
                    return (
                      <span key={q.id} className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-black flex items-center justify-center border border-amber-500/20">
                        {idx + 1}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}
            <div className="flex flex-col gap-3 pt-2">
              <button onClick={onConfirm} disabled={submitting} className="btn-brand w-full disabled:opacity-50">
                <Send size={16} weight="bold" /> {submitting ? 'Submitting...' : 'Yes, Submit Exam'}
              </button>
              <button onClick={onCancel} disabled={submitting} className="btn-brand-outline w-full">
                Go Back &amp; Review
              </button>
            </div>
          </div>
        </m.div>
      </m.div>
    </AnimatePresence>
  )
}

const GRADES = ['Grade 11', 'Grade 12', 'A-Levels']

function validateFullName(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ')
  const parts = cleaned.split(' ').filter(Boolean)
  const lettersOnly = cleaned.replace(/[^a-zA-Z\u00C0-\u024F]/g, '')
  if (parts.length < 2 || lettersOnly.length < 3) {
    return 'Please enter your full name (minimum 3 letters and a space, e.g. Ram Sharma).'
  }
  return null
}

export default function RealExamInterface() {
  const { slug } = useParams()
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const toggleTheme = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')

  const [exam, setExam] = useState(null)
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  // Student info
  const [studentName, setStudentName] = useState('')
  const [nameError, setNameError] = useState('')
  const [grade, setGrade] = useState('')
  const [section, setSection] = useState('')
  const [hasStarted, setHasStarted] = useState(false)
  const [startingExam, setStartingExam] = useState(false)
  const [startedAt, setStartedAt] = useState(null)

  // Exam state
  const [currentIdx, setCurrentIdx] = useState(0)
  const [visitedIndices, setVisitedIndices] = useState(() => new Set([0]))
  const [answers, setAnswers] = useState({})
  const [timeLeft, setTimeLeft] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [submitPhase, setSubmitPhase] = useState(null) // null | 'saving' | 'retrying' | 'offline'
  const [receipt, setReceipt] = useState(null)

  // UI state
  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [showNavigator, setShowNavigator] = useState(false)
  const [showCalculator, setShowCalculator] = useState(false)
  const [calcPosition, setCalcPosition] = useState('side')
  const [calcHeight, setCalcHeight] = useState(400)
  const [zoomedImage, setZoomedImage] = useState(null)
  const [isTourActive, setIsTourActive] = useState(false)
  const [showFullscreenWarning, setShowFullscreenWarning] = useState(false)
  const [focusWarningReason, setFocusWarningReason] = useState(null)
  const [isResizing, setIsResizing] = useState(false)
  const [cooldownUntil, setCooldownUntil] = useState(null)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const [lockedUntil, setLockedUntil] = useState(null)
  const [lockSeconds, setLockSeconds] = useState(0)

  const submitLockRef = useRef(false)
  const attemptUuidRef = useRef(null)
  const lastSubmitArgsRef = useRef({})
  const startTimeMsRef = useRef(null)
  const answersRef = useRef({})
  const serverOffsetMsRef = useRef(0)

  useEffect(() => {
    answersRef.current = answers
    if (hasStarted && !receipt && typeof window !== 'undefined') {
      try {
        localStorage.setItem(`min_exam_draft_${slug}`, JSON.stringify(answers))
      } catch {
        // Ignore quota errors
      }
    }
  }, [answers, hasStarted, receipt, slug])

  const fetchExam = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true)
      setLoadError(null)
    }
    try {
      if (typeof window !== 'undefined') {
        const storedHold = Number(localStorage.getItem(`min_exam_cooldown_${slug}`) || 0)
        if (storedHold > Date.now()) {
          setCooldownUntil(storedHold)
          setCooldownSeconds(Math.ceil((storedHold - Date.now()) / 1000))
          if (!silent) setLoading(false)
          return
        } else if (storedHold) {
          localStorage.removeItem(`min_exam_cooldown_${slug}`)
        }
      }

      const res = await fetch(`/api/exams/${slug}`, { cache: 'no-store' })
      const data = await res.json()
      if (res.status === 429 && data.code === 'COOLDOWN_ACTIVE' && data.cooldown_until) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(`min_exam_cooldown_${slug}`, String(data.cooldown_until))
        }
        setCooldownUntil(data.cooldown_until)
        setCooldownSeconds(Math.max(1, Math.ceil((data.cooldown_until - Date.now()) / 1000)))
        return
      }
      if (!res.ok) {
        throw new Error(data.error || 'Exam is unavailable.')
      }
      setCooldownUntil(null)
      setExam(data.exam)
      if (data.locked_until) {
        if (data.server_now) {
          serverOffsetMsRef.current = new Date(data.server_now).getTime() - Date.now()
        }
        setLockedUntil(data.locked_until)
        setQuestions([])
        const targetMs = new Date(data.locked_until).getTime()
        const approxNow = Date.now() + serverOffsetMsRef.current
        setLockSeconds(Math.max(1, Math.ceil((targetMs - approxNow) / 1000)))
      } else {
        setLockedUntil(null)
        setLockSeconds(0)
        setQuestions(data.questions || [])
        setTimeLeft((data.exam.time_limit || 60) * 60)
      }
    } catch (e) {
      if (!silent) setLoadError(e.message)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    fetchExam()
  }, [fetchExam])

  // Countdown + 5-second background polling while waiting for scheduled start or admin "Start Now"
  useEffect(() => {
    if (!lockedUntil || hasStarted) return
    const targetMs = new Date(lockedUntil).getTime()
    const tick = () => {
      const approxNow = Date.now() + serverOffsetMsRef.current
      const diff = Math.ceil((targetMs - approxNow) / 1000)
      if (diff <= 0) {
        setLockSeconds(0)
        fetchExam({ silent: true })
      } else {
        setLockSeconds(diff)
      }
    }
    tick()
    const tickId = setInterval(tick, 1000)
    // Add slight jitter to poll interval so waiting students don't all hit the server at the exact same ms
    const pollDelay = 5000 + Math.floor(Math.random() * 2000)
    const pollId = setInterval(() => fetchExam({ silent: true }), pollDelay)
    return () => {
      clearInterval(tickId)
      clearInterval(pollId)
    }
  }, [lockedUntil, hasStarted, fetchExam])

  useEffect(() => {
    if (!cooldownUntil || receipt) return
    const tick = () => {
      const diff = Math.ceil((cooldownUntil - Date.now()) / 1000)
      if (diff <= 0) {
        setCooldownUntil(null)
        setCooldownSeconds(0)
        if (typeof window !== 'undefined') {
          localStorage.removeItem(`min_exam_cooldown_${slug}`)
        }
        fetchExam()
      } else {
        setCooldownSeconds(diff)
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [cooldownUntil, receipt, slug, fetchExam])

  const handleResize = useCallback((e) => {
    if (!isResizing) return
    const newHeight = window.innerHeight - e.clientY
    if (newHeight > 150 && newHeight < window.innerHeight * 0.8) setCalcHeight(newHeight)
  }, [isResizing])

  useEffect(() => {
    if (isResizing) {
      const stop = () => setIsResizing(false)
      window.addEventListener('mousemove', handleResize)
      window.addEventListener('mouseup', stop)
      return () => {
        window.removeEventListener('mousemove', handleResize)
        window.removeEventListener('mouseup', stop)
      }
    }
  }, [isResizing, handleResize])

  const submitExam = useCallback(async ({
    auto = false,
    securityBreach = false,
    breachReason = null,
    securityEvents = [],
  } = {}) => {
    if (submitLockRef.current || receipt) return
    submitLockRef.current = true
    lastSubmitArgsRef.current = { auto, securityBreach, breachReason, securityEvents }
    setSubmitting(true)
    setSubmitPhase('saving')
    setShowSubmitModal(false)

    const taken = startTimeMsRef.current
      ? Math.max(0, Math.floor((Date.now() - startTimeMsRef.current) / 1000))
      : 0

    if (!attemptUuidRef.current && typeof crypto !== 'undefined' && crypto.randomUUID) {
      attemptUuidRef.current = crypto.randomUUID()
    }

    const payload = JSON.stringify({
      client_submission_id: attemptUuidRef.current,
      student_name: studentName.trim(),
      grade,
      section: section.trim() || null,
      question_ids: questions.map(q => q.id),
      answers: answersRef.current,
      time_taken_seconds: taken,
      is_security_breach: securityBreach,
      breach_reason: breachReason,
      security_events: securityEvents,
      is_auto_submitted: auto,
      started_at: startedAt,
    })

    const MAX_RETRIES = 3

    try {
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          const res = await fetch(`/api/exams/${slug}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
          })
          const data = await res.json().catch(() => ({}))

          // Retry transient burst / server errors with exponential backoff + jitter
          if ((res.status === 429 && data.code !== 'COOLDOWN_ACTIVE') || res.status >= 500) {
            if (attempt < MAX_RETRIES) {
              setSubmitPhase('retrying')
              const retryAfterMs = Number(res.headers.get('Retry-After')) * 1000 || 0
              const backoffMs = Math.max(retryAfterMs, 600 * Math.pow(2, attempt)) + Math.floor(Math.random() * 500)
              await new Promise(r => setTimeout(r, backoffMs))
              continue
            }
          }

          if (!res.ok) throw new Error(data.error || 'Submission failed')

          if (typeof window !== 'undefined') {
            localStorage.removeItem(`min_exam_draft_${slug}`)
            if (data.cooldown_until) {
              localStorage.setItem(`min_exam_cooldown_${slug}`, String(data.cooldown_until))
              setCooldownUntil(data.cooldown_until)
            }
          }
          setSubmitPhase(null)
          setReceipt(data)
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {})
          }
          return
        } catch (err) {
          const isNetworkErr = err instanceof TypeError || /network|fetch/i.test(err?.message || '')
          if (isNetworkErr && attempt < MAX_RETRIES) {
            setSubmitPhase('retrying')
            const backoffMs = 700 * Math.pow(2, attempt) + Math.floor(Math.random() * 500)
            await new Promise(r => setTimeout(r, backoffMs))
            continue
          }
          throw err
        }
      }
    } catch {
      submitLockRef.current = false
      setSubmitPhase('offline')
    } finally {
      setSubmitting(false)
    }
  }, [slug, studentName, grade, section, questions, startedAt, receipt])

  const { getEvents, requestFullscreen } = useExamSecurity({
    active: hasStarted && !receipt,
    strict: exam?.strict_anti_cheat !== false,
    paused: isTourActive || showFullscreenWarning || Boolean(focusWarningReason),
    onFullscreenExit: () => setShowFullscreenWarning(true),
    onFocusWarning: (reason) => setFocusWarningReason(reason),
    onBreach: (reason, events) => {
      setShowFullscreenWarning(false)
      setFocusWarningReason(null)
      submitExam({
        auto: true,
        securityBreach: true,
        breachReason: reason,
        securityEvents: events,
      })
    },
  })

  // Countdown timer (ticks once per second without recreating interval)
  useEffect(() => {
    if (!hasStarted || receipt) return
    const timer = setInterval(() => {
      setTimeLeft(prev => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [hasStarted, receipt])

  // Auto-submit cleanly when timer reaches 0 with 0-2.5s jitter to prevent thundering-herd spikes
  useEffect(() => {
    if (hasStarted && !receipt && timeLeft === 0 && !submitLockRef.current) {
      const jitterMs = Math.floor(Math.random() * 2500)
      const t = setTimeout(() => {
        if (!submitLockRef.current) {
          submitExam({ auto: true, securityEvents: getEvents() })
        }
      }, jitterMs)
      return () => clearTimeout(t)
    }
  }, [hasStarted, receipt, timeLeft, submitExam, getEvents])

  // Prevent accidental reload/close during exam
  useEffect(() => {
    if (!hasStarted || receipt) return
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasStarted, receipt])

  // Keyboard navigation & option selection (1-4 / A-D / Left-Right)
  useEffect(() => {
    if (!hasStarted || receipt || showSubmitModal) return
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      const q = questions[currentIdx]
      if (!q) return
      const k = e.key.toUpperCase()
      if (k === '1' || k === 'A') setAnswers(prev => ({ ...prev, [q.id]: 'A' }))
      else if (k === '2' || k === 'B') setAnswers(prev => ({ ...prev, [q.id]: 'B' }))
      else if (k === '3' || k === 'C') setAnswers(prev => ({ ...prev, [q.id]: 'C' }))
      else if (k === '4' || k === 'D') setAnswers(prev => ({ ...prev, [q.id]: 'D' }))
      else if (e.key === 'ArrowRight' && currentIdx < questions.length - 1) goToQuestion(currentIdx + 1)
      else if (e.key === 'ArrowLeft' && currentIdx > 0) goToQuestion(currentIdx - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasStarted, receipt, showSubmitModal, questions, currentIdx])

  function goToQuestion(idx) {
    setCurrentIdx(idx)
    setVisitedIndices(prev => {
      const next = new Set(prev)
      next.add(idx)
      return next
    })
  }

  async function handleStartExam(e) {
    e.preventDefault()
    if (lockedUntil || questions.length === 0 || startingExam) return
    const err = validateFullName(studentName)
    if (err) {
      setNameError(err)
      return
    }
    if (!grade.trim()) return
    setNameError('')
    const cleanName = studentName.trim().replace(/\s+/g, ' ')
    setStudentName(cleanName)
    setStartingExam(true)

    let serverStartedAt = new Date().toISOString()
    try {
      const res = await fetch(`/api/exams/${slug}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_name: cleanName, grade: grade.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 429 && data.code === 'COOLDOWN_ACTIVE' && data.cooldown_until) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(`min_exam_cooldown_${slug}`, String(data.cooldown_until))
        }
        setCooldownUntil(data.cooldown_until)
        setCooldownSeconds(Math.max(1, Math.ceil((data.cooldown_until - Date.now()) / 1000)))
        setStartingExam(false)
        return
      }
      if (res.ok && data.started_at) {
        serverStartedAt = data.started_at
        if (typeof data.remaining_seconds === 'number') {
          setTimeLeft(data.remaining_seconds)
        }
      }
    } catch {
      // Non-fatal network glitch: proceed with local timer
    } finally {
      setStartingExam(false)
    }

    startTimeMsRef.current = new Date(serverStartedAt).getTime()
    setStartedAt(serverStartedAt)
    setHasStarted(true)
    if (exam?.strict_anti_cheat !== false) {
      requestFullscreen()
    }
    // Launch driver.js tour automatically on first visit
    const seen = localStorage.getItem('min_real_exam_tour_seen')
    if (!seen) {
      setTimeout(() => {
        localStorage.setItem('min_real_exam_tour_seen', '1')
        startExamTour({
          isRealExam: true,
          allowCalculator: exam?.allow_calculator !== false,
          onStart: () => setIsTourActive(true),
          onDestroy: () => setIsTourActive(false),
        })
      }, 450)
    }
  }

  const launchTour = () => {
    startExamTour({
      isRealExam: true,
      allowCalculator: exam?.allow_calculator !== false,
      onStart: () => setIsTourActive(true),
      onDestroy: () => setIsTourActive(false),
    })
  }

  const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`
  const formatWaitTime = (totalSec) => {
    const d = Math.floor(totalSec / 86400)
    const h = Math.floor((totalSec % 86400) / 3600)
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    const hms = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    return d > 0 ? `${d}d ${hms}` : hms
  }

  // ── Loading ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-5">
          <div className="w-16 h-16 border-4 border-primary/20 dark:border-white/15 rounded-full animate-spin border-t-primary dark:border-t-secondary" />
          <p className="text-sm font-bold text-auto-tertiary animate-pulse">Preparing Secure Exam Environment...</p>
        </div>
      </div>
    )
  }

  // ── Error / Closed ──
  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 pt-24 pb-16">
        <div className="card-brand rounded-[2.5rem] max-w-md w-full p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
            <Lock size={32} />
          </div>
          <h2 className="text-2xl font-black">Exam Unavailable</h2>
          <p className="text-sm text-auto-secondary">{loadError}</p>
        </div>
      </div>
    )
  }

  // ── Real Exam Receipt (NO MARKS, NO WRONG ANSWERS) ──
  if (receipt) {
    const mins = Math.floor((receipt.time_taken_seconds || 0) / 60)
    const secs = (receipt.time_taken_seconds || 0) % 60
    return (
      <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 pt-28 pb-20">
        <m.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="w-full max-w-xl space-y-5"
        >
          {(receipt.is_security_breach || receipt.is_auto_submitted) && (
            <div className={`flex items-center justify-center gap-2 py-3 px-5 rounded-2xl text-white text-xs sm:text-sm font-bold ${
              receipt.is_security_breach ? 'bg-rose-600' : 'bg-amber-500'
            }`}>
              {receipt.is_security_breach
                ? <><ShieldAlert size={16} /> Security Violation Detected — Exam Auto-Submitted</>
                : <><Clock size={16} /> Time Expired — Exam Auto-Submitted</>}
            </div>
          )}

          <div className="card-brand rounded-[2.5rem] p-8 sm:p-10 text-center space-y-6 relative overflow-hidden">
            <div className="w-20 h-20 rounded-[1.75rem] mx-auto bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 size={46} weight="fill" />
            </div>

            <div className="space-y-2">
              <h2 className="text-3xl font-black tracking-tight">Exam Submitted</h2>
              <p className="text-sm text-auto-secondary max-w-md mx-auto">
                Thank you, <span className="font-bold text-dynamic">{receipt.student_name}</span>. Your responses for <span className="font-bold text-primary dark:text-secondary">{receipt.exam_title}</span> have been securely recorded.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left">
              <div className="p-3.5 rounded-2xl bg-primary/5 dark:bg-white/5 border border-primary/10 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-auto-tertiary">Grade</p>
                <p className="text-sm font-black mt-0.5">{receipt.grade}{receipt.section ? ` (${receipt.section})` : ''}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-primary/5 dark:bg-white/5 border border-primary/10 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-auto-tertiary">Time Taken</p>
                <p className="text-sm font-black mt-0.5 tabular-nums">{mins}m {secs}s</p>
              </div>
              <div className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl bg-primary/5 dark:bg-white/5 border border-primary/10 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-auto-tertiary">Submitted At</p>
                <p className="text-xs font-bold mt-1">{new Date(receipt.submitted_at).toLocaleTimeString()}</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-primary/[0.04] dark:bg-white/5 border border-primary/10 dark:border-white/10 text-xs text-auto-secondary leading-relaxed">
              <ShieldCheck size={16} className="inline mr-1.5 text-emerald-500" weight="fill" />
              Official results and scores are evaluated by the MIN Academic Committee and will be published separately. You may now close this window.
            </div>

            <p className="text-[11px] font-mono text-auto-tertiary">
              Reference ID: {receipt.submission_id}
            </p>
          </div>
        </m.div>
      </div>
    )
  }

  // ── Post-Submission Cooldown Hold (Production Only) ──
  if (cooldownUntil && cooldownSeconds > 0 && !receipt) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12">
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-brand rounded-lg max-w-md w-full p-6 sm:p-8 text-center space-y-5 shadow-2xl border border-amber-500/25"
        >
          <div className="w-16 h-16 rounded-md bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
            <Clock size={34} weight="bold" />
          </div>
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider">
              Cooldown Active
            </span>
            <h2 className="text-2xl font-black tracking-tight text-dynamic">Attempt Temporarily On Hold</h2>
            <p className="text-xs sm:text-sm text-auto-secondary leading-relaxed">
              An exam submission was recently recorded from this browser. To keep the examination fair, please wait before starting another attempt.
            </p>
          </div>
          <div className="p-4 rounded-md bg-primary/[0.04] dark:bg-white/[0.05] border border-primary/10 dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-auto-tertiary">Time Remaining</p>
            <p className="text-3xl font-black tabular-nums text-primary dark:text-secondary mt-1">
              {formatTime(cooldownSeconds)}
            </p>
          </div>
        </m.div>
      </div>
    )
  }

  // ── Student Entry & Security Consent Screen ──
  if (!hasStarted) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 py-12 relative">
        {mounted && (
          <button
            type="button"
            onClick={toggleTheme}
            className="fixed top-5 right-5 z-40 p-2.5 rounded-2xl glass border border-primary/15 dark:border-white/15 text-primary dark:text-secondary hover:scale-105 transition-all shadow-lg"
            title={`Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {resolvedTheme === 'dark' ? <Sun size={18} weight="bold" /> : <Moon size={18} weight="bold" />}
          </button>
        )}
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-brand rounded-lg max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-primary/15 dark:border-white/15"
        >
          {/* Header */}
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 dark:bg-secondary/15 text-primary dark:text-secondary text-[11px] font-black uppercase tracking-wider">
              <ShieldCheck size={14} weight="fill" /> Official MIN Examination
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-dynamic">{exam.title}</h1>
            {exam.description && (
              <p className="text-xs sm:text-sm text-auto-secondary leading-relaxed max-w-md mx-auto">{exam.description}</p>
            )}
          </div>

          {/* Exam Specs */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-md bg-primary/[0.04] dark:bg-white/[0.05] border border-primary/10 dark:border-white/10">
              <div className="flex items-center justify-center gap-1.5 text-primary dark:text-secondary">
                <ListChecks size={15} weight="bold" />
                <span className="text-lg font-black tabular-nums">{exam.total_questions ?? questions.length}</span>
              </div>
              <p className="text-[10px] font-bold text-auto-tertiary uppercase tracking-wider mt-0.5">Questions</p>
            </div>
            <div className="p-3 rounded-md bg-primary/[0.04] dark:bg-white/[0.05] border border-primary/10 dark:border-white/10">
              <div className="flex items-center justify-center gap-1.5 text-primary dark:text-secondary">
                <Clock size={15} weight="bold" />
                <span className="text-lg font-black tabular-nums">{exam.time_limit}m</span>
              </div>
              <p className="text-[10px] font-bold text-auto-tertiary uppercase tracking-wider mt-0.5">Duration</p>
            </div>
            <div className="p-3 rounded-md bg-primary/[0.04] dark:bg-white/[0.05] border border-primary/10 dark:border-white/10">
              <div className="flex items-center justify-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck size={15} weight="fill" />
                <span className="text-base font-black">
                  {exam.strict_anti_cheat ? 'Strict' : 'Standard'}
                </span>
              </div>
              <p className="text-[10px] font-bold text-auto-tertiary uppercase tracking-wider mt-0.5">Proctoring</p>
            </div>
          </div>

          {/* Student Registration Form */}
          <form onSubmit={handleStartExam} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-auto-secondary flex items-center gap-1.5">
                <User size={13} weight="bold" /> Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={studentName}
                onChange={e => {
                  setStudentName(e.target.value)
                  if (nameError) setNameError('')
                }}
                placeholder="e.g. Ram Sharma"
                className={`w-full h-11 px-3.5 rounded-md border bg-white/80 dark:bg-white/[0.06] text-sm font-medium placeholder:text-auto-tertiary/60 focus:outline-none focus:ring-2 transition-all ${
                  nameError
                    ? 'border-rose-500 focus:ring-rose-500/30 focus:border-rose-500'
                    : 'border-primary/15 dark:border-white/15 focus:ring-primary/30 dark:focus:ring-secondary/30 focus:border-primary dark:focus:border-secondary'
                }`}
              />
              {nameError && (
                <p className="text-[11px] font-bold text-rose-500 dark:text-rose-400 pl-0.5">{nameError}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-auto-secondary flex items-center gap-1.5">
                  <GraduationCap size={13} weight="bold" /> Grade <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    required
                    value={grade}
                    onChange={e => setGrade(e.target.value)}
                    className="w-full h-11 pl-3.5 pr-9 rounded-md border border-primary/15 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] text-sm font-medium appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30 dark:focus:ring-secondary/30 focus:border-primary dark:focus:border-secondary transition-all"
                  >
                    <option value="" className="bg-white dark:bg-primary-dark text-dynamic">Select Grade</option>
                    {GRADES.map(g => (
                      <option key={g} value={g} className="bg-white dark:bg-primary-dark text-dynamic">{g}</option>
                    ))}
                  </select>
                  <CaretDown size={14} weight="bold" className="absolute right-3 top-1/2 -translate-y-1/2 text-auto-tertiary pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-auto-secondary flex items-center gap-1.5">
                  <IdentificationBadge size={13} weight="bold" /> Section <span className="text-[11px] opacity-60 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={section}
                  onChange={e => setSection(e.target.value)}
                  placeholder="e.g. A1, B, Everest"
                  className="w-full h-11 px-3.5 rounded-md border border-primary/15 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] text-sm font-medium placeholder:text-auto-tertiary/60 focus:outline-none focus:ring-2 focus:ring-primary/30 dark:focus:ring-secondary/30 focus:border-primary dark:focus:border-secondary transition-all"
                />
              </div>
            </div>

            {exam.strict_anti_cheat && (
              <div className="p-4 rounded-md bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                <p className="font-black flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                  <Zap size={14} weight="fill" /> Anti-Cheat Security Rules
                </p>
                <ul className="space-y-1 text-[11px] leading-relaxed opacity-90 pl-1">
                  <li className="flex items-start gap-2">
                    <span className="text-amber-500 mt-0.5">•</span>
                    <span>Fullscreen mode will start automatically when you begin.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-amber-500 mt-0.5">•</span>
                    <span>Switching tabs, minimizing, or exiting fullscreen auto-submits your exam.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-amber-500 mt-0.5">•</span>
                    <span>Copy, paste, right-click, and developer shortcuts are disabled.</span>
                  </li>
                </ul>
              </div>
            )}

            {lockedUntil && (
              <div className="p-4 rounded-md bg-primary/10 dark:bg-secondary/15 border border-primary/20 dark:border-secondary/25 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-primary dark:text-secondary flex items-center gap-1.5">
                    <Clock size={14} weight="bold" /> Waiting for Exam to Start
                  </span>
                  <span className="font-mono font-black text-sm tabular-nums text-primary dark:text-secondary">
                    {formatWaitTime(lockSeconds)}
                  </span>
                </div>
                <p className="text-[11px] text-auto-secondary leading-relaxed">
                  You can fill in your details above now. You will be able to start the exam when the start time ({new Date(lockedUntil).toLocaleString()}) is reached or when the exam administrator starts it.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={Boolean(lockedUntil) || questions.length === 0 || startingExam}
              className="w-full h-12 rounded-md bg-primary hover:bg-primary/90 text-white dark:bg-secondary dark:hover:bg-secondary/90 dark:text-primary-dark font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-primary/20 dark:shadow-secondary/15 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              {lockedUntil ? (
                <>
                  <Lock size={16} weight="bold" />
                  <span>Waiting for Exam to Start...</span>
                </>
              ) : startingExam ? (
                <span>Starting Exam...</span>
              ) : (
                <>
                  <span>Start Real Exam</span>
                  <ArrowRight size={16} weight="bold" />
                </>
              )}
            </button>
          </form>
        </m.div>
      </div>
    )
  }

  // ── Active Exam Interface ──
  const currentQ = questions[currentIdx]
  const answeredCount = Object.keys(answers).length
  const skippedCount = questions.filter((q, i) => !answers[q.id] && visitedIndices.has(i) && i !== currentIdx).length

  const getTileStatusClass = (q, i) => {
    if (currentIdx === i) {
      return 'bg-primary text-white border-primary shadow-lg scale-105 ring-2 ring-primary/30 dark:bg-secondary dark:text-primary-dark dark:border-secondary dark:ring-secondary/30'
    }
    if (answers[q.id]) {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
    }
    if (visitedIndices.has(i)) {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
    }
    return 'bg-white/60 dark:bg-white/5 border-primary/15 dark:border-white/15 text-auto-tertiary hover:border-primary/40'
  }

  return (
    <div className="min-h-screen flex flex-col select-none print:hidden">
      {/* Image zoom modal */}
      <AnimatePresence>
        {zoomedImage && (
          <m.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] bg-black/90 flex items-center justify-center p-6"
            onClick={() => setZoomedImage(null)}
          >
            <img src={zoomedImage} alt="Zoomed diagram" className="max-w-full max-h-full rounded-2xl object-contain" />
            <button className="absolute top-6 right-6 p-2 bg-white/10 rounded-xl text-white hover:bg-white/20">
              <X size={20} />
            </button>
          </m.div>
        )}
      </AnimatePresence>

      {showSubmitModal && (
        <SubmitModal
          questions={questions}
          answers={answers}
          submitting={submitting}
          onConfirm={() => submitExam({ auto: false, securityEvents: getEvents() })}
          onCancel={() => setShowSubmitModal(false)}
        />
      )}

      <FullscreenExitWarningModal
        open={showFullscreenWarning}
        onReturnToFullscreen={async () => {
          setShowFullscreenWarning(false)
          await requestFullscreen()
        }}
        onConfirmExit={() => {
          setShowFullscreenWarning(false)
          submitExam({ auto: false, securityEvents: getEvents() })
        }}
      />

      {focusWarningReason && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[350] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="bg-white dark:bg-primary-dark border border-amber-500/30 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-center">
            <div className="w-16 h-16 rounded-2xl mx-auto bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <AlertTriangle size={34} weight="fill" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider">
                Warning 1 of 1
              </span>
              <h3 className="text-xl font-black tracking-tight text-dynamic">
                Stay on the Exam Window
              </h3>
              <p className="text-xs sm:text-sm text-auto-secondary leading-relaxed">
                Your exam window briefly lost focus (for example, an accidental click, notification, or tab switch).
                This is your <strong>only warning</strong> — leaving the exam window again will automatically submit your exam.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setFocusWarningReason(null)
                await requestFullscreen()
              }}
              className="w-full h-11 rounded-md bg-primary hover:bg-primary/90 text-white dark:bg-secondary dark:hover:bg-secondary/90 dark:text-primary-dark font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              Return to Exam &amp; Continue
            </button>
          </div>
        </div>,
        document.body
      )}

      {submitPhase && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="bg-white dark:bg-primary-dark rounded-3xl p-7 sm:p-9 max-w-md w-full border border-primary/15 dark:border-white/15 shadow-2xl text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-primary/10 dark:bg-secondary/15 text-primary dark:text-secondary">
              {submitPhase === 'offline' ? <ShieldCheck size={34} weight="fill" /> : <Send size={32} weight="fill" className="animate-pulse" />}
            </div>
            {submitPhase === 'saving' && (
              <>
                <h3 className="text-xl font-black tracking-tight">Saving Your Exam...</h3>
                <p className="text-sm text-auto-secondary leading-relaxed">
                  Please wait a moment and do not close this tab. Your answers are safely stored.
                </p>
              </>
            )}
            {submitPhase === 'retrying' && (
              <>
                <h3 className="text-xl font-black tracking-tight">Almost Done — Finishing Submission...</h3>
                <p className="text-sm text-auto-secondary leading-relaxed">
                  Many students are submitting right now. Your answers are safe and we are automatically completing your submission.
                </p>
              </>
            )}
            {submitPhase === 'offline' && (
              <>
                <h3 className="text-xl font-black tracking-tight">Your Answers Are Safe</h3>
                <p className="text-sm text-auto-secondary leading-relaxed">
                  We could not reach the server due to a brief network interruption, but all of your answers are safely saved on this device. Please check your internet connection and tap below.
                </p>
                <button
                  onClick={() => submitExam(lastSubmitArgsRef.current)}
                  className="btn-brand w-full"
                >
                  <Send size={16} weight="bold" /> Retry Submit
                </button>
              </>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Navigator Drawer */}
      <AnimatePresence>
        {showNavigator && (
          <m.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
            onClick={() => setShowNavigator(false)}
          >
            <m.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              className="absolute bottom-0 left-0 right-0 bg-white dark:bg-primary-dark border-t border-primary/10 dark:border-white/15 rounded-t-[2.5rem] p-6 max-h-[75vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h4 className="text-lg font-black">Question Navigator</h4>
                <button onClick={() => setShowNavigator(false)} className="p-2 rounded-xl bg-primary/5 dark:bg-white/10">
                  <X size={20} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-5 text-xs font-bold">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />Attempted ({answeredCount})</div>
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" />Skipped ({skippedCount})</div>
                <div className="flex items-center gap-2 text-auto-tertiary"><span className="w-2.5 h-2.5 rounded-full bg-primary/20 dark:bg-white/20" />Unattempted</div>
                <div className="flex items-center gap-2 text-primary dark:text-secondary"><span className="w-2.5 h-2.5 rounded-full bg-primary dark:bg-secondary" />Current</div>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
                {questions.map((q, i) => (
                  <button
                    key={q.id}
                    onClick={() => { goToQuestion(i); setShowNavigator(false) }}
                    className={`h-11 rounded-xl text-xs font-black transition-all border flex items-center justify-center ${getTileStatusClass(q, i)}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      {/* ── Floating HUD ── */}
      <div className="fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 w-[95%] max-w-3xl z-30 bg-white/90 dark:bg-primary-dark/90 backdrop-blur-xl border border-primary/15 dark:border-white/15 shadow-xl rounded-full px-4 h-14 flex items-center gap-2.5 md:gap-4">
        <div data-tour="exam-progress" className="flex items-center gap-3 flex-1 min-w-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-auto-tertiary truncate max-w-[110px] sm:max-w-[180px]">
              {exam.title}
            </p>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">{answeredCount}</span>
              <span className="text-[10px] font-bold text-auto-tertiary">Done</span>
              <span className="text-auto-tertiary opacity-40">•</span>
              <span className="font-black text-amber-600 dark:text-amber-300 tabular-nums">{questions.length - answeredCount}</span>
              <span className="text-[10px] font-bold text-auto-tertiary">Left</span>
            </div>
          </div>
          <div className="flex-1 h-2 bg-primary/10 dark:bg-white/10 rounded-full overflow-hidden hidden sm:block">
            <m.div
              animate={{ width: `${(answeredCount / questions.length) * 100}%` }}
              className="h-full bg-gradient-to-r from-primary to-emerald-500 dark:from-secondary dark:to-emerald-400 rounded-full"
            />
          </div>
        </div>

        {/* Timer */}
        <div
          data-tour="exam-timer"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-black tabular-nums shrink-0 ${
            timeLeft < 120
              ? 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-300 animate-pulse'
              : 'bg-primary/5 dark:bg-white/5 border-primary/15 dark:border-white/15 text-dynamic'
          }`}
          title="Remaining Time"
        >
          <Clock size={14} weight="bold" /> {formatTime(timeLeft)}
        </div>

        <div className="h-5 w-px bg-primary/15 dark:bg-white/15 shrink-0" />

        {exam.allow_calculator && (
          <button
            data-tour="exam-calculator"
            onClick={() => setShowCalculator(prev => !prev)}
            className={`p-2 rounded-xl transition-all shrink-0 ${
              showCalculator
                ? 'bg-primary text-white shadow-lg dark:bg-secondary dark:text-primary-dark'
                : 'hover:bg-primary/10 text-primary dark:text-secondary dark:hover:bg-white/10'
            }`}
            title="Toggle Calculator"
          >
            <Calculator size={18} />
          </button>
        )}

        <button
          onClick={launchTour}
          className="p-2 rounded-xl hover:bg-primary/10 text-primary dark:text-secondary dark:hover:bg-white/10 transition-all shrink-0"
          title="Exam Interface Guide"
        >
          <Question size={18} weight="bold" />
        </button>

        {mounted && (
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl hover:bg-primary/10 text-primary dark:text-secondary dark:hover:bg-white/10 transition-all shrink-0"
            title={`Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {resolvedTheme === 'dark' ? <Sun size={18} weight="bold" /> : <Moon size={18} weight="bold" />}
          </button>
        )}

        <button
          onClick={() => setShowNavigator(true)}
          className="lg:hidden p-2 rounded-xl bg-primary/5 dark:bg-white/5 border border-primary/15 dark:border-white/15 relative shrink-0"
          title="Open Navigator"
        >
          <Grid3X3 size={18} />
        </button>
      </div>

      {/* ── Main Exam Area ── */}
      <div
        className={`flex-1 container mx-auto px-4 py-6 mt-20 flex transition-all duration-300 ${
          showCalculator && calcPosition === 'side'
            ? 'flex-col lg:flex-row max-w-[1600px] w-full gap-6 lg:gap-8'
            : 'flex-col max-w-7xl gap-6'
        }`}
        style={showCalculator && calcPosition === 'bottom' ? { paddingBottom: calcHeight } : undefined}
      >
        {/* Side Calculator */}
        <AnimatePresence>
          {showCalculator && calcPosition === 'side' && exam.allow_calculator && (
            <m.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: '40%', opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="hidden lg:flex flex-col h-[calc(100vh-140px)] sticky top-24 bg-white dark:bg-primary-dark border border-primary/15 dark:border-white/15 rounded-[2rem] overflow-hidden shadow-2xl shrink-0"
            >
              <div className="p-3 bg-primary/[0.03] dark:bg-white/5 border-b border-primary/10 dark:border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-2 text-primary dark:text-secondary">
                  <Calculator size={14} /> Desmos Scientific Calculator
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setCalcPosition('bottom')} className="p-1.5 hover:bg-primary/10 dark:hover:bg-white/10 rounded-lg text-auto-tertiary" title="Dock Bottom">
                    <Layout size={14} />
                  </button>
                  <button onClick={() => setShowCalculator(false)} className="p-1.5 hover:bg-rose-500/10 rounded-lg text-auto-tertiary hover:text-rose-500">
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="flex-1 bg-white">
                <DesmosCalculator />
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* Questions + Sidebar */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Card */}
          <div className="lg:col-span-8 space-y-5">
            <AnimatePresence mode="wait">
              <m.div
                key={currentQ.id}
                data-tour="exam-question-card"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
                className="card-brand rounded-[2rem] p-6 sm:p-8 space-y-6 shadow-lg"
              >
                <div className="flex items-center justify-between gap-4 border-b border-primary/10 dark:border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="px-3.5 py-1.5 rounded-xl bg-primary text-white dark:bg-secondary dark:text-primary-dark text-xs font-black">
                      Question {currentIdx + 1} of {questions.length}
                    </span>
                    <span className="text-xs font-bold text-auto-tertiary">
                      {currentQ.marks || 1} mark{(currentQ.marks || 1) > 1 ? 's' : ''}
                    </span>
                  </div>
                  {answers[currentQ.id] && (
                    <button
                      onClick={() => setAnswers(prev => {
                        const copy = { ...prev }
                        delete copy[currentQ.id]
                        return copy
                      })}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-auto-tertiary hover:text-rose-500 transition-colors"
                    >
                      <Eraser size={14} /> Clear Choice
                    </button>
                  )}
                </div>

                <div className="text-base sm:text-lg font-medium leading-relaxed text-dynamic">
                  <MathText text={currentQ.question_text} />
                </div>

                {currentQ.image_url && (
                  <div className="relative group inline-block">
                    <img
                      src={currentQ.image_url}
                      alt="Question diagram"
                      onClick={() => setZoomedImage(currentQ.image_url)}
                      className="max-h-72 rounded-2xl border border-primary/15 dark:border-white/15 cursor-zoom-in object-contain bg-white p-3 shadow-sm"
                    />
                    <span className="absolute bottom-3 right-3 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      <MagnifyingGlassPlus size={14} />
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 pt-2">
                  {['A', 'B', 'C', 'D'].map(opt => {
                    const optText = currentQ[`option_${opt.toLowerCase()}`]
                    const isSelected = answers[currentQ.id] === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers(prev => ({ ...prev, [currentQ.id]: opt }))}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3.5 group ${
                          isSelected
                            ? 'bg-primary text-white border-primary shadow-md dark:bg-secondary dark:text-primary-dark dark:border-secondary'
                            : 'bg-white/60 dark:bg-white/[0.03] border-primary/15 dark:border-white/10 hover:border-primary/40 dark:hover:border-secondary/40'
                        }`}
                      >
                        <span className={`w-8 h-8 rounded-xl text-xs font-black flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-white/20 text-white dark:bg-primary-dark/20 dark:text-primary-dark'
                            : 'bg-primary/10 text-primary dark:bg-white/10 dark:text-secondary'
                        }`}>
                          {opt}
                        </span>
                        <span className="text-sm sm:text-base font-medium pt-1">
                          <MathText text={optText} />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </m.div>
            </AnimatePresence>

            {/* Prev / Next Controls */}
            <div className="flex items-center justify-between gap-4">
              <button
                onClick={() => goToQuestion(Math.max(0, currentIdx - 1))}
                disabled={currentIdx === 0}
                className="btn-brand-outline px-5 py-3 text-sm disabled:opacity-40"
              >
                <ChevronLeft size={16} weight="bold" /> Previous
              </button>

              {currentIdx < questions.length - 1 ? (
                <button
                  onClick={() => goToQuestion(currentIdx + 1)}
                  className="btn-brand px-6 py-3 text-sm"
                >
                  Next Question <ChevronRight size={16} weight="bold" />
                </button>
              ) : (
                <button
                  onClick={() => setShowSubmitModal(true)}
                  className="btn-brand px-6 py-3 text-sm"
                >
                  <Send size={16} weight="bold" /> Finish &amp; Submit
                </button>
              )}
            </div>

            <p className="hidden sm:flex items-center justify-center gap-3 text-[11px] font-semibold text-auto-tertiary pt-1">
              <span>Shortcuts: <kbd className="px-1.5 py-0.5 rounded bg-primary/10 dark:bg-white/10 font-mono text-[10px]">1-4</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-primary/10 dark:bg-white/10 font-mono text-[10px]">A-D</kbd> to answer</span>
              <span>•</span>
              <span><kbd className="px-1.5 py-0.5 rounded bg-primary/10 dark:bg-white/10 font-mono text-[10px]">←</kbd> <kbd className="px-1.5 py-0.5 rounded bg-primary/10 dark:bg-white/10 font-mono text-[10px]">→</kbd> to navigate</span>
            </p>
          </div>

          {/* Desktop Question Navigator Sidebar */}
          <div data-tour="exam-navigator" className="hidden lg:block lg:col-span-4 card-brand rounded-[2rem] p-6 space-y-5 sticky top-24">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">Question Navigator</h4>
              <span className="text-xs font-bold text-auto-tertiary">{answeredCount}/{questions.length}</span>
            </div>

            {/* Color Legend with data-tour targets */}
            <div className="grid grid-cols-2 gap-2.5 text-[11px] font-bold p-3 rounded-2xl bg-primary/[0.03] dark:bg-white/[0.03] border border-primary/10 dark:border-white/10">
              <div data-tour="legend-attempted" className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <span className="w-3 h-3 rounded-md bg-emerald-500/25 border border-emerald-500/50 shrink-0" />
                Attempted
              </div>
              <div data-tour="legend-skipped" className="flex items-center gap-2 text-amber-600 dark:text-amber-300">
                <span className="w-3 h-3 rounded-md bg-amber-500/25 border border-amber-500/50 shrink-0" />
                Skipped
              </div>
              <div data-tour="legend-unattempted" className="flex items-center gap-2 text-auto-tertiary">
                <span className="w-3 h-3 rounded-md bg-white/60 dark:bg-white/10 border border-primary/20 dark:border-white/20 shrink-0" />
                Unattempted
              </div>
              <div data-tour="legend-current" className="flex items-center gap-2 text-primary dark:text-secondary">
                <span className="w-3 h-3 rounded-md bg-primary dark:bg-secondary shrink-0" />
                Current
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {questions.map((q, i) => (
                <button
                  key={q.id}
                  onClick={() => goToQuestion(i)}
                  className={`h-11 rounded-xl text-xs font-black transition-all border flex items-center justify-center ${getTileStatusClass(q, i)}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <button
              data-tour="exam-submit"
              onClick={() => setShowSubmitModal(true)}
              className="btn-brand w-full py-3 text-sm"
            >
              <Send size={16} weight="bold" /> Submit Exam
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Docked Calculator */}
      <AnimatePresence>
        {showCalculator && calcPosition === 'bottom' && exam.allow_calculator && (
          <m.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            style={{ height: calcHeight }}
            className="fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-primary-dark border-t border-primary/15 dark:border-white/15 shadow-2xl flex flex-col"
          >
            <div
              onMouseDown={() => setIsResizing(true)}
              className="h-2 bg-primary/10 hover:bg-primary/30 cursor-ns-resize transition-colors"
            />
            <div className="px-4 py-2 bg-primary/[0.03] dark:bg-white/5 border-b border-primary/10 dark:border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-2 text-primary dark:text-secondary">
                <Calculator size={14} /> Desmos Scientific Calculator
              </span>
              <div className="flex items-center gap-1">
                <button onClick={() => setCalcPosition('side')} className="hidden lg:block p-1.5 hover:bg-primary/10 rounded-lg text-auto-tertiary" title="Dock Side">
                  <Layout size={14} />
                </button>
                <button onClick={() => setShowCalculator(false)} className="p-1.5 hover:bg-rose-500/10 rounded-lg text-auto-tertiary hover:text-rose-500">
                  <X size={14} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-white">
              <DesmosCalculator />
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

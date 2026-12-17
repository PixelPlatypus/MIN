'use client'
import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import * as XLSX from 'xlsx'
import {
  Plus, Trash, PencilSimple, Copy, Check, ArrowSquareOut,
  FileXls, FileCode, Users, Clock, ShieldCheck, EyeSlash,
  Shuffle, ListChecks, X, Warning, Calculator, CheckCircle,
  MagnifyingGlass, Lock, LockOpen, Play, CalendarBlank, Trophy, ChartBar
} from '@phosphor-icons/react'
import { slugify } from '@/lib/slugify'
import ExamAnalytics from '@/components/admin/ExamAnalytics'

function toLocalDateTimeInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toLocalDateKey(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function ExamManager() {
  const [exams, setExams] = useState([])
  const [sets, setSets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Modal states
  const [showFormModal, setShowFormModal] = useState(false)
  const [editingExam, setEditingExam] = useState(null)
  const [saving, setSaving] = useState(false)

  // Results drawer/modal state
  const [resultsExam, setResultsExam] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [loadingResults, setLoadingResults] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [dateFilter, setDateFilter] = useState('ALL')
  const [clearingData, setClearingData] = useState(false)
  const [resultsTab, setResultsTab] = useState('summary')

  // Overall leaderboard modal state
  const [showOverallModal, setShowOverallModal] = useState(false)
  const [overallSubmissions, setOverallSubmissions] = useState([])
  const [loadingOverall, setLoadingOverall] = useState(false)

  // Copy feedback
  const [copiedId, setCopiedId] = useState(null)

  // Form state
  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    time_limit: 60,
    mode: 'single_set',
    source_set_ids: [],
    question_count: 15,
    shuffle_questions: true,
    allow_calculator: true,
    strict_anti_cheat: true,
    is_active: true,
    starts_at: '',
  })
  const [slugTouched, setSlugTouched] = useState(false)
  const [overrideTimeLimit, setOverrideTimeLimit] = useState(false)

  const computeDefaultTime = useCallback((mode, selectedIds, qCount, allSets) => {
    const picked = allSets.filter(s => selectedIds.includes(s.id))
    if (picked.length === 0) return 60
    if (mode === 'single_set') {
      return picked[0].time_limit || 60
    }
    const totalQs = picked.reduce((acc, s) => acc + (s.practice_questions?.[0]?.count || 0), 0)
    const totalTime = picked.reduce((acc, s) => acc + (s.time_limit || 60), 0)
    if (picked.length === 1 && qCount >= totalQs) {
      return picked[0].time_limit || 60
    }
    if (totalQs > 0 && qCount > 0) {
      return Math.max(1, Math.round((totalTime / totalQs) * qCount))
    }
    return picked[0].time_limit || 60
  }, [])

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [examsRes, setsRes] = await Promise.all([
        fetch('/api/admin/exams'),
        fetch('/api/practice/sets?show_all=true'),
      ])
      if (!examsRes.ok) {
        const errData = await examsRes.json().catch(() => ({}))
        throw new Error(errData.error || 'Failed to load exams')
      }
      const examsData = await examsRes.json()
      const setsData = setsRes.ok ? await setsRes.json() : []
      setExams(Array.isArray(examsData) ? examsData : [])
      setSets(Array.isArray(setsData) ? setsData : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!showFormModal || overrideTimeLimit) return
    const nextTime = computeDefaultTime(form.mode, form.source_set_ids, form.question_count, sets)
    setForm(prev => (prev.time_limit === nextTime ? prev : { ...prev, time_limit: nextTime }))
  }, [showFormModal, overrideTimeLimit, form.mode, form.source_set_ids, form.question_count, sets, computeDefaultTime])

  function openCreateModal() {
    setEditingExam(null)
    setSlugTouched(false)
    setOverrideTimeLimit(false)
    const initialSetIds = sets[0]?.id ? [sets[0].id] : []
    setForm({
      title: '',
      slug: '',
      description: '',
      time_limit: sets[0]?.time_limit || 60,
      mode: 'single_set',
      source_set_ids: initialSetIds,
      question_count: 15,
      shuffle_questions: true,
      allow_calculator: true,
      strict_anti_cheat: true,
      is_active: true,
      starts_at: '',
    })
    setShowFormModal(true)
  }

  function openEditModal(exam) {
    setEditingExam(exam)
    setSlugTouched(true)
    const examMode = exam.mode || 'single_set'
    const examSetIds = Array.isArray(exam.source_set_ids) ? exam.source_set_ids : []
    const examQCount = exam.question_count || 15
    const defaultTime = computeDefaultTime(examMode, examSetIds, examQCount, sets)
    setOverrideTimeLimit(Boolean(exam.time_limit && exam.time_limit !== defaultTime))
    setForm({
      title: exam.title || '',
      slug: exam.slug || '',
      description: exam.description || '',
      time_limit: exam.time_limit || defaultTime,
      mode: examMode,
      source_set_ids: examSetIds,
      question_count: examQCount,
      shuffle_questions: exam.shuffle_questions !== false,
      allow_calculator: exam.allow_calculator !== false,
      strict_anti_cheat: exam.strict_anti_cheat !== false,
      is_active: exam.is_active !== false,
      starts_at: toLocalDateTimeInput(exam.starts_at),
    })
    setShowFormModal(true)
  }

  async function handleSaveExam(e) {
    e.preventDefault()
    if (!form.title.trim()) return alert('Please enter an exam title.')
    if (!form.source_set_ids.length) return alert('Please select at least one practice set.')

    setSaving(true)
    try {
      const method = editingExam ? 'PATCH' : 'POST'
      const normalizedStartsAt = form.starts_at ? new Date(form.starts_at).toISOString() : null
      const bodyData = { ...form, starts_at: normalizedStartsAt }
      const payload = editingExam ? { id: editingExam.id, ...bodyData } : bodyData
      const res = await fetch('/api/admin/exams', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save exam')
      setShowFormModal(false)
      await fetchData()
    } catch (err) {
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteExam(exam) {
    if (!window.confirm(`Delete "${exam.title}" and all its student submissions? This cannot be undone.`)) return
    try {
      const res = await fetch(`/api/admin/exams?id=${exam.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete exam')
      await fetchData()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleToggleActive(exam) {
    try {
      const res = await fetch('/api/admin/exams', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: exam.id, is_active: !exam.is_active }),
      })
      if (!res.ok) throw new Error('Failed to update status')
      await fetchData()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleStartExamNow(exam) {
    try {
      const res = await fetch('/api/admin/exams', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: exam.id, starts_at: null, is_active: true }),
      })
      if (!res.ok) throw new Error('Failed to start exam')
      await fetchData()
    } catch (err) {
      alert(err.message)
    }
  }

  function copyLink(exam) {
    const url = `${window.location.origin}/exam/${exam.slug}`
    navigator.clipboard.writeText(url)
    setCopiedId(exam.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  async function openResults(exam) {
    setResultsExam(exam)
    setResultsTab('summary')
    setSearchQuery('')
    setDateFilter('ALL')
    setLoadingResults(true)
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}/submissions`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load submissions')
      setSubmissions(data.submissions || [])
    } catch (err) {
      alert(err.message)
      setResultsExam(null)
    } finally {
      setLoadingResults(false)
    }
  }

  async function openOverallLeaderboard() {
    setShowOverallModal(true)
    setLoadingOverall(true)
    try {
      const res = await fetch('/api/admin/exams/leaderboard')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load overall leaderboard')
      setOverallSubmissions(data.submissions || [])
    } catch (err) {
      alert(err.message)
      setShowOverallModal(false)
    } finally {
      setLoadingOverall(false)
    }
  }

  async function handleDeleteSubmission(subId) {
    if (!resultsExam || !window.confirm('Delete this submission from the database?')) return
    try {
      const res = await fetch(`/api/admin/exams/${resultsExam.id}/submissions?submission_id=${subId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to delete submission')
      setSubmissions(prev => prev.filter(s => s.id !== subId))
      fetchData()
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleClearExamData() {
    if (!resultsExam || dateFilteredSubmissions.length === 0) return
    const isFilteredByDate = dateFilter !== 'ALL'
    const confirmMsg = isFilteredByDate
      ? `Permanently delete all ${dateFilteredSubmissions.length} submission(s) from ${dateFilter} in the database? This cannot be undone.`
      : `Permanently clear ALL ${submissions.length} submission record(s) for "${resultsExam.title}" from the database? This cannot be undone.`
    if (!window.confirm(confirmMsg)) return

    setClearingData(true)
    try {
      const url = isFilteredByDate
        ? `/api/admin/exams/${resultsExam.id}/submissions?ids=${encodeURIComponent(dateFilteredSubmissions.map(s => s.id).join(','))}`
        : `/api/admin/exams/${resultsExam.id}/submissions`
      const res = await fetch(url, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to clear exam data')

      if (isFilteredByDate) {
        const deletedIds = new Set(dateFilteredSubmissions.map(s => s.id))
        setSubmissions(prev => prev.filter(s => !deletedIds.has(s.id)))
        setDateFilter('ALL')
      } else {
        setSubmissions([])
      }
      fetchData()
    } catch (err) {
      alert(err.message)
    } finally {
      setClearingData(false)
    }
  }

  function exportJSON() {
    if (!resultsExam) return
    const targetList = dateFilteredSubmissions
    const payload = {
      exam: {
        id: resultsExam.id,
        title: resultsExam.title,
        slug: resultsExam.slug,
        mode: resultsExam.mode,
        time_limit_minutes: resultsExam.time_limit,
        date_filter: dateFilter,
        exported_at: new Date().toISOString(),
      },
      total_submissions: targetList.length,
      submissions: targetList.map(s => ({
        id: s.id,
        student_name: s.student_name,
        grade: s.grade,
        section: s.section || '',
        score: s.score,
        total_marks: s.total_marks,
        percentage: s.total_marks > 0 ? Math.round((s.score / s.total_marks) * 10000) / 100 : 0,
        correct_count: s.correct_count,
        wrong_count: s.wrong_count,
        unanswered_count: s.unanswered_count,
        time_taken_seconds: s.time_taken_seconds,
        is_security_breach: s.is_security_breach,
        breach_reason: s.breach_reason || null,
        is_auto_submitted: s.is_auto_submitted,
        security_events: s.security_events || [],
        answers: s.answers,
        started_at: s.started_at,
        submitted_at: s.submitted_at,
      })),
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const suffix = dateFilter !== 'ALL' ? `-${dateFilter}` : ''
    a.download = `${resultsExam.slug}${suffix}-results.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function exportExcel() {
    if (!resultsExam) return
    const targetList = dateFilteredSubmissions
    const rows = targetList.map((s, idx) => ({
      '#': idx + 1,
      'Student Name': s.student_name,
      'Grade': s.grade,
      'Section': s.section || '-',
      'Score': s.score,
      'Total Marks': s.total_marks,
      'Percentage (%)': s.total_marks > 0 ? Number(((s.score / s.total_marks) * 100).toFixed(2)) : 0,
      'Correct': s.correct_count,
      'Wrong': s.wrong_count,
      'Unanswered': s.unanswered_count,
      'Time Taken (sec)': s.time_taken_seconds,
      'Time Taken (mm:ss)': `${Math.floor(s.time_taken_seconds / 60)}:${String(s.time_taken_seconds % 60).padStart(2, '0')}`,
      'Security Breach': s.is_security_breach ? 'YES' : 'NO',
      'Breach Reason': s.breach_reason || '-',
      'Auto Submitted': s.is_auto_submitted ? 'YES' : 'NO',
      'Submitted At': new Date(s.submitted_at).toLocaleString(),
      'Answers JSON': JSON.stringify(s.answers || {}),
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = [
      { wch: 5 }, { wch: 24 }, { wch: 10 }, { wch: 10 },
      { wch: 8 }, { wch: 12 }, { wch: 15 }, { wch: 9 },
      { wch: 9 }, { wch: 12 }, { wch: 16 }, { wch: 16 },
      { wch: 15 }, { wch: 28 }, { wch: 14 }, { wch: 22 }, { wch: 36 }
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Exam Results')

    // Summary sheet
    const avgScore = targetList.length > 0
      ? (targetList.reduce((acc, s) => acc + s.score, 0) / targetList.length).toFixed(2)
      : 0
    const highestScore = targetList.length > 0 ? Math.max(...targetList.map(s => s.score)) : 0
    const breachCount = targetList.filter(s => s.is_security_breach).length

    const summaryRows = [
      { Metric: 'Exam Title', Value: resultsExam.title },
      { Metric: 'Exam Slug', Value: resultsExam.slug },
      { Metric: 'Date Filter', Value: dateFilter === 'ALL' ? 'All Dates' : dateFilter },
      { Metric: 'Mode', Value: resultsExam.mode === 'mixed' ? `Mixed (${resultsExam.question_count} Qs)` : 'Single Set' },
      { Metric: 'Time Limit (mins)', Value: resultsExam.time_limit },
      { Metric: 'Total Submissions', Value: targetList.length },
      { Metric: 'Average Score', Value: avgScore },
      { Metric: 'Highest Score', Value: highestScore },
      { Metric: 'Security Breaches', Value: breachCount },
      { Metric: 'Exported At', Value: new Date().toLocaleString() },
    ]
    const summaryWs = XLSX.utils.json_to_sheet(summaryRows)
    summaryWs['!cols'] = [{ wch: 22 }, { wch: 40 }]
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary')

    const suffix = dateFilter !== 'ALL' ? `-${dateFilter}` : ''
    XLSX.writeFile(wb, `${resultsExam.slug}${suffix}-results.xlsx`)
  }

  function toggleSetInForm(setId) {
    if (form.mode === 'single_set') {
      setForm(prev => ({ ...prev, source_set_ids: [setId] }))
    } else {
      setForm(prev => {
        const exists = prev.source_set_ids.includes(setId)
        return {
          ...prev,
          source_set_ids: exists
            ? prev.source_set_ids.filter(id => id !== setId)
            : [...prev.source_set_ids, setId],
        }
      })
    }
  }

  const totalAvailableInSelected = sets
    .filter(s => form.source_set_ids.includes(s.id))
    .reduce((acc, s) => acc + (s.practice_questions?.[0]?.count || 0), 0)

  const defaultTimeForSelected = computeDefaultTime(
    form.mode,
    form.source_set_ids,
    form.question_count,
    sets
  )

  const availableDates = (() => {
    const counts = new Map()
    submissions.forEach(s => {
      const key = toLocalDateKey(s.submitted_at)
      if (key) counts.set(key, (counts.get(key) || 0) + 1)
    })
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, count]) => ({ date, count }))
  })()

  const dateFilteredSubmissions = dateFilter === 'ALL'
    ? submissions
    : submissions.filter(s => toLocalDateKey(s.submitted_at) === dateFilter)

  const filteredSubmissions = dateFilteredSubmissions.filter(s => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      s.student_name?.toLowerCase().includes(q) ||
      s.grade?.toLowerCase().includes(q) ||
      (s.section || '').toLowerCase().includes(q)
    )
  })

  if (loading) {
    return (
      <div className="py-16 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-auto-secondary">Loading exam links...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 space-y-2">
        <p className="font-bold flex items-center gap-2"><Warning size={18} /> Unable to load exams</p>
        <p className="text-xs opacity-90">{error}</p>
        <p className="text-xs opacity-75">Make sure the `exams` and `exam_submissions` tables exist in Supabase.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black tracking-tight">Configured Exam Links ({exams.length})</h3>
          <p className="text-xs text-auto-secondary">
            Share the generated `/exam/...` link with students. Hidden DMO sets work seamlessly inside exams.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={openOverallLeaderboard}
            className="btn-brand-outline px-4 py-2.5 text-sm flex items-center gap-2"
          >
            <Trophy size={16} weight="fill" className="text-amber-500" /> Overall Top Candidates
          </button>
          <button
            onClick={openCreateModal}
            className="btn-brand px-5 py-2.5 text-sm flex items-center gap-2"
          >
            <Plus size={16} weight="bold" /> Create Exam Link
          </button>
        </div>
      </div>

      {/* Exams Grid */}
      {exams.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-border dark:border-white/10 rounded-3xl space-y-3">
          <ShieldCheck size={40} className="mx-auto text-primary/40" />
          <p className="font-bold text-base">No real exams created yet</p>
          <p className="text-xs text-auto-secondary max-w-md mx-auto">
            Create an exam link to pick a DMO Practice set (even hidden ones) or mix random questions across multiple sets.
          </p>
          <button onClick={openCreateModal} className="btn-brand px-5 py-2 text-xs">
            <Plus size={14} weight="bold" /> Create First Exam
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {exams.map(exam => {
            const subCount = exam.exam_submissions?.[0]?.count || 0
            const linkedSets = sets.filter(s => (exam.source_set_ids || []).includes(s.id))
            const hasHiddenSet = linkedSets.some(s => !s.is_published)
            const isScheduled = Boolean(exam.is_active && exam.starts_at && new Date(exam.starts_at).getTime() > Date.now())

            return (
              <div
                key={exam.id}
                className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-6 space-y-4 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-black text-lg truncate">{exam.title}</h4>
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                        !exam.is_active
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                          : isScheduled
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25'
                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      }`}>
                        {!exam.is_active ? 'Closed' : isScheduled ? 'Scheduled' : 'Live'}
                      </span>
                    </div>
                    {exam.description && (
                      <p className="text-xs text-auto-secondary line-clamp-2">{exam.description}</p>
                    )}
                    {isScheduled && (
                      <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-300 flex items-center gap-1.5 pt-0.5">
                        <CalendarBlank size={12} weight="bold" />
                        Starts: {new Date(exam.starts_at).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isScheduled && (
                      <button
                        onClick={() => handleStartExamNow(exam)}
                        className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                        title="Start Exam Immediately"
                      >
                        <Play size={12} weight="fill" /> Start Now
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleActive(exam)}
                      className="p-2 rounded-md border border-border dark:border-white/10 hover:bg-primary/5 text-auto-secondary"
                      title={exam.is_active ? 'Close Exam' : 'Activate Exam'}
                    >
                      {exam.is_active ? <LockOpen size={16} /> : <Lock size={16} />}
                    </button>
                  </div>
                </div>

                {/* Badges */}
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-primary/10 text-primary dark:bg-secondary/15 dark:text-secondary">
                    {exam.mode === 'mixed' ? <Shuffle size={12} /> : <ListChecks size={12} />}
                    {exam.mode === 'mixed' ? `Mixed (${exam.question_count} Qs)` : 'Single Set'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-primary/5 dark:bg-white/5 text-auto-secondary">
                    <Clock size={12} /> {exam.time_limit} min
                  </span>
                  {hasHiddenSet && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20">
                      <EyeSlash size={12} /> Uses Hidden Set
                    </span>
                  )}
                  {exam.allow_calculator && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cyan/10 text-primary dark:text-cyan">
                      <Calculator size={12} /> Desmos
                    </span>
                  )}
                </div>

                {/* Source sets list */}
                <div className="text-xs text-auto-secondary bg-primary/[0.03] dark:bg-white/[0.03] rounded-2xl p-3 border border-border/60 dark:border-white/5">
                  <span className="font-bold text-dynamic">Source Sets: </span>
                  {linkedSets.length > 0
                    ? linkedSets.map(s => `${s.name}${!s.is_published ? ' (Hidden)' : ''}`).join(', ')
                    : 'Unknown set'}
                </div>

                {/* Link bar */}
                <div className="flex items-center gap-2 bg-primary/5 dark:bg-white/5 rounded-2xl px-3 py-2 border border-border/60 dark:border-white/10">
                  <code className="text-xs font-mono truncate flex-1 text-primary dark:text-secondary">
                    /exam/{exam.slug}
                  </code>
                  <button
                    onClick={() => copyLink(exam)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-primary-dark border border-border dark:border-white/10 text-xs font-bold flex items-center gap-1 hover:bg-primary hover:text-white transition-colors"
                  >
                    {copiedId === exam.id ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                  </button>
                  <a
                    href={`/exam/${exam.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg hover:bg-primary/10 text-primary dark:text-secondary"
                    title="Open Exam Link"
                  >
                    <ArrowSquareOut size={14} />
                  </a>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-border/60 dark:border-white/10">
                  <button
                    onClick={() => openResults(exam)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary text-white dark:bg-secondary dark:text-primary-dark text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <Users size={14} weight="bold" />
                    Results ({subCount})
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditModal(exam)}
                      className="p-2 rounded-xl border border-border dark:border-white/10 hover:bg-primary/5 text-auto-secondary"
                      title="Edit Exam"
                    >
                      <PencilSimple size={15} />
                    </button>
                    <button
                      onClick={() => handleDeleteExam(exam)}
                      className="p-2 rounded-xl border border-rose-500/20 text-rose-500 hover:bg-rose-500/10"
                      title="Delete Exam"
                    >
                      <Trash size={15} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Create / Edit Exam Modal */}
      {showFormModal && createPortal(
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowFormModal(false)}
        >
          <div
            className="bg-white dark:bg-primary-dark border border-border dark:border-white/15 rounded-[2rem] max-w-2xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between p-6 sm:px-8 sm:pt-8 pb-0 shrink-0">
              <h3 className="text-xl font-black">
                {editingExam ? 'Edit Exam Configuration' : 'Create New Exam Link'}
              </h3>
              <button onClick={() => setShowFormModal(false)} className="p-2 rounded-xl hover:bg-primary/10 text-auto-secondary transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto flex-1 p-6 sm:px-8 sm:pb-8">
              <form onSubmit={handleSaveExam} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-auto-secondary">Exam Title *</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={e => {
                        const title = e.target.value
                        setForm(prev => ({
                          ...prev,
                          title,
                          slug: slugTouched ? prev.slug : slugify(title),
                        }))
                      }}
                      placeholder="e.g., DMO Round 1 Final"
                      className="w-full px-4 py-2.5 rounded-xl border border-border dark:border-white/15 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-auto-secondary">URL Slug *</label>
                    <input
                      type="text"
                      required
                      value={form.slug}
                      onChange={e => {
                        setSlugTouched(true)
                        setForm(prev => ({ ...prev, slug: slugify(e.target.value) }))
                      }}
                      placeholder="dmo-round-1"
                      className="w-full px-4 py-2.5 rounded-xl border border-border dark:border-white/15 bg-transparent text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                    {form.slug && (
                      <p className="text-[10px] text-auto-tertiary font-mono pl-1">/exam/{form.slug}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-auto-secondary">Description / Instructions</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Optional instructions shown to students before starting..."
                    className="w-full px-4 py-2.5 rounded-xl border border-border dark:border-white/15 bg-transparent text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                </div>

                {/* Mode Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-auto-secondary">Question Selection Mode</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setForm(prev => ({
                        ...prev,
                        mode: 'single_set',
                        source_set_ids: prev.source_set_ids.slice(0, 1),
                      }))}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        form.mode === 'single_set'
                          ? 'border-primary bg-primary/10 dark:border-secondary dark:bg-secondary/15 ring-2 ring-primary/20 dark:ring-secondary/20'
                          : 'border-border dark:border-white/10 hover:border-primary/30'
                      }`}
                    >
                      <p className="font-bold text-sm flex items-center gap-2"><ListChecks size={16} /> Single Set</p>
                      <p className="text-[11px] text-auto-secondary mt-0.5">Use all questions from one DMO set (including hidden sets)</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm(prev => ({ ...prev, mode: 'mixed' }))}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        form.mode === 'mixed'
                          ? 'border-primary bg-primary/10 dark:border-secondary dark:bg-secondary/15 ring-2 ring-primary/20 dark:ring-secondary/20'
                          : 'border-border dark:border-white/10 hover:border-primary/30'
                      }`}
                    >
                      <p className="font-bold text-sm flex items-center gap-2"><Shuffle size={16} /> Mixed Pool</p>
                      <p className="text-[11px] text-auto-secondary mt-0.5">Mix &amp; pick N random questions from 1 or more sets</p>
                    </button>
                  </div>
                </div>

                {/* Set Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-auto-secondary">
                      {form.mode === 'single_set' ? 'Select Practice Set' : 'Select Source Sets to Mix From'}
                    </label>
                    <span className="text-[11px] font-bold text-primary dark:text-secondary">
                      {totalAvailableInSelected} Qs • {defaultTimeForSelected} min default
                    </span>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-2 p-2 rounded-md border border-border dark:border-white/10 bg-primary/[0.02] dark:bg-white/[0.02]">
                    {sets.length === 0 ? (
                      <p className="text-xs text-auto-tertiary text-center py-4">No practice sets found. Create some in DMO Practice first.</p>
                    ) : sets.map(s => {
                      const selected = form.source_set_ids.includes(s.id)
                      const qCount = s.practice_questions?.[0]?.count || 0
                      const setTime = s.time_limit || 60
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSetInForm(s.id)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border text-left text-xs transition-all ${
                            selected
                              ? 'bg-primary text-white border-primary dark:bg-secondary dark:text-primary-dark dark:border-secondary font-bold'
                              : 'bg-white/60 dark:bg-white/5 border-border/60 dark:border-white/10 hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-4 h-4 rounded-sm border-2 flex items-center justify-center shrink-0 transition-all ${
                              selected
                                ? 'border-white/60 bg-white/20 dark:border-primary-dark/60 dark:bg-primary-dark/20'
                                : 'border-border dark:border-white/20'
                            }`}>
                              {selected && <Check size={10} weight="bold" />}
                            </span>
                            <span className="truncate">{s.name}</span>
                            {!s.is_published && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                selected ? 'bg-black/20 text-white dark:text-primary-dark' : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                              }`}>
                                Hidden
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 opacity-85 tabular-nums">{qCount} Qs • {setTime} min</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Time Limit & Question Count */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-auto-secondary">
                        Time Limit (minutes)
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary dark:text-secondary cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={overrideTimeLimit}
                          onChange={e => {
                            const checked = e.target.checked
                            setOverrideTimeLimit(checked)
                            if (!checked) {
                              setForm(prev => ({ ...prev, time_limit: defaultTimeForSelected }))
                            }
                          }}
                          className="w-3.5 h-3.5 accent-primary"
                        />
                        Override
                      </label>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={360}
                      required
                      disabled={!overrideTimeLimit}
                      value={form.time_limit}
                      onChange={e => setForm(prev => ({ ...prev, time_limit: Number(e.target.value) }))}
                      className={`w-full px-3.5 py-2.5 rounded-md border border-border dark:border-white/15 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all ${
                        overrideTimeLimit
                          ? 'bg-transparent'
                          : 'bg-primary/[0.04] dark:bg-white/[0.04] text-auto-secondary cursor-not-allowed'
                      }`}
                    />
                    <p className="text-[10px] text-auto-tertiary pl-0.5">
                      {overrideTimeLimit
                        ? `Custom duration (set default is ${defaultTimeForSelected} min)`
                        : `Auto-synced from selected set (${defaultTimeForSelected} min)`}
                    </p>
                  </div>
                  {form.mode === 'mixed' && (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-auto-secondary block">Number of Questions to Pick</label>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, totalAvailableInSelected || 200)}
                        required
                        value={form.question_count}
                        onChange={e => setForm(prev => ({ ...prev, question_count: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2.5 rounded-md border border-border dark:border-white/15 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                      />
                      {form.question_count > totalAvailableInSelected && totalAvailableInSelected > 0 && (
                        <p className="inline-flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-300 font-bold pl-1">
                          <Warning size={12} weight="fill" /> Exceeds available questions ({totalAvailableInSelected})
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Scheduled Start Time (Optional) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-auto-secondary flex items-center gap-1.5">
                      <CalendarBlank size={14} /> Scheduled Start Time <span className="font-normal opacity-70">(optional)</span>
                    </label>
                    {form.starts_at && (
                      <button
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, starts_at: '' }))}
                        className="text-[11px] font-bold text-rose-500 hover:underline"
                      >
                        Clear (Start Immediately)
                      </button>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={e => setForm(prev => ({ ...prev, starts_at: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-md border border-border dark:border-white/15 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                  <p className="text-[10px] text-auto-tertiary pl-0.5">
                    {form.starts_at
                      ? 'Students can open the link and fill their details early, but cannot start until this time or until you click "Start Now".'
                      : 'Leave empty to let students start as soon as the exam is active.'}
                  </p>
                </div>

                {/* Toggles */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {[
                    { key: 'shuffle_questions', label: 'Shuffle Question Order', desc: 'Randomize order for each student' },
                    { key: 'allow_calculator', label: 'Desmos Calculator', desc: 'Students can use the calculator' },
                    { key: 'strict_anti_cheat', label: 'Strict Anti-Cheat', desc: 'Fullscreen, tab-switch detection' },
                    { key: 'is_active', label: 'Exam Active', desc: 'Students can access this exam' },
                  ].map(item => (
                    <label
                      key={item.key}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                        form[item.key]
                          ? 'border-primary/30 bg-primary/[0.04] dark:border-secondary/30 dark:bg-secondary/[0.06]'
                          : 'border-border dark:border-white/10'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(form[item.key])}
                        onChange={e => setForm(prev => ({ ...prev, [item.key]: e.target.checked }))}
                        className="w-4 h-4 accent-primary mt-0.5 shrink-0"
                      />
                      <div>
                        <p className="text-xs font-bold leading-tight">{item.label}</p>
                        <p className="text-[10px] text-auto-tertiary mt-0.5">{item.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-border dark:border-white/10">
                  <button type="button" onClick={() => setShowFormModal(false)} className="btn-brand-outline px-5 py-2.5 text-sm">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-brand px-6 py-2.5 text-sm flex items-center gap-2">
                    {saving ? (
                      <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
                    ) : editingExam ? (
                      <><Check size={16} weight="bold" /> Save Changes</>
                    ) : (
                      <><Plus size={16} weight="bold" /> Create Exam Link</>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>, document.body)}

      {/* Results & Export Modal */}
      {resultsExam && createPortal(
        <div className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setResultsExam(null)}>
          <div className="bg-white dark:bg-primary-dark border border-border dark:border-white/15 rounded-[2rem] max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="p-6 border-b border-border dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-black">{resultsExam.title} — Results</h3>
                <p className="text-xs text-auto-secondary">
                  {dateFilteredSubmissions.length} submission{dateFilteredSubmissions.length === 1 ? '' : 's'}
                  {dateFilter !== 'ALL' ? ` on ${dateFilter} (of ${submissions.length} total)` : ' total'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={exportExcel}
                  disabled={dateFilteredSubmissions.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                >
                  <FileXls size={16} weight="bold" /> Export Excel
                </button>
                <button
                  onClick={exportJSON}
                  disabled={dateFilteredSubmissions.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-white dark:bg-secondary dark:text-primary-dark text-xs font-bold hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <FileCode size={16} weight="bold" /> Export JSON
                </button>
                <button
                  onClick={handleClearExamData}
                  disabled={dateFilteredSubmissions.length === 0 || clearingData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-500/20 disabled:opacity-40 cursor-pointer"
                  title={dateFilter === 'ALL' ? 'Clear all submissions from database' : `Clear submissions from ${dateFilter}`}
                >
                  <Trash size={15} weight="bold" />
                  {clearingData ? 'Clearing...' : dateFilter === 'ALL' ? 'Clear All Data' : 'Clear Date'}
                </button>
                <button
                  onClick={() => setResultsExam(null)}
                  className="p-2 rounded-md hover:bg-primary/10"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Tabs + Date Filter + Search */}
            <div className="px-6 py-3 border-b border-border dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-primary/[0.02] dark:bg-white/[0.02]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setResultsTab('summary')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    resultsTab === 'summary'
                      ? 'bg-primary text-white dark:bg-secondary dark:text-primary-dark shadow-sm'
                      : 'text-auto-secondary hover:bg-primary/10'
                  }`}
                >
                  <ChartBar size={14} weight="bold" /> Summary &amp; Charts
                </button>
                <button
                  type="button"
                  onClick={() => setResultsTab('table')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    resultsTab === 'table'
                      ? 'bg-primary text-white dark:bg-secondary dark:text-primary-dark shadow-sm'
                      : 'text-auto-secondary hover:bg-primary/10'
                  }`}
                >
                  <Users size={14} weight="bold" /> All Submissions ({dateFilteredSubmissions.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {availableDates.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <CalendarBlank size={14} className="text-auto-tertiary shrink-0" />
                    <select
                      value={dateFilter}
                      onChange={e => setDateFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-md border border-border dark:border-white/10 bg-white dark:bg-primary-dark text-xs font-bold cursor-pointer"
                    >
                      <option value="ALL">All Dates ({submissions.length})</option>
                      {availableDates.map(d => (
                        <option key={d.date} value={d.date}>
                          {d.date} ({d.count})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {resultsTab === 'table' && (
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <MagnifyingGlass size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-auto-tertiary" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search student, grade, section..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-md border border-border dark:border-white/10 bg-white dark:bg-white/5 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto p-6">
              {loadingResults ? (
                <div className="py-12 text-center text-sm font-semibold text-auto-secondary">Loading submissions...</div>
              ) : resultsTab === 'summary' ? (
                <ExamAnalytics submissions={dateFilteredSubmissions} />
              ) : filteredSubmissions.length === 0 ? (
                <div className="py-12 text-center text-sm text-auto-secondary">No submissions found.</div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border dark:border-white/10 text-auto-tertiary uppercase tracking-wider text-[10px]">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 px-3">Grade / Sec</th>
                      <th className="py-3 px-3">Score</th>
                      <th className="py-3 px-3">C / W / U</th>
                      <th className="py-3 px-3">Time</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Submitted</th>
                      <th className="py-3 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50 dark:divide-white/5">
                    {filteredSubmissions.map(sub => {
                      const pct = sub.total_marks > 0 ? Math.round((sub.score / sub.total_marks) * 100) : 0
                      const normName = String(sub.student_name || '').trim().replace(/\s+/g, ' ').toLowerCase()
                      const normGrade = String(sub.grade || '').trim().toLowerCase()
                      const attemptCount = submissions.filter(
                        s =>
                          String(s.student_name || '').trim().replace(/\s+/g, ' ').toLowerCase() === normName &&
                          String(s.grade || '').trim().toLowerCase() === normGrade
                      ).length
                      return (
                        <tr key={sub.id} className="hover:bg-primary/[0.02] dark:hover:bg-white/[0.02]">
                          <td className="py-3 pr-4 font-bold">
                            <span>{sub.student_name}</span>
                            {attemptCount > 1 && (
                              <span
                                className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-black"
                                title={`This student submitted ${attemptCount} times`}
                              >
                                Retake ({attemptCount}x)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {sub.grade}{sub.section ? ` (${sub.section})` : ''}
                          </td>
                          <td className="py-3 px-3 font-black">
                            {sub.score}/{sub.total_marks} <span className="text-auto-tertiary font-semibold">({pct}%)</span>
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{sub.correct_count}</span>
                            {' / '}
                            <span className="text-rose-500 font-bold">{sub.wrong_count}</span>
                            {' / '}
                            <span className="text-auto-tertiary">{sub.unanswered_count}</span>
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            {Math.floor(sub.time_taken_seconds / 60)}m {sub.time_taken_seconds % 60}s
                          </td>
                          <td className="py-3 px-3">
                            {sub.is_security_breach ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 font-bold" title={sub.breach_reason || ''}>
                                <Warning size={11} /> Breach
                              </span>
                            ) : sub.is_auto_submitted ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-bold">
                                Auto-Submit
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                                <CheckCircle size={11} /> Normal
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-auto-tertiary whitespace-nowrap">
                            {new Date(sub.submitted_at).toLocaleString()}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              onClick={() => handleDeleteSubmission(sub.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                              title="Delete Submission"
                            >
                              <Trash size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>, document.body)}

      {/* Overall Top Candidates & Cross-Exam Analytics Modal */}
      {showOverallModal && createPortal(
        <div className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowOverallModal(false)}>
          <div className="bg-white dark:bg-primary-dark border border-border dark:border-white/15 rounded-lg max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-border dark:border-white/10 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2">
                  <Trophy size={22} weight="fill" className="text-amber-500" />
                  Overall Top Candidates &amp; Analytics
                </h3>
                <p className="text-xs text-auto-secondary mt-0.5">
                  Combined performance summary, statistical analysis, and top scorers across all real exams
                </p>
              </div>
              <button
                onClick={() => setShowOverallModal(false)}
                className="p-2 rounded-md hover:bg-primary/10"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-6">
              {loadingOverall ? (
                <div className="py-12 text-center text-sm font-semibold text-auto-secondary">Loading overall analytics...</div>
              ) : (
                <ExamAnalytics submissions={overallSubmissions} showExamColumn />
              )}
            </div>
          </div>
        </div>, document.body)}
    </div>
  )
}

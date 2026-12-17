'use client'
import { useMemo, useState } from 'react'
import {
  Trophy, TrendUp, ChartBar, Clock, ShieldCheck,
  Medal, Users, CheckCircle, Warning
} from '@phosphor-icons/react'

function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0))
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
}

function DonutChart({ title, segments, centerLabel, centerSub }) {
  const total = segments.reduce((acc, s) => acc + s.value, 0)
  const radius = 44
  const circumference = 2 * Math.PI * radius
  let cumulative = 0

  return (
    <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-5 flex flex-col justify-between gap-4">
      <h5 className="text-xs font-black uppercase tracking-wider text-auto-tertiary">{title}</h5>
      <div className="flex items-center gap-5">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="currentColor"
              className="text-primary/10 dark:text-white/10"
              strokeWidth="12"
            />
            {total > 0 && segments.map((seg, i) => {
              const frac = seg.value / total
              const dash = frac * circumference
              const offset = cumulative * circumference
              cumulative += frac
              if (seg.value === 0) return null
              return (
                <circle
                  key={i}
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              )
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-black text-dynamic leading-none">{centerLabel}</span>
            <span className="text-[9px] font-bold text-auto-tertiary uppercase mt-1">{centerSub}</span>
          </div>
        </div>

        <div className="flex-1 space-y-2 text-xs">
          {segments.map((seg, i) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0
            return (
              <div key={i} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="font-semibold text-auto-secondary truncate">{seg.label}</span>
                </div>
                <span className="font-black tabular-nums shrink-0">
                  {seg.value} <span className="text-auto-tertiary font-semibold">({pct}%)</span>
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function ExamAnalytics({ submissions = [], showExamColumn = false }) {
  const [gradeFilter, setGradeFilter] = useState('ALL')

  const availableGrades = useMemo(() => {
    const set = new Set()
    submissions.forEach(s => { if (s.grade) set.add(s.grade) })
    return Array.from(set).sort()
  }, [submissions])

  const filtered = useMemo(() => {
    if (gradeFilter === 'ALL') return submissions
    return submissions.filter(s => s.grade === gradeFilter)
  }, [submissions, gradeFilter])

  const stats = useMemo(() => {
    if (filtered.length === 0) return null

    const percentages = filtered.map(s =>
      s.total_marks > 0 ? (s.score / s.total_marks) * 100 : 0
    )
    const scores = filtered.map(s => s.score || 0)
    const sortedPct = [...percentages].sort((a, b) => a - b)
    const sortedScores = [...scores].sort((a, b) => a - b)

    const n = filtered.length
    const meanPct = percentages.reduce((a, b) => a + b, 0) / n
    const meanScore = scores.reduce((a, b) => a + b, 0) / n
    const mid = Math.floor(n / 2)
    const medianPct = n % 2 === 0 ? (sortedPct[mid - 1] + sortedPct[mid]) / 2 : sortedPct[mid]
    const medianScore = n % 2 === 0 ? (sortedScores[mid - 1] + sortedScores[mid]) / 2 : sortedScores[mid]

    const variance = percentages.reduce((acc, p) => acc + Math.pow(p - meanPct, 2), 0) / n
    const stdDevPct = Math.sqrt(variance)

    const avgTimeSec = filtered.reduce((acc, s) => acc + (s.time_taken_seconds || 0), 0) / n
    const passCount = percentages.filter(p => p >= 50).length

    // Leaderboard ranked by percentage DESC, score DESC, time ASC
    const ranked = [...filtered]
      .map(s => ({
        ...s,
        pct: s.total_marks > 0 ? (s.score / s.total_marks) * 100 : 0,
      }))
      .sort((a, b) => {
        if (b.pct !== a.pct) return b.pct - a.pct
        if (b.score !== a.score) return b.score - a.score
        return (a.time_taken_seconds || 0) - (b.time_taken_seconds || 0)
      })

    const topCandidate = ranked[0]
    const lowestPct = sortedPct[0]

    // 5-bucket histogram
    const buckets = [
      { label: '0–20%', min: 0, max: 20, count: 0, color: '#f43f5e' },
      { label: '21–40%', min: 20.0001, max: 40, count: 0, color: '#f97316' },
      { label: '41–60%', min: 40.0001, max: 60, count: 0, color: '#eab308' },
      { label: '61–80%', min: 60.0001, max: 80, count: 0, color: '#06b6d4' },
      { label: '81–100%', min: 80.0001, max: 100.1, count: 0, color: '#10b981' },
    ]
    percentages.forEach(p => {
      const b = buckets.find(bk => p >= bk.min && p <= bk.max) || buckets[0]
      b.count += 1
    })
    const maxBucket = Math.max(1, ...buckets.map(b => b.count))

    // Response totals
    const totalCorrect = filtered.reduce((a, s) => a + (s.correct_count || 0), 0)
    const totalWrong = filtered.reduce((a, s) => a + (s.wrong_count || 0), 0)
    const totalUnanswered = filtered.reduce((a, s) => a + (s.unanswered_count || 0), 0)

    // Integrity totals
    const breaches = filtered.filter(s => s.is_security_breach).length
    const autoSubmits = filtered.filter(s => !s.is_security_breach && s.is_auto_submitted).length
    const normalSubmits = n - breaches - autoSubmits

    // Grade breakdown
    const gradeMap = new Map()
    filtered.forEach(s => {
      const g = s.grade || 'Unspecified'
      const pct = s.total_marks > 0 ? (s.score / s.total_marks) * 100 : 0
      const curr = gradeMap.get(g) || { grade: g, count: 0, pctSum: 0, topPct: 0 }
      curr.count += 1
      curr.pctSum += pct
      curr.topPct = Math.max(curr.topPct, pct)
      gradeMap.set(g, curr)
    })
    const gradeBreakdown = Array.from(gradeMap.values()).map(g => ({
      ...g,
      avgPct: g.pctSum / g.count,
    })).sort((a, b) => b.avgPct - a.avgPct)

    // Repeat / Retake detection (grouped by exam + normalized student name + grade)
    const attemptGroups = new Map()
    filtered.forEach(s => {
      const normName = String(s.student_name || '').trim().replace(/\s+/g, ' ').toLowerCase()
      const normGrade = String(s.grade || '').trim().toLowerCase()
      const key = showExamColumn ? `${s.exam_id || ''}::${normName}::${normGrade}` : `${normName}::${normGrade}`
      const list = attemptGroups.get(key) || []
      list.push(s)
      attemptGroups.set(key, list)
    })

    const attemptCountByKey = new Map()
    const repeatAttempts = []
    attemptGroups.forEach((list, key) => {
      attemptCountByKey.set(key, list.length)
      if (list.length > 1) {
        const sorted = [...list].sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at))
        const first = sorted[0]
        repeatAttempts.push({
          key,
          student_name: first.student_name,
          grade: first.grade,
          section: sorted.map(x => x.section).filter(Boolean).join(', ') || null,
          exam_title: first.exam_title,
          count: sorted.length,
          attempts: sorted,
          breachCount: sorted.filter(x => x.is_security_breach).length,
          latestAt: sorted[sorted.length - 1].submitted_at,
        })
      }
    })
    repeatAttempts.sort((a, b) => b.count - a.count)

    return {
      n,
      meanPct,
      meanScore,
      medianPct,
      medianScore,
      stdDevPct,
      avgTimeSec,
      passRate: (passCount / n) * 100,
      topCandidate,
      lowestPct,
      ranked,
      buckets,
      maxBucket,
      totalCorrect,
      totalWrong,
      totalUnanswered,
      normalSubmits,
      autoSubmits,
      breaches,
      gradeBreakdown,
      attemptCountByKey,
      repeatAttempts,
    }
  }, [filtered, showExamColumn])

  if (!submissions.length) {
    return (
      <div className="py-14 text-center space-y-2 text-auto-secondary">
        <ChartBar size={36} className="mx-auto opacity-40" />
        <p className="font-bold text-sm">No submissions yet to analyze</p>
        <p className="text-xs opacity-75">Statistics, charts, and top candidates will appear once students submit this exam.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Grade Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-auto-secondary">
          <Users size={15} />
          <span>Analyzing {filtered.length} candidate{filtered.length === 1 ? '' : 's'}</span>
        </div>
        {availableGrades.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {['ALL', ...availableGrades].map(g => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`px-3 py-1 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                  gradeFilter === g
                    ? 'bg-primary text-white border-primary dark:bg-secondary dark:text-primary-dark dark:border-secondary'
                    : 'border-border dark:border-white/10 text-auto-secondary hover:border-primary/40'
                }`}
              >
                {g === 'ALL' ? 'All Grades' : g}
              </button>
            ))}
          </div>
        )}
      </div>

      {stats && (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <Trophy size={12} weight="fill" /> Top Score
              </p>
              <p className="text-xl font-black tabular-nums text-dynamic">
                {stats.topCandidate.pct.toFixed(1)}%
              </p>
              <p className="text-[10px] font-semibold text-auto-secondary truncate">
                {stats.topCandidate.student_name} ({stats.topCandidate.score}/{stats.topCandidate.total_marks})
              </p>
            </div>

            <div className="rounded-lg border border-primary/20 dark:border-secondary/20 bg-primary/5 dark:bg-secondary/10 p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-primary dark:text-secondary flex items-center gap-1">
                <TrendUp size={12} weight="bold" /> Mean Score
              </p>
              <p className="text-xl font-black tabular-nums text-dynamic">
                {stats.meanPct.toFixed(1)}%
              </p>
              <p className="text-[10px] font-semibold text-auto-tertiary">
                Avg {stats.meanScore.toFixed(1)} marks
              </p>
            </div>

            <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-auto-tertiary">Median Score</p>
              <p className="text-xl font-black tabular-nums text-dynamic">
                {stats.medianPct.toFixed(1)}%
              </p>
              <p className="text-[10px] font-semibold text-auto-tertiary">
                {stats.medianScore.toFixed(1)} marks
              </p>
            </div>

            <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-auto-tertiary">Std. Deviation</p>
              <p className="text-xl font-black tabular-nums text-dynamic">
                ±{stats.stdDevPct.toFixed(1)}%
              </p>
              <p className="text-[10px] font-semibold text-auto-tertiary">
                Min {stats.lowestPct.toFixed(1)}%
              </p>
            </div>

            <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-auto-tertiary flex items-center gap-1">
                <Clock size={12} /> Avg Time
              </p>
              <p className="text-xl font-black tabular-nums text-dynamic">
                {formatDuration(stats.avgTimeSec)}
              </p>
              <p className="text-[10px] font-semibold text-auto-tertiary">
                ≥50% rate: {stats.passRate.toFixed(0)}%
              </p>
            </div>

            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <ShieldCheck size={12} weight="fill" /> Integrity
              </p>
              <p className="text-xl font-black tabular-nums text-dynamic">
                {stats.n > 0 ? Math.round(((stats.n - stats.breaches) / stats.n) * 100) : 100}%
              </p>
              <p className="text-[10px] font-semibold text-auto-secondary">
                {stats.breaches} breach{stats.breaches === 1 ? '' : 'es'}
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Score Distribution Histogram */}
            <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-black uppercase tracking-wider text-auto-tertiary">Score Distribution</h5>
                <span className="text-[10px] font-bold text-auto-tertiary">Candidates per band</span>
              </div>
              <div className="h-36 flex items-end gap-2.5 pt-4">
                {stats.buckets.map((b, i) => {
                  const heightPct = Math.max(6, Math.round((b.count / stats.maxBucket) * 100))
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[11px] font-black tabular-nums text-dynamic">{b.count}</span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-md transition-all duration-500"
                          style={{
                            height: `${b.count === 0 ? 4 : heightPct}%`,
                            backgroundColor: b.count === 0 ? 'rgba(148,163,184,0.2)' : b.color,
                          }}
                          title={`${b.label}: ${b.count} candidate(s)`}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-auto-tertiary whitespace-nowrap">{b.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Answer Accuracy Donut */}
            <DonutChart
              title="Response Breakdown"
              centerLabel={`${stats.totalCorrect + stats.totalWrong > 0 ? Math.round((stats.totalCorrect / (stats.totalCorrect + stats.totalWrong)) * 100) : 0}%`}
              centerSub="Accuracy"
              segments={[
                { label: 'Correct', value: stats.totalCorrect, color: '#10b981' },
                { label: 'Wrong', value: stats.totalWrong, color: '#f43f5e' },
                { label: 'Skipped', value: stats.totalUnanswered, color: '#94a3b8' },
              ]}
            />

            {/* Proctoring Integrity Donut */}
            <DonutChart
              title="Submission Integrity"
              centerLabel={stats.n}
              centerSub="Total"
              segments={[
                { label: 'Normal', value: stats.normalSubmits, color: '#10b981' },
                { label: 'Timer Auto', value: stats.autoSubmits, color: '#f59e0b' },
                { label: 'Breach', value: stats.breaches, color: '#f43f5e' },
              ]}
            />
          </div>

          {/* Grade-wise Comparison (if multiple grades exist) */}
          {stats.gradeBreakdown.length > 0 && (
            <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-5 space-y-3">
              <h5 className="text-xs font-black uppercase tracking-wider text-auto-tertiary">
                Grade-Wise Mean &amp; Top Score Comparison
              </h5>
              <div className="space-y-3">
                {stats.gradeBreakdown.map(g => (
                  <div key={g.grade} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-dynamic">
                        {g.grade} <span className="text-auto-tertiary font-normal">({g.count} candidate{g.count === 1 ? '' : 's'})</span>
                      </span>
                      <span className="font-black tabular-nums text-primary dark:text-secondary">
                        Mean: {g.avgPct.toFixed(1)}% <span className="text-auto-tertiary font-semibold">• Top: {g.topPct.toFixed(1)}%</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-primary/10 dark:bg-white/10 overflow-hidden relative">
                      <div
                        className="h-full rounded-full bg-primary/30 dark:bg-secondary/30 absolute left-0 top-0"
                        style={{ width: `${Math.min(100, g.topPct)}%` }}
                      />
                      <div
                        className="h-full rounded-full bg-primary dark:bg-secondary relative"
                        style={{ width: `${Math.min(100, g.avgPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Repeat / Retake Attempts Detected */}
          {stats.repeatAttempts.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] dark:bg-amber-500/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Warning size={15} weight="fill" />
                  Repeat / Retake Attempts Detected ({stats.repeatAttempts.length} student{stats.repeatAttempts.length === 1 ? '' : 's'})
                </h5>
                <span className="text-[11px] font-semibold text-amber-700/80 dark:text-amber-300/80">
                  Same Name &amp; Grade submitted multiple times
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-amber-500/20 text-amber-800/80 dark:text-amber-200/80 uppercase tracking-wider text-[10px]">
                      <th className="py-2 pr-3">Student</th>
                      {showExamColumn && <th className="py-2 px-3">Exam</th>}
                      <th className="py-2 px-3">Grade / Sec</th>
                      <th className="py-2 px-3">Attempts</th>
                      <th className="py-2 px-3">Scores (Chronological)</th>
                      <th className="py-2 pl-3 text-right">Latest Submission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-500/15">
                    {stats.repeatAttempts.map(r => (
                      <tr key={r.key}>
                        <td className="py-2.5 pr-3 font-bold text-dynamic">{r.student_name}</td>
                        {showExamColumn && <td className="py-2.5 px-3 text-auto-secondary">{r.exam_title}</td>}
                        <td className="py-2.5 px-3">{r.grade}{r.section ? ` (${r.section})` : ''}</td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-200 font-black">
                            {r.count}x
                          </span>
                          {r.breachCount > 0 && (
                            <span className="ml-1.5 text-[10px] font-bold text-rose-600 dark:text-rose-300">
                              ({r.breachCount} breach)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-bold tabular-nums">
                          {r.attempts.map((a, idx) => (
                            <span key={a.id}>
                              {idx > 0 && <span className="text-auto-tertiary mx-1">→</span>}
                              <span className={a.is_security_breach ? 'text-rose-500' : ''}>
                                {a.score}/{a.total_marks}
                              </span>
                            </span>
                          ))}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-auto-tertiary whitespace-nowrap">
                          {new Date(r.latestAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Top Candidates Leaderboard */}
          <div className="rounded-lg border border-border dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h5 className="text-xs font-black uppercase tracking-wider text-auto-tertiary flex items-center gap-1.5">
                <Medal size={14} weight="fill" className="text-amber-500" />
                Top Scoring Candidates (Ranked by Score %, then Fastest Time)
              </h5>
              <span className="text-[11px] font-bold text-auto-tertiary">
                Showing Top {Math.min(10, stats.ranked.length)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border dark:border-white/10 text-auto-tertiary uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 pr-3">Rank</th>
                    <th className="py-2.5 px-3">Candidate</th>
                    {showExamColumn && <th className="py-2.5 px-3">Exam</th>}
                    <th className="py-2.5 px-3">Grade / Sec</th>
                    <th className="py-2.5 px-3">Score</th>
                    <th className="py-2.5 px-3">C / W / U</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 dark:divide-white/5">
                  {stats.ranked.slice(0, 10).map((c, idx) => {
                    const rankBadge =
                      idx === 0
                        ? 'bg-amber-400/20 text-amber-600 dark:text-amber-300 border-amber-400/40'
                        : idx === 1
                          ? 'bg-slate-300/25 text-slate-600 dark:text-slate-200 border-slate-400/40'
                          : idx === 2
                            ? 'bg-orange-400/20 text-orange-600 dark:text-orange-300 border-orange-400/40'
                            : 'bg-primary/5 dark:bg-white/5 text-auto-tertiary border-border dark:border-white/10'
                    return (
                      <tr key={c.id} className="hover:bg-primary/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-3">
                          <span className={`inline-flex items-center justify-center w-7 h-7 rounded-md border font-black text-xs ${rankBadge}`}>
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-dynamic">
                          {c.student_name}
                          {(() => {
                            const normName = String(c.student_name || '').trim().replace(/\s+/g, ' ').toLowerCase()
                            const normGrade = String(c.grade || '').trim().toLowerCase()
                            const key = showExamColumn ? `${c.exam_id || ''}::${normName}::${normGrade}` : `${normName}::${normGrade}`
                            const cnt = stats.attemptCountByKey.get(key) || 1
                            return cnt > 1 ? (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                                {cnt}x
                              </span>
                            ) : null
                          })()}
                        </td>
                        {showExamColumn && (
                          <td className="py-2.5 px-3 text-auto-secondary font-medium">{c.exam_title}</td>
                        )}
                        <td className="py-2.5 px-3">
                          {c.grade}{c.section ? ` (${c.section})` : ''}
                        </td>
                        <td className="py-2.5 px-3 font-black tabular-nums">
                          {c.score}/{c.total_marks}{' '}
                          <span className="text-primary dark:text-secondary">({c.pct.toFixed(1)}%)</span>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">{c.correct_count}</span>
                          {' / '}
                          <span className="text-rose-500 font-bold">{c.wrong_count}</span>
                          {' / '}
                          <span className="text-auto-tertiary">{c.unanswered_count}</span>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">{formatDuration(c.time_taken_seconds)}</td>
                        <td className="py-2.5 pl-3 text-right">
                          {c.is_security_breach ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 font-bold">
                              <Warning size={11} /> Breach
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                              <CheckCircle size={11} /> Clean
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

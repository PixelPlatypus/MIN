'use client'
import { useState, useEffect } from 'react'
import { m } from 'framer-motion'
import {
  ArrowRight, Clock, Question, CheckCircle, Trophy,
  ListChecks, Sparkle
} from '@phosphor-icons/react'
import Link from 'next/link'
import BrandSpotlightCard from '@/components/public/BrandSpotlightCard'
import { Skeleton } from '@/components/ui/Skeleton'

// Difficulty colours — accessible contrast in both light and dark themes
const DIFF_MAP = {
  easy:   { label: 'Foundation',  pill: 'bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300', dot: 'bg-emerald-600 dark:bg-emerald-400' },
  medium: { label: 'Standard',    pill: 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',     dot: 'bg-amber-600 dark:bg-amber-400'     },
  hard:   { label: 'Advanced',    pill: 'bg-rose-500/15 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',         dot: 'bg-rose-600 dark:bg-rose-400'       },
}
const DEFAULT_DIFF = { label: 'Mixed', pill: 'bg-primary/10 text-primary dark:bg-secondary/15 dark:text-secondary', dot: 'bg-primary dark:bg-secondary' }

function getDiff(difficulty) {
  return DIFF_MAP[difficulty?.toLowerCase()] ?? DEFAULT_DIFF
}

// Accent strip colours cycle across cards
const STRIP_COLOURS = [
  'bg-primary dark:bg-secondary',
  'bg-cyan',
  'bg-purple',
  'bg-orange',
  'bg-coral',
  'bg-green',
]

export default function DMOPracticeSection({ initialSets = null }) {
  const [sets, setSets] = useState(initialSets ?? [])
  const [loading, setLoading] = useState(initialSets === null)

  useEffect(() => {
    if (initialSets !== null) { setSets(initialSets); return }
    fetch('/api/practice/sets')
      .then(r => r.json())
      .then(data => { setSets(Array.isArray(data) ? data : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [initialSets])

  // Show at most 6 on the homepage
  const featured = sets.slice(0, 6)

  return (
    <section
      id="dmo-practice"
      className="container mx-auto px-6 py-24 scroll-mt-24 relative overflow-hidden"
    >
      {/* Section header */}
      <div className="text-center mb-16 space-y-4 relative z-10">
        <span className="eyebrow">Mock Exam Practice</span>
        <h2 className="text-4xl md:text-5xl font-bold tracking-tight">
          DMO Practice Sets
        </h2>
        <p className="text-lg text-auto-secondary max-w-2xl mx-auto leading-relaxed">
          Full-length timed mock exams built from past District Level Mathematics Olympiad (DMO) questions.
          Practice under real exam conditions and track your progress.
        </p>
      </div>

      {/* Stats strip */}
      {!loading && sets.length > 0 && (
        <m.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="flex flex-wrap items-center justify-center gap-6 mb-14"
        >
          {[
            { icon: <ListChecks size={18} weight="duotone" />, value: sets.length, label: 'Practice Sets' },
            {
              icon: <Question size={18} weight="duotone" />,
              value: sets.reduce((s, x) => s + (x.practice_questions?.[0]?.count ?? 0), 0),
              label: 'Total Questions',
            },
            {
              icon: <Clock size={18} weight="duotone" />,
              value: `${Math.round(sets.reduce((s, x) => s + (x.time_limit ?? 0), 0) / sets.length)} min`,
              label: 'Avg Duration',
            },
          ].map(({ icon, value, label }) => (
            <div key={label} className="flex items-center gap-2.5 glass px-5 py-2.5 rounded-full text-sm font-semibold shadow-sm">
              <span className="text-primary dark:text-secondary">{icon}</span>
              <span className="font-black tabular-nums text-text-primary dark:text-white">{value}</span>
              <span className="text-auto-secondary">{label}</span>
            </div>
          ))}
        </m.div>
      )}

      {/* Cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="glass rounded-[2.5rem] p-8 h-72 space-y-5">
              <Skeleton className="w-24 h-5 rounded-full" />
              <Skeleton className="w-40 h-7" />
              <Skeleton className="w-full h-4" />
              <Skeleton className="w-3/4 h-4" />
              <div className="flex gap-3 mt-auto pt-4">
                <Skeleton className="w-20 h-5 rounded-full" />
                <Skeleton className="w-20 h-5 rounded-full" />
              </div>
            </div>
          ))
        ) : featured.length === 0 ? (
          <div className="col-span-full text-center py-16 text-auto-secondary">
            <Trophy size={40} weight="duotone" className="mx-auto mb-4 text-primary/40" />
            <p className="font-semibold">Practice sets coming soon.</p>
          </div>
        ) : (
          featured.map((set, i) => {
            const count = set.practice_questions?.[0]?.count ?? 0
            const diff = getDiff(set.difficulty)
            const strip = STRIP_COLOURS[i % STRIP_COLOURS.length]

            return (
              <m.div
                key={set.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: i * 0.08 }}
                viewport={{ once: true }}
                className="group h-full"
              >
                <BrandSpotlightCard className="flex flex-col h-full p-8">
                  {/* Top accent strip */}
                  <div
                    className={`absolute top-0 inset-x-12 h-1.5 rounded-b-full ${strip} transition-all duration-500 group-hover:inset-x-6`}
                  />

                  <div className="relative z-10 flex flex-col h-full">
                    {/* Difficulty pill */}
                    <div className="flex items-center gap-2 mb-5">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${diff.pill}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${diff.dot}`} />
                        {diff.label}
                      </span>
                      {set.is_published && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary dark:bg-secondary/15 dark:text-secondary">
                          <CheckCircle size={11} weight="fill" />
                          Live
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-bold mb-2 text-text-primary dark:text-white group-hover:text-primary-dark dark:group-hover:text-secondary transition-colors duration-150 leading-snug">
                      {set.name}
                    </h3>

                    {/* Description */}
                    {set.description && (
                      <p className="text-sm text-auto-secondary leading-relaxed mb-5 flex-grow line-clamp-3">
                        {set.description}
                      </p>
                    )}

                    {/* Meta pills */}
                    <div className="flex flex-wrap gap-2 mt-auto mb-6">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-auto-secondary bg-primary/[0.06] dark:bg-white/10 px-3 py-1.5 rounded-full">
                        <Question size={13} weight="duotone" className="text-primary dark:text-secondary" />
                        {count} Questions
                      </span>
                      {set.time_limit && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-auto-secondary bg-primary/[0.06] dark:bg-white/10 px-3 py-1.5 rounded-full">
                          <Clock size={13} weight="duotone" className="text-primary dark:text-secondary" />
                          {set.time_limit} min
                        </span>
                      )}
                    </div>

                    {/* CTA */}
                    <Link
                      href={`/dmopractice/${set.id}`}
                      className="inline-flex items-center gap-2 text-primary dark:text-secondary font-black uppercase tracking-widest text-xs hover:gap-4 transition-all group/link"
                    >
                      Start Practice
                      <ArrowRight size={15} className="transition-transform group-hover/link:translate-x-1" />
                    </Link>
                  </div>
                </BrandSpotlightCard>
              </m.div>
            )
          })
        )}
      </div>

      {/* Footer CTA */}
      {!loading && sets.length > 0 && (
        <m.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          viewport={{ once: true }}
          className="text-center mt-14"
        >
          <Link
            href="/dmopractice"
            className="btn-brand inline-flex items-center gap-3 px-10 py-4 text-base group"
          >
            <Sparkle size={18} weight="duotone" />
            View All Practice Sets
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
          </Link>
          {sets.length > 6 && (
            <p className="text-sm text-auto-secondary mt-3">
              +{sets.length - 6} more sets available
            </p>
          )}
        </m.div>
      )}
    </section>
  )
}

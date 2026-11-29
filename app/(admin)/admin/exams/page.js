'use client'
import { m } from 'framer-motion'
import { ShieldCheck, LockKey } from '@phosphor-icons/react'
import ExamManager from '@/components/admin/ExamManager'

export default function AdminExamsPage() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <ShieldCheck size={24} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Real Exams & Links</h2>
          </div>
          <p className="text-auto-secondary text-sm max-w-2xl">
            Create proctored exam links from DMO Practice sets (including hidden sets) or mixed question pools. Export student results to Excel or JSON.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-widest border border-emerald-500/20 shadow-sm">
          <LockKey size={14} weight="fill" />
          Admin &amp; Website Manager
        </div>
      </div>

      <div className="glass rounded-[3rem] p-6 sm:p-8 border border-border dark:border-white/5 shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[100px] rounded-full -z-10" />
        <ExamManager />
      </div>
    </div>
  )
}

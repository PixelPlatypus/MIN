'use client'
import { m, AnimatePresence } from 'framer-motion'
import { Warning as AlertTriangle, ArrowsOut, PaperPlaneTilt as Send } from '@phosphor-icons/react'

export default function FullscreenExitWarningModal({
  open,
  onReturnToFullscreen,
  onConfirmExit,
  isMock = false,
}) {
  if (!open) return null

  return (
    <AnimatePresence>
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      >
        <m.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          className="bg-white dark:bg-primary-dark border border-amber-500/30 rounded-lg p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-center"
        >
          <div className="w-16 h-16 rounded-md mx-auto bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <AlertTriangle size={34} weight="fill" />
          </div>

          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider">
              Warning 1 of 1
            </span>
            <h3 className="text-xl font-black tracking-tight text-dynamic">
              Fullscreen Mode Exited
            </h3>
            <p className="text-xs sm:text-sm text-auto-secondary leading-relaxed">
              You exited fullscreen mode (e.g., by pressing <kbd className="px-1.5 py-0.5 rounded bg-primary/10 dark:bg-white/10 font-mono text-[11px]">Esc</kbd>).
              This is your <strong>only warning</strong> — exiting fullscreen again will automatically submit your {isMock ? 'practice session' : 'exam'}.
            </p>
          </div>

          <p className="text-xs font-bold text-auto-tertiary">
            Would you like to return to fullscreen and continue, or submit and close now?
          </p>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={onReturnToFullscreen}
              className="w-full h-11 rounded-md bg-primary hover:bg-primary/90 text-white dark:bg-secondary dark:hover:bg-secondary/90 dark:text-primary-dark font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              <ArrowsOut size={16} weight="bold" />
              Return to Fullscreen &amp; Continue
            </button>
            <button
              type="button"
              onClick={onConfirmExit}
              className="w-full h-11 rounded-md border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Send size={14} weight="bold" />
              Yes, End &amp; Submit {isMock ? 'Practice' : 'Exam'}
            </button>
          </div>
        </m.div>
      </m.div>
    </AnimatePresence>
  )
}

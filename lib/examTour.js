'use client'
import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'

/**
 * Starts an interactive driver.js guided tour explaining the exam interface.
 * Works on both DMO Practice (mock) and Real Exam pages.
 */
export function startExamTour({ isRealExam = false, allowCalculator = true, onStart, onDestroy } = {}) {
  if (typeof window === 'undefined') return

  const steps = [
    {
      element: '[data-tour="exam-progress"]',
      popover: {
        title: 'Progress Bar & Counters',
        description: 'Track how many questions you have completed (Done) and how many are remaining (Left) in real time.',
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '[data-tour="exam-timer"]',
      popover: {
        title: 'Countdown Timer',
        description: 'Shows your remaining time. In the final 2 minutes it pulses red, and the exam auto-submits when time reaches 0:00.',
        side: 'bottom',
        align: 'center',
      },
    },
  ]

  if (allowCalculator) {
    steps.push({
      element: '[data-tour="exam-calculator"]',
      popover: {
        title: 'Desmos Scientific Calculator',
        description: 'Open the built-in Desmos calculator anytime during the test. You can dock it on the side or at the bottom.',
        side: 'bottom',
        align: 'end',
      },
    })
  }

  steps.push(
    {
      element: '[data-tour="exam-question-card"]',
      popover: {
        title: 'Question & Answer Choices',
        description: 'Read the question carefully, click any diagram to zoom in, and select option A, B, C, or D (or press keys 1–4).',
        side: 'top',
        align: 'center',
      },
    },
    {
      element: '[data-tour="exam-navigator"]',
      popover: {
        title: 'Question Navigator',
        description: 'Jump directly to any question number. The color of each tile tells you its exact status.',
        side: 'left',
        align: 'start',
      },
    },
    {
      element: '[data-tour="legend-attempted"]',
      popover: {
        title: 'Attempted (Green)',
        description: 'Green means you have selected an answer for that question.',
        side: 'left',
        align: 'center',
      },
    },
    {
      element: '[data-tour="legend-skipped"]',
      popover: {
        title: 'Skipped (Amber)',
        description: 'Amber means you visited the question and moved past it without selecting an answer yet.',
        side: 'left',
        align: 'center',
      },
    },
    {
      element: '[data-tour="legend-unattempted"]',
      popover: {
        title: 'Unattempted (Neutral)',
        description: 'Gray/Neutral means you have not opened that question yet.',
        side: 'left',
        align: 'center',
      },
    },
    {
      element: '[data-tour="legend-current"]',
      popover: {
        title: 'Current Question (Highlighted)',
        description: 'The highlighted tile shows the question you are currently viewing.',
        side: 'left',
        align: 'center',
      },
    },
    {
      element: '[data-tour="exam-submit"]',
      popover: {
        title: isRealExam ? 'Submit Real Exam' : 'Submit Practice Exam',
        description: isRealExam
          ? 'Click when you are ready to submit. Your answers will be recorded securely without showing marks.'
          : 'Click when finished. You will see a warning if any questions are unanswered before final submission.',
        side: 'top',
        align: 'center',
      },
    }
  )

  // Filter out elements that are not currently visible in the DOM (e.g. mobile hidden sidebar)
  const visibleSteps = steps.filter(step => {
    if (!step.element) return true
    const el = document.querySelector(step.element)
    return el && el.offsetParent !== null
  })

  if (visibleSteps.length === 0) return

  onStart?.()

  const driverObj = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    overlayOpacity: 0.65,
    stagePadding: 8,
    stageRadius: 16,
    nextBtnText: 'Next →',
    prevBtnText: '← Back',
    doneBtnText: 'Got it!',
    steps: visibleSteps,
    onDestroyed: () => {
      onDestroy?.()
    },
  })

  driverObj.drive()
}

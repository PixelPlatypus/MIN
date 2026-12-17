'use client'
import { useEffect, useRef, useCallback } from 'react'

/**
 * Enforces exam anti-cheat protections and keeps the screen awake when `active` is true:
 * - Acquires Screen Wake Lock (`navigator.wakeLock`) so desktop/mobile displays do not sleep
 *   or turn black during long periods of reading without mouse/keyboard input
 * - Blocks right-click, copy, cut, paste, print, text selection, and DevTools shortcuts
 * - Monitors window blur, tab visibility change, and fullscreen exit
 * - Calls `onBreach(reason, events)` on strict security violations
 */
export function useExamSecurity({
  active = false,
  strict = true,
  paused = false,
  onBreach,
  onFullscreenExit,
  onFocusWarning,
}) {
  const eventsRef = useRef([])
  const breachedRef = useRef(false)
  const fullscreenWarningsRef = useRef(0)
  const focusWarningsRef = useRef(0)
  const lastWarningAtRef = useRef(0)
  const wakeLockRef = useRef(null)
  const blurTimerRef = useRef(null)
  const onBreachRef = useRef(onBreach)
  const onFullscreenExitRef = useRef(onFullscreenExit)
  const onFocusWarningRef = useRef(onFocusWarning)

  useEffect(() => {
    onBreachRef.current = onBreach
  }, [onBreach])

  useEffect(() => {
    onFullscreenExitRef.current = onFullscreenExit
  }, [onFullscreenExit])

  useEffect(() => {
    onFocusWarningRef.current = onFocusWarning
  }, [onFocusWarning])

  const recordEvent = useCallback((type, detail = '') => {
    const entry = {
      type,
      detail,
      at: new Date().toISOString(),
    }
    eventsRef.current = [...eventsRef.current, entry]
    return eventsRef.current
  }, [])

  const triggerBreach = useCallback((reason, code = 'SECURITY_BREACH') => {
    if (breachedRef.current || !active || paused) return
    breachedRef.current = true
    const formattedReason = `[${code}] ${reason}`
    const events = recordEvent('SECURITY_BREACH', formattedReason)
    onBreachRef.current?.(formattedReason, events)
  }, [active, paused, recordEvent])

  const requestFullscreen = useCallback(async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      }
      // Prevent accidental Esc key from exiting fullscreen in supported browsers (e.g. while using Desmos)
      if (navigator.keyboard?.lock) {
        navigator.keyboard.lock(['Escape']).catch(() => {})
      }
    } catch {
      // Fullscreen may be blocked by browser policy; still continue exam
    }
  }, [])

  const exitFullscreen = useCallback(async () => {
    try {
      if (navigator.keyboard?.unlock) {
        navigator.keyboard.unlock()
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore
    }
  }, [])

  // Keep screen awake while exam is active so idle desktop displays don't sleep & trigger false breaches
  useEffect(() => {
    if (!active || paused) {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {})
        wakeLockRef.current = null
      }
      return
    }

    let cancelled = false

    const acquireWakeLock = async () => {
      if (cancelled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
      if (document.visibilityState !== 'visible') return
      if (wakeLockRef.current && !wakeLockRef.current.released) return
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) {
          sentinel.release().catch(() => {})
          return
        }
        wakeLockRef.current = sentinel
        sentinel.addEventListener('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null
          }
        })
      } catch {
        // Wake Lock may be denied by browser power-saver policy; retry on next user interaction
      }
    }

    acquireWakeLock()

    const handleWakeVisibility = () => {
      if (document.visibilityState === 'visible') {
        acquireWakeLock()
      }
    }
    const handleWakeInteraction = () => {
      if (!wakeLockRef.current) {
        acquireWakeLock()
      }
    }

    document.addEventListener('visibilitychange', handleWakeVisibility)
    window.addEventListener('pointerdown', handleWakeInteraction, { passive: true })
    window.addEventListener('keydown', handleWakeInteraction, { passive: true })

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleWakeVisibility)
      window.removeEventListener('pointerdown', handleWakeInteraction)
      window.removeEventListener('keydown', handleWakeInteraction)
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {})
        wakeLockRef.current = null
      }
    }
  }, [active, paused])

  useEffect(() => {
    if (!active) return

    const handleFocusOrVisibilityStrike = (reason, code) => {
      if (breachedRef.current || paused) return
      // Coalesce simultaneous blur + visibilitychange events (1.5s grace window after a warning)
      if (Date.now() - lastWarningAtRef.current < 1500) return

      if (onFocusWarningRef.current && focusWarningsRef.current === 0) {
        focusWarningsRef.current += 1
        lastWarningAtRef.current = Date.now()
        recordEvent('FOCUS_LOSS_WARNING', `[${code}] ${reason} (first warning)`)
        onFocusWarningRef.current(reason)
      } else {
        triggerBreach(`${reason} (repeated after warning)`, code)
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && !paused) {
        if (strict) {
          handleFocusOrVisibilityStrike('Switched browser tab or minimized window', 'TAB_SWITCH')
        } else {
          recordEvent('VISIBILITY_HIDDEN', 'Switched browser tab or minimized window')
        }
      }
    }

    const handleBlur = () => {
      if (paused) return
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
      // Brief debounce ignores transient OS focus flickers while still catching real window switches
      blurTimerRef.current = setTimeout(() => {
        if (document.hasFocus() || paused) return
        if (strict) {
          handleFocusOrVisibilityStrike('Window lost focus / switched application', 'WINDOW_BLUR')
        } else {
          recordEvent('WINDOW_BLUR', 'Window lost focus / switched application')
        }
      }, 250)
    }

    const handleFocus = () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current)
        blurTimerRef.current = null
      }
    }

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !paused && strict) {
        if (onFullscreenExitRef.current && fullscreenWarningsRef.current === 0) {
          fullscreenWarningsRef.current += 1
          recordEvent('FULLSCREEN_EXIT_WARNING', '[FULLSCREEN_EXIT] Exited fullscreen mode (first warning)')
          onFullscreenExitRef.current()
        } else {
          triggerBreach('Exited fullscreen mode (repeated after warning)', 'FULLSCREEN_EXIT')
        }
      }
    }

    let lastWidth = window.innerWidth
    const handleResize = () => {
      if (paused) return
      const w = window.innerWidth
      if (!document.fullscreenElement && lastWidth - w > 200 && w < window.screen.availWidth * 0.75) {
        recordEvent('SPLIT_SCREEN_RESIZE', `Window shrunk from ${lastWidth}px to ${w}px (possible split-screen)`)
      }
      lastWidth = w
    }

    const handleBeforePrint = () => {
      recordEvent('PRINT_ATTEMPT', 'Attempted to print exam page')
    }

    const preventDefault = (type, detail) => (e) => {
      e.preventDefault()
      recordEvent(type, detail)
    }

    const handleKeyDown = (e) => {
      const key = e.key?.toLowerCase()
      const ctrlOrMeta = e.ctrlKey || e.metaKey
      const combo = `${ctrlOrMeta ? 'Ctrl/Cmd+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.altKey ? 'Alt+' : ''}${e.key}`

      // DevTools & View-Source shortcuts
      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (ctrlOrMeta && key === 'u')
      ) {
        e.preventDefault()
        e.stopPropagation()
        recordEvent('DEVTOOLS_ATTEMPT', `Attempted to open Developer Tools / View Source (${combo})`)
        return
      }

      // Copy / Paste / Cut / Print / Save / Select-all shortcuts
      if (ctrlOrMeta && ['s', 'p', 'c', 'v', 'x', 'a'].includes(key)) {
        e.preventDefault()
        e.stopPropagation()
        recordEvent('CLIPBOARD_OR_PRINT_BLOCKED', `Blocked clipboard/print/save shortcut (${combo})`)
        return
      }

      // Accidental reload / close / browser back-forward navigation
      if (
        e.key === 'F5' ||
        (e.altKey && (key === 'arrowleft' || key === 'arrowright')) ||
        (ctrlOrMeta && (key === 'r' || key === 'w' || key === '[' || key === ']'))
      ) {
        e.preventDefault()
        e.stopPropagation()
        recordEvent('NAVIGATION_BLOCKED', `Blocked refresh/close/navigation shortcut (${combo})`)
      }
    }

    const onContextMenu = preventDefault('CONTEXT_MENU', 'Right-click / context menu blocked')
    const onCopy = preventDefault('COPY_BLOCKED', 'Copy action blocked')
    const onCut = preventDefault('CUT_BLOCKED', 'Cut action blocked')
    const onPaste = preventDefault('PASTE_BLOCKED', 'Paste action blocked')
    const onDragStart = preventDefault('DRAG_BLOCKED', 'Content drag blocked')

    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    window.addEventListener('resize', handleResize)
    window.addEventListener('beforeprint', handleBeforePrint)
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCut)
    document.addEventListener('paste', onPaste)
    document.addEventListener('dragstart', onDragStart)
    window.addEventListener('keydown', handleKeyDown, true)

    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('beforeprint', handleBeforePrint)
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCut)
      document.removeEventListener('paste', onPaste)
      document.removeEventListener('dragstart', onDragStart)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [active, strict, paused, triggerBreach, recordEvent])

  return {
    getEvents: () => eventsRef.current,
    requestFullscreen,
    exitFullscreen,
  }
}

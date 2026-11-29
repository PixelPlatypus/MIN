'use client'
import { useEffect, useRef, useCallback } from 'react'

/**
 * Enforces exam anti-cheat protections when `active` is true:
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
}) {
  const eventsRef = useRef([])
  const breachedRef = useRef(false)
  const fullscreenWarningsRef = useRef(0)
  const onBreachRef = useRef(onBreach)
  const onFullscreenExitRef = useRef(onFullscreenExit)

  useEffect(() => {
    onBreachRef.current = onBreach
  }, [onBreach])

  useEffect(() => {
    onFullscreenExitRef.current = onFullscreenExit
  }, [onFullscreenExit])

  const recordEvent = useCallback((type, detail = '') => {
    const entry = {
      type,
      detail,
      at: new Date().toISOString(),
    }
    eventsRef.current = [...eventsRef.current, entry]
    return eventsRef.current
  }, [])

  const triggerBreach = useCallback((reason) => {
    if (breachedRef.current || !active || paused) return
    breachedRef.current = true
    const events = recordEvent('SECURITY_BREACH', reason)
    onBreachRef.current?.(reason, events)
  }, [active, paused, recordEvent])

  const requestFullscreen = useCallback(async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      }
    } catch {
      // Fullscreen may be blocked by browser policy; still continue exam
    }
  }, [])

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore
    }
  }, [])

  useEffect(() => {
    if (!active) return

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && !paused) {
        if (strict) {
          triggerBreach('Switched browser tab or minimized window')
        } else {
          recordEvent('VISIBILITY_HIDDEN', 'Tab hidden')
        }
      }
    }

    const handleBlur = () => {
      if (!paused) {
        if (strict) {
          triggerBreach('Window lost focus / switched application')
        } else {
          recordEvent('WINDOW_BLUR', 'Window blurred')
        }
      }
    }

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !paused && strict) {
        if (onFullscreenExitRef.current && fullscreenWarningsRef.current === 0) {
          fullscreenWarningsRef.current += 1
          recordEvent('FULLSCREEN_EXIT_WARNING', 'Exited fullscreen mode (first warning)')
          onFullscreenExitRef.current()
        } else {
          triggerBreach('Exited fullscreen mode')
        }
      }
    }

    const preventDefault = (type) => (e) => {
      e.preventDefault()
      recordEvent('BLOCKED_ACTION', type)
    }

    const handleKeyDown = (e) => {
      const key = e.key?.toLowerCase()
      const ctrlOrMeta = e.ctrlKey || e.metaKey

      // Block F12 & DevTools shortcuts
      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (ctrlOrMeta && ['u', 's', 'p', 'c', 'v', 'x', 'a'].includes(key))
      ) {
        e.preventDefault()
        e.stopPropagation()
        recordEvent('BLOCKED_SHORTCUT', `${ctrlOrMeta ? 'Ctrl/Cmd+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.key}`)
      }
    }

    const onContextMenu = preventDefault('contextmenu')
    const onCopy = preventDefault('copy')
    const onCut = preventDefault('cut')
    const onPaste = preventDefault('paste')
    const onDragStart = preventDefault('dragstart')

    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCut)
    document.addEventListener('paste', onPaste)
    document.addEventListener('dragstart', onDragStart)
    window.addEventListener('keydown', handleKeyDown, true)

    return () => {
      window.removeEventListener('blur', handleBlur)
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

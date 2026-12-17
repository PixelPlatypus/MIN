'use client'
import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'
import { CircleNotch as Loader2 } from '@phosphor-icons/react'
import { useTheme } from 'next-themes'

export default function DesmosCalculator() {
  const containerRef = useRef(null)
  const calcRef = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const { resolvedTheme } = useTheme()

  const initCalc = () => {
    if (typeof window !== 'undefined' && window.Desmos && containerRef.current) {
      try {
        if (calcRef.current) {
          calcRef.current.destroy()
        }
        
        // We use GraphingCalculator because the user expects a graph.
        // Disable images, folders, and external links so students cannot open OS file pickers
        // or popups that steal window focus during exams, while keeping tables & expressions active.
        calcRef.current = window.Desmos.GraphingCalculator(containerRef.current, {
          fontSize: 14,
          autosize: true,
          invertedColors: resolvedTheme === 'dark',
          keypad: true,
          expressions: true,
          settingsMenu: false, // Keep it clean for exams
          zoomButtons: true,
          expressionsTopbar: true,
          images: false,
          folders: false,
          links: false,
        })

        // Pre-enter an empty expression ready for immediate equation entry
        calcRef.current.setExpression({
          id: 'expr-1',
          latex: '',
        })

        // Auto-open the on-screen math keypad so students can click & type equations immediately
        setTimeout(() => {
          const root = containerRef.current
          if (!root) return
          const showKeypadBtn =
            root.querySelector('[aria-label="Show Keypad"]') ||
            root.querySelector('.dcg-show-keypad-button') ||
            root.querySelector('.dcg-keypad-btn')
          if (showKeypadBtn && !root.querySelector('.dcg-keypad-expanded, .dcg-keys-container')) {
            showKeypadBtn.click()
          }
          const firstExpr = root.querySelector('.dcg-expressionitem .dcg-math-field, .dcg-mq-editable-field')
          if (firstExpr && typeof firstExpr.click === 'function') {
            firstExpr.click()
          }
        }, 180)
        
        setLoaded(true)
      } catch (err) {
        console.error("Desmos Initialization Error:", err)
      }
    }
  }

  // Effect to initialize if Script is already loaded
  useEffect(() => {
    if (typeof window !== 'undefined' && window.Desmos && !loaded) {
      initCalc()
    }
  }, [loaded])

  // Update theme when it changes
  useEffect(() => {
    if (calcRef.current) {
      calcRef.current.updateSettings({
        invertedColors: resolvedTheme === 'dark'
      })
    }
  }, [resolvedTheme])

  useEffect(() => {
    const root = containerRef.current
    if (!root) return

    // Belt-and-suspenders guard: block any file picker / image / folder trigger inside Desmos
    // so an OS file dialog can never steal focus and trigger an exam security breach.
    const blockDisallowed = (e) => {
      const target = e.target
      if (!target || typeof target.closest !== 'function') return
      if (
        target.matches?.('input[type="file"]') ||
        target.closest?.('.dcg-add-image-btn, .dcg-add-folder-btn, [aria-label*="Image" i], [aria-label*="Folder" i], a[href]')
      ) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    const blockFileDrop = (e) => {
      if (e.dataTransfer?.files?.length) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    root.addEventListener('click', blockDisallowed, true)
    root.addEventListener('dragover', blockFileDrop, true)
    root.addEventListener('drop', blockFileDrop, true)
    return () => {
      root.removeEventListener('click', blockDisallowed, true)
      root.removeEventListener('dragover', blockFileDrop, true)
      root.removeEventListener('drop', blockFileDrop, true)
      if (calcRef.current) {
        calcRef.current.destroy()
      }
    }
  }, [])

  return (
    <div className="w-full h-full relative bg-white dark:bg-[#0A0A0B] overflow-hidden desmos-exam-safe">
      <style jsx global>{`
        .desmos-exam-safe .dcg-add-image-btn,
        .desmos-exam-safe .dcg-add-folder-btn,
        .desmos-exam-safe input[type="file"] {
          display: none !important;
        }
      `}</style>
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 z-10">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="mt-2 text-xs font-bold text-slate-400 uppercase tracking-widest">Initializing Graphing Engine...</p>
        </div>
      )}
      
      <Script 
        src={`https://www.desmos.com/api/v1.9/calculator.js?apiKey=${process.env.NEXT_PUBLIC_DESMOS_API_KEY}`}
        onLoad={initCalc}
        strategy="afterInteractive"
      />
      
      <div 
        ref={containerRef} 
        className="w-full h-full"
        style={{ minHeight: '400px' }}
      />
    </div>
  )
}

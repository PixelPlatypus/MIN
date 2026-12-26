'use client'
import { memo, useMemo } from 'react'
import { InlineMath, BlockMath } from 'react-katex'
import 'katex/dist/katex.min.css'

/**
 * Robust LaTeX renderer.
 *
 * Splits text on $$ ... $$ (block) and $ ... $ (inline) delimiters,
 * renders matched regions with KaTeX, and falls back to plain text on error.
 *
 * Handles:
 *  - Unbalanced / odd $ signs  → treated as literal text
 *  - Malformed LaTeX           → shows raw expression in a code-like span
 *  - Nested braces             → KaTeX handles internally
 */

function safeInline(math, key) {
  try {
    return <InlineMath key={key}>{math}</InlineMath>
  } catch {
    return <code key={key} className="text-red-500 text-xs font-mono">${math}$</code>
  }
}

function safeBlock(math, key) {
  try {
    return <BlockMath key={key}>{math}</BlockMath>
  } catch {
    return <pre key={key} className="text-red-500 text-xs font-mono overflow-x-auto">$${math}$$</pre>
  }
}

/**
 * Tokenise text into plain-text and LaTeX segments.
 * Uses a character-by-character scanner so it handles unbalanced $ gracefully.
 */
function tokenise(text) {
  const tokens = []
  let i = 0
  let buf = ''

  while (i < text.length) {
    // Try $$ block first
    if (text[i] === '$' && text[i + 1] === '$') {
      const start = i + 2
      const end = text.indexOf('$$', start)
      if (end !== -1) {
        if (buf) { tokens.push({ type: 'text', value: buf }); buf = '' }
        tokens.push({ type: 'block', value: text.slice(start, end) })
        i = end + 2
        continue
      }
    }
    // Try $ inline
    if (text[i] === '$') {
      const start = i + 1
      // Find next unescaped $
      let j = start
      let found = false
      while (j < text.length) {
        if (text[j] === '$') { found = true; break }
        // skip escaped dollar (rare but handle)
        if (text[j] === '\\' && text[j + 1] === '$') { j += 2; continue }
        j++
      }
      if (found && j > start) {
        if (buf) { tokens.push({ type: 'text', value: buf }); buf = '' }
        tokens.push({ type: 'inline', value: text.slice(start, j) })
        i = j + 1
        continue
      }
    }
    buf += text[i]
    i++
  }
  if (buf) tokens.push({ type: 'text', value: buf })
  return tokens
}

function renderRichPlainText(text, keyPrefix) {
  // Parse **bold** and `code` inside non-math text segments safely
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`${keyPrefix}-b-${i}`} className="font-bold">{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={`${keyPrefix}-c-${i}`} className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[0.9em] font-semibold">
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={`${keyPrefix}-t-${i}`}>{part}</span>
  })
}

const MathText = memo(function MathText({ text, className = '', block = false }) {
  const tokens = useMemo(() => {
    if (!text && text !== 0) return []
    return tokenise(String(text))
  }, [text])

  if (tokens.length === 0) return null

  return (
    <span className={`whitespace-pre-line ${className}`.trim()}>
      {tokens.map((tok, idx) => {
        if (tok.type === 'block') return safeBlock(tok.value, idx)
        if (tok.type === 'inline') return safeInline(tok.value, idx)
        return <span key={idx}>{renderRichPlainText(tok.value, idx)}</span>
      })}
    </span>
  )
})

export default MathText

// A panel that slides up over the page on phones. The page and the player stay usable, so it is not a modal dialog.
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function BottomSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const from = useRef<number | null>(null)
  const [pull, setPull] = useState(0)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const before = document.activeElement
    close.current?.focus({ preventScroll: true })
    return () => { if (before instanceof HTMLElement) before.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <section className="sheet" aria-label={title} style={pull ? { transform: `translateY(${pull}px)`, transition: 'none' } : undefined}>
      <header className="sheet-bar"
        onPointerDown={e => { if ((e.target as HTMLElement).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = e.clientY }}
        onPointerMove={e => { if (from.current !== null) setPull(Math.max(0, e.clientY - from.current)) }}
        onPointerUp={() => { if (from.current === null) return; from.current = null; if (pull > 90) onClose(); setPull(0) }}
        onPointerCancel={() => { from.current = null; setPull(0) }}>
        <i aria-hidden /><b>{title}</b><button ref={close} className="icon ghost" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>×</button>
      </header>
      <div className="sheet-body">{children}</div>
    </section>
  )
}

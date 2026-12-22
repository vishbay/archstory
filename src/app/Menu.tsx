// A button that opens a small panel under it: closes on Escape, on a click outside, or when an item is chosen.
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function Menu({ label, name, title, on = false, alert = false, align = 'left', list = false, icon = false, children }: {
  label: ReactNode; /** What the panel is, for screen readers. */ name: string; title?: string
  on?: boolean; alert?: boolean; align?: 'left' | 'right'
  /** A list of actions (MenuItem) instead of a panel of controls. */
  list?: boolean
  /** The button shows only an icon, so it is named by `name` and has no arrow. */
  icon?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
      else if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    // capture phase, so a click on the canvas (which stops pointer events bubbling) still closes the panel
    document.addEventListener('pointerdown', close, true); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close, true); document.removeEventListener('keydown', close) }
  }, [open])
  return (
    <div className="tb-menu" ref={box}>
      <button ref={button} className={`${icon ? 'icon ghost' : 'tb-toggle'}${on || alert ? ' on' : ''}${alert ? ' alert' : ''}`} aria-expanded={open} aria-haspopup="dialog"
        aria-label={icon ? name : undefined} title={title} onClick={() => setOpen(o => !o)}>{label}{!icon && ' ▾'}</button>
      {open && (
        <div className={`tb-panel${list ? ' menu-list' : ''}${align === 'right' ? ' right' : ''}`} role="dialog" aria-label={name}
          onClick={e => { if ((e.target as HTMLElement).closest('.menu-item')) setOpen(false) }}>{children}</div>
      )}
    </div>
  )
}

export function MenuItem({ onClick, disabled, title, hint, children }: { onClick: () => void; disabled?: boolean; title?: string; hint?: ReactNode; children: ReactNode }) {
  return <button className="menu-item" disabled={disabled} title={title} onClick={onClick}><span>{children}</span>{hint && <span className="muted">{hint}</span>}</button>
}
export const MenuSep = () => <hr className="menu-sep" />

// The right panel, with an edge you can drag (or move with the arrow keys) to trade reading room for diagram.
import { useRef, type ReactNode } from 'react'
import { PANEL_MIN, type PanelWidth } from './hooks'

export function ResizablePanel({ size, fixed, children }: { size: PanelWidth; /** Stacked under the canvas: full width, nothing to drag. */ fixed: boolean; children: ReactNode }) {
  const from = useRef<{ x: number; w: number } | null>(null)
  if (fixed) return <aside className="right">{children}</aside>
  const at = (x: number) => from.current!.w + from.current!.x - x
  return (
    <aside className="right" style={{ width: size.live }}>
      <div className="panel-grip" role="separator" aria-orientation="vertical" aria-label="Resize the side panel" tabIndex={0}
        aria-valuenow={size.live} aria-valuemin={PANEL_MIN} aria-valuemax={size.max} title="Drag to resize. Double-click to reset"
        onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, w: size.live } }}
        onPointerMove={e => { if (from.current) size.setDrag(at(e.clientX)) }}
        onPointerUp={e => { if (!from.current) return; const w = at(e.clientX), moved = e.clientX !== from.current.x; from.current = null; if (moved) size.set(Math.min(size.max, Math.max(PANEL_MIN, w))) }}
        onPointerCancel={() => { from.current = null; size.setDrag(null) }}
        onDoubleClick={() => size.set(null)}
        onKeyDown={e => {
          const by = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0
          if (!by) return
          e.preventDefault(); e.stopPropagation()   // the arrows also step the player
          size.set(Math.min(size.max, Math.max(PANEL_MIN, size.width + by)))
        }} />
      {children}
    </aside>
  )
}

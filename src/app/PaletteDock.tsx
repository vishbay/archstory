// The component palette: always in view while designing, and searchable by the names people actually type.
import { useState } from 'react'
import { TIERS } from '../model/schema'
import { KINDS, TIER_INFO } from '../model/kinds'
import { searchKinds } from '../practice/quick'

export function Palette({ onAdd }: { onAdd: (kind: string) => void }) {
  const [q, setQ] = useState('')
  const found = searchKinds(q)
  const item = (k: string) => (
    <button key={k} className="pal-item" draggable onClick={() => onAdd(k)} title={`Add ${KINDS[k].label} (click, or drag onto the canvas)`}
      onDragStart={e => { e.dataTransfer.setData('application/x-kind', k); e.dataTransfer.effectAllowed = 'copy' }}>
      <span aria-hidden>{KINDS[k].icon}</span><span className="pal-name">{KINDS[k].label}</span></button>
  )
  return (
    <div className="palette-list">
      <input className="search" value={q} placeholder="redis, kafka, lb…" aria-label="Search components" onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && q.trim() && found[0]) { onAdd(found[0]); setQ('') } else if (e.key === 'Escape') { setQ(''); e.currentTarget.blur() } }} />
      <div className="pal-scroll">
        {q.trim()
          ? found.length ? found.map(item) : <p className="muted small">No component matches.</p>
          : TIERS.map(t => (
            <div key={t} className="pal-group"><span className="palette-tier">{TIER_INFO[t].title}</span>{Object.keys(KINDS).filter(k => KINDS[k].tier === t).map(item)}</div>
          ))}
      </div>
    </div>
  )
}

export function PaletteDock({ onAdd, onHide }: { onAdd: (kind: string) => void; onHide: () => void }) {
  return (
    <section className="palette-dock" aria-label="Components">
      <div className="pal-head"><b>Components</b><button className="icon ghost" aria-label="Hide the components panel" title="Hide (press / to add by typing)" onClick={onHide}>«</button></div>
      <Palette onAdd={onAdd} />
    </section>
  )
}

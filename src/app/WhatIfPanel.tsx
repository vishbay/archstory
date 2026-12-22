// Deep dive: break the learner's own design and see what survives.
import type { Design } from '../model/schema'
import type { Cloud } from '../model/kinds'
import { resilience, zoneName } from '../model/availability'
import { whatIfs } from '../practice/whatif'
import { Seg } from './CanvasToolbar'
import { ImpactList } from './Inspector'

export function WhatIfPanel({ design, cloud, failed, onFail, onSelect }: {
  design: Design; cloud: Cloud; failed: number | null; onFail: (z: number | null) => void; onSelect: (id: string) => void
}) {
  const zones = design.network?.zones ?? 1, list = whatIfs(design)
  const res = failed !== null ? resilience(design, failed, cloud) : null
  if (!design.nodes.length) return <p className="muted">Draw your design first, then break it here.</p>
  return (
    <>
      {zones > 1 && <>
        <h3>Lose a zone</h3>
        <p className="muted small">Pick a zone to fail. The canvas shows what happens to each of your components.</p>
        <Seg label="Fail a zone" value={failed === null ? 'none' : String(failed)} onChange={k => onFail(k === 'none' ? null : Number(k))}
          options={[{ key: 'none', label: 'Nothing' }, ...Array.from({ length: zones }, (_, z) => ({ key: String(z), label: zoneName(z, cloud) }))]} />
        {res && <>
          <table className="kv"><tbody><tr><th>Recovery time</th><td>{res.rto}</td></tr><tr><th>Data loss</th><td>{res.rpo}</td></tr></tbody></table>
          {res.spofs.length > 0 && <div className="card bad"><b>Single points of failure on the request path</b><ul className="reqs">{res.spofs.map(n => <li key={n.id}>{n.label}</li>)}</ul></div>}
          {!design.flows.some(f => f.steps.length) && <p className="muted small">Record a request flow in Design to see which failures users would notice.</p>}
          <details><summary>Per component</summary><ImpactList impacts={res.impacts} cloud={cloud} /></details>
        </>}
      </>}
      {list.length > 0 && <>
        <h3>What if…</h3>
        <p className="muted small">Answer out loud, then write the best points under Notes.</p>
        <ul className="whatifs">{list.map(w => <li key={w.node}><button className="link" onClick={() => onSelect(w.node)}>{w.label}</button><p>{w.question}</p></li>)}</ul>
      </>}
    </>
  )
}

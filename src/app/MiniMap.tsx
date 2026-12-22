import { useMemo } from 'react'
import type { Design } from '../model/schema'
import { colorOf } from '../model/kinds'
import { layoutBands, NODE_H, NODE_W } from '../layout/bands'

/** A miniature of the tier-band canvas: bands, connections and coloured component blocks. */
export function MiniMap({ design }: { design: Design }) {
  const L = useMemo(() => layoutBands(design), [design])
  const W = L.width, H = L.height
  const c = (id: string) => ({ x: L.pos[id].x + NODE_W / 2, y: L.pos[id].y + NODE_H / 2 })
  return (
    <svg className="minimap" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
      {L.bands.map(b => <rect key={b.tier} x={b.x} y={b.y} width={b.w} height={b.h} rx={14} className="mm-band" />)}
      {design.edges.map(e => { const a = c(e.from), z = c(e.to); return <line key={`${e.from}-${e.to}`} x1={a.x} y1={a.y} x2={z.x} y2={z.y} className="mm-edge" /> })}
      {design.nodes.map(n => (
        <rect key={n.id} x={L.pos[n.id].x} y={L.pos[n.id].y} width={NODE_W} height={NODE_H} rx={12}
          className="mm-node" style={{ stroke: colorOf(n) }} />
      ))}
    </svg>
  )
}

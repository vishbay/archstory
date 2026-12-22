// The one toolbar above the canvas, shared by Explore and Practice: view switches on the left,
// layers and availability in the middle, editing actions and the More menu on the right.
import { useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useReactFlow, useStoreApi } from '@xyflow/react'
import type { Cloud } from '../model/kinds'
import { zoneName } from '../model/availability'
import { exportCanvasImage } from './exportImage'
import { notify } from './confirm'
import { BarContext } from './barSlot'
import { Menu, MenuItem } from './Menu'

export function Toolbar({ children, barRef }: { children: ReactNode; barRef?: (el: HTMLDivElement | null) => void }) {
  const { slot, merged, focus } = useContext(BarContext)
  if (focus || (merged && !slot)) return null
  const bar = <div ref={barRef} className="toolbar" role="toolbar" aria-label="Canvas">{children}</div>
  return merged ? createPortal(bar, slot!) : bar
}
export const ToolbarSpacer = () => <span className="spacer" />

export function Seg<K extends string>({ label, value, onChange, options }: {
  label: string; value: K; onChange: (k: K) => void
  options: { key: K; label: string; disabled?: boolean; title?: string }[]
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.key} className={value === o.key ? 'on' : ''} aria-pressed={value === o.key} disabled={o.disabled} title={o.title}
          onClick={() => onChange(o.key)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Toggle({ on, onClick, disabled, title, children }: { on: boolean; onClick: () => void; disabled?: boolean; title?: string; children: ReactNode }) {
  return (
    <button className={`tb-switch${on ? ' on' : ''}`} role="switch" aria-checked={on} disabled={disabled} title={title} onClick={onClick}>
      <span className="sw" aria-hidden><i /></span>{children}
    </button>
  )
}

/** Save the canvas as a PNG. Must sit inside the ReactFlowProvider of the canvas it saves. */
export function ExportImageItem({ title, disabled }: { title: string; disabled?: boolean }) {
  const rf = useReactFlow()
  const store = useStoreApi()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try { await exportCanvasImage(rf.getNodes(), title, store.getState().domNode) } catch (e) { void notify('Could not save the image', e instanceof Error ? e.message : undefined) }
    setBusy(false)
  }
  return <MenuItem disabled={disabled || busy} title="Save the canvas as a PNG to paste into notes or docs" onClick={run} hint="PNG">Export image</MenuItem>
}

/** What the canvas shows on top of the components: network, monitoring, and whose product names. */
export function LayersMenu({ cloud, onCloud, on, children }: { cloud: Cloud; onCloud: (c: Cloud) => void; /** Any layer is on. */ on: boolean; children?: ReactNode }) {
  return (
    <Menu label={<span className="layers-label">Layers{cloud !== 'neutral' && ` · ${cloud.toUpperCase()}`}</span>} name="Layers and cloud names" title="Network, monitoring, and AWS or GCP names" on={on}>
      {children && <><span className="tb-label">Show</span><div className="row layer-toggles">{children}</div></>}
      <span className="tb-label">Names</span>
      <Seg label="Cloud" value={cloud} onChange={onCloud} options={[{ key: 'neutral', label: 'Neutral' }, { key: 'aws', label: 'AWS' }, { key: 'gcp', label: 'GCP' }]} />
    </Menu>
  )
}

export function MoreMenu({ children }: { children: ReactNode }) {
  return <Menu icon list align="right" name="More actions"
    label={<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden><circle cx="3" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" /><circle cx="13" cy="8" r="1.5" /></svg>} title="Export, import and settings">{children}</Menu>
}

/** Zone layout, zone failure and entry zone, folded into one small menu so the toolbar stays one row. */
export function AvailabilityMenu({ zoneCount, cloud, zonesView, onZonesView, failed, onFailed, home, onHome }: {
  zoneCount: number; cloud: Cloud
  zonesView: boolean; onZonesView: (v: boolean) => void
  failed: number | null; onFailed: (z: number | null) => void
  home: number; onHome: (z: number) => void
}) {
  const zones = Array.from({ length: zoneCount }, (_, i) => i)
  const summary = [zonesView ? 'Zones view' : 'Zones', failed !== null && `${zoneName(failed, cloud)} down`].filter(Boolean).join(' · ')
  return (
    <Menu label={summary} on={zonesView} alert={failed !== null} title="Availability zones: layout, failure, entry zone" name="Availability zones">
      <span className="tb-label">Layout</span>
      <Seg label="Layout" value={zonesView ? 'zones' : 'tiers'} onChange={k => onZonesView(k === 'zones')}
        options={[{ key: 'tiers', label: 'Tiers', title: 'One box per component' }, { key: 'zones', label: 'Zones', title: 'One column per availability zone' }]} />
      <span className="tb-label">Fail a zone</span>
      <Seg label="Fail a zone" value={failed === null ? 'none' : String(failed)} onChange={k => onFailed(k === 'none' ? null : Number(k))}
        options={[{ key: 'none', label: 'Nothing' }, ...zones.map(z => ({ key: String(z), label: zoneName(z, cloud) }))]} />
      {zonesView && (
        <>
          <span className="tb-label">Request enters</span>
          <Seg label="Request enters" value={String(home)} onChange={k => onHome(Number(k))}
            options={zones.map(z => ({ key: String(z), label: zoneName(z, cloud) }))} />
        </>
      )}
    </Menu>
  )
}

/** Regions layout and region failure, for designs with a regions section. */
export function RegionsMenu({ names, regionsView, onRegionsView, failed, onFailed }: {
  names: string[]
  regionsView: boolean; onRegionsView: (v: boolean) => void
  failed: number | null; onFailed: (r: number | null) => void
}) {
  const summary = [regionsView ? 'Regions view' : 'Regions', failed !== null && `${names[failed]} down`].filter(Boolean).join(' · ')
  return (
    <Menu label={summary} on={regionsView} alert={failed !== null} title="Regions: layout and region failure" name="Regions">
      <span className="tb-label">Layout</span>
      <Seg label="Layout" value={regionsView ? 'regions' : 'tiers'} onChange={k => onRegionsView(k === 'regions')}
        options={[{ key: 'tiers', label: 'Tiers', title: 'One box per component' }, { key: 'regions', label: 'Regions', title: 'One box per region, global services outside' }]} />
      <span className="tb-label">Fail a region</span>
      <Seg label="Fail a region" value={failed === null ? 'none' : String(failed)} onChange={k => onFailed(k === 'none' ? null : Number(k))}
        options={[{ key: 'none', label: 'Nothing' }, ...names.map((n, i) => ({ key: String(i), label: n }))]} />
    </Menu>
  )
}

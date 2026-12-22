// What the address bar says about where the learner is, and when moving there is a new page in the browser's history.

export type Mode = 'home' | 'explore' | 'practice' | 'hood' | 'guide'
export type View = 'canvas' | 'timeline'

export interface Page {
  mode: Mode
  /** The design or protocol on screen (Explore and Under the hood). */
  design?: string
  /** The practice problem. */
  problem?: string
  flow?: string
  view?: View
  network?: boolean; zones?: boolean; regions?: boolean; monitoring?: boolean
}

/** Read a page from a query string. `protocols` is empty while Under the hood is locked, so its links fall back to Explore. */
export function readPage(search: string, protocols: string[]): Page {
  const q = new URLSearchParams(search)
  const mode = q.get('mode'), d = q.get('d') ?? undefined
  if (mode === 'practice') return { mode, problem: q.get('p') ?? undefined }
  if (mode === 'guide') return { mode }
  const rest = { flow: q.get('f') ?? undefined, view: q.get('view') === 'timeline' ? 'timeline' as const : q.get('view') === 'canvas' ? 'canvas' as const : undefined }
  if (protocols.length && ((d && protocols.includes(d)) || mode === 'hood')) return { mode: 'hood', design: d && protocols.includes(d) ? d : protocols[0], ...rest }
  if (!d) return { mode: 'home' }
  const on = (k: string) => q.get(k) === '1'
  return { mode: 'explore', design: d, ...rest, network: on('net'), zones: on('zones'), regions: on('regions'), monitoring: on('mon') }
}

export function pageSearch(p: Page): string {
  const q = new URLSearchParams()
  if (p.mode === 'practice') { q.set('mode', 'practice'); if (p.problem) q.set('p', p.problem) }
  else if (p.mode === 'guide') q.set('mode', 'guide')
  else if (p.mode !== 'home') {
    if (p.mode === 'hood') q.set('mode', 'hood')
    if (p.design) q.set('d', p.design)
    if (p.flow) q.set('f', p.flow)
    if (p.view) q.set('view', p.view)
    if (p.mode === 'explore') {
      if (p.network) q.set('net', '1')
      if (p.zones) q.set('zones', '1')
      if (p.regions) q.set('regions', '1')
      if (p.monitoring) q.set('mon', '1')
    }
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** Two pages with the same key are one history entry: changing the flow, view or layers does not add a Back step. */
export const pageKey = (p: Page) => `${p.mode}/${p.mode === 'practice' ? p.problem : p.design ?? ''}`

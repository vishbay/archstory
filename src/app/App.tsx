import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './app.css'
import { LIBRARY } from '../library'
import { PROTOCOLS } from '../protocols'
import { getLab, useLab } from './labs'
import { parseDesign, type Design } from '../model/schema'
import type { Cloud } from '../model/kinds'
import { keyIsTaken, panelInsets, usePanelWidth, useBars, store, storeKv, usePlayer, useTheme, useViewportWidth } from './hooks'
import { BandCanvas, type ZoneState } from './BandCanvas'
import { AvailabilityMenu, ExportImageItem, LayersMenu, MoreMenu, RegionsMenu, Seg, Toggle, Toolbar, ToolbarSpacer } from './CanvasToolbar'
import { AppBar, AppMenuItems } from './AppBar'
import { BarContext, mergeAt } from './barSlot'
import { MenuItem, MenuSep } from './Menu'
import { pageKey, pageSearch, readPage, type Mode, type Page, type View } from './pageUrl'
import { ResizablePanel } from './ResizablePanel'
import { layoutZones, resolveFlow } from '../layout/zones'
import { layoutRegions } from '../layout/regions'
import { homeRegion } from '../model/regions'
import { Timeline } from './Timeline'
import { PlayerBar, PredictSwitch } from './PlayerBar'
import { Inspector, type InspectorTab } from './Inspector'
import { ImportDialog } from './ImportDialog'
import { GenerateDialog } from './GenerateDialog'
import { AiSettings } from './AiSettings'
import { EstimateDialog } from './EstimateDialog'
import { DrillDialog } from './Questions'
import { onOpenDrill, type DrillRequest } from './useDeck'
import { usePredict } from './usePredict'
import { PredictStep } from './PredictStep'
import { BottomSheet } from './BottomSheet'
import { BriefActions, BriefPanel } from './BriefPanel'
import { onOpenAiSettings } from './useAiConfig'
import { JsonDialog } from './JsonDialog'
import { DesignPicker } from './DesignPicker'
import { Practice } from './Practice'
import { Home } from './Home'
import { noteRecent } from '../practice/study'
import { Tour } from './Tour'
import { EXPLORE_TOUR, PRACTICE_TOUR } from './tourSteps'
import { ConfirmDialog } from './ConfirmDialog'
import { ProfileCard } from './ProfileCard'
import { DiscussDialog } from './DiscussDialog'
import { InterviewGuide } from './InterviewGuide'

const MINE_KEY = 'archstory.myDesigns'

const loadMine = (): Design[] =>
  store.get<unknown[]>(MINE_KEY, []).flatMap(raw => { const r = parseDesign(raw); return r.ok ? [r.design] : [] })

// Under the hood is a labs feature: while it is locked, protocol links fall back like an unknown design.
const protocolIds = () => (getLab('underhood') ? PROTOCOLS.map(p => p.id) : [])
// A bare URL opens the home page; links with a design or a practice problem open that directly.
const start = readPage(location.search, protocolIds())

export function App() {
  const theme = useTheme()
  const [mine, setMine] = useState(loadMine)
  const all = [...LIBRARY, ...mine]
  const [designId, setDesignId] = useState(() => (start.mode === 'explore' && start.design) || LIBRARY[0].id)
  const hoodOn = useLab('underhood')
  const [protoId, setProtoId] = useState(() => (start.mode === 'hood' && start.design) || (PROTOCOLS[0]?.id ?? ''))
  const [rawMode, setMode] = useState<Mode>(start.mode)
  // Switching the lab off while watching a protocol drops back to Explore.
  const mode: Mode = rawMode === 'hood' && (!hoodOn || !PROTOCOLS.length) ? 'explore' : rawMode
  const hood = mode === 'hood'
  const homeLike = mode === 'home' || mode === 'guide'   // pages with no design on the canvas
  const [tour, setTour] = useState<'explore' | 'practice' | null>(null)
  useEffect(() => {
    if (mode === 'home' || mode === 'guide' || mode === 'hood' || store.get(`archstory.tour.${mode}`, false)) return
    const t = setTimeout(() => setTour(mode), 700)   // let the canvas lay out before measuring targets
    return () => clearTimeout(t)
  }, [mode])
  const endTour = () => { if (tour) store.set(`archstory.tour.${tour}`, true); setTour(null) }
  const [problemId, setProblemId] = useState(() => start.problem ?? 'url-shortener')
  const [generating, setGenerating] = useState(false)
  const [picking, setPicking] = useState(false)
  const [jsonOf, setJsonOf] = useState<Design | null>(null)
  const system = all.find(d => d.id === designId) ?? LIBRARY[0]
  const design = hood ? PROTOCOLS.find(p => p.id === protoId) ?? PROTOCOLS[0] : system
  const [flowId, setFlowId] = useState(() => start.flow ?? '')
  const flow = design.flows.find(f => f.id === flowId) ?? design.flows[0]
  const [sysView, setSysView] = useState<View>(() => (start.mode === 'explore' && start.view) || 'canvas')
  // Protocols open on the Timeline; the Architecture view stays one click away.
  const [hoodView, setHoodView] = useState<View>(() => (start.mode === 'hood' && start.view) || 'timeline')
  const view = hood ? hoodView : sysView, setView = hood ? setHoodView : setSysView
  const [network, setNetwork] = useState(!!start.network)
  const [zonesView, setZonesView] = useState(!!start.zones)
  const [monitoring, setMonitoring] = useState(!!start.monitoring)
  const [regionsView, setRegionsView] = useState(!!start.regions)
  const [failed, setFailed] = useState<number | null>(null)
  const [failedRegion, setFailedRegion] = useState<number | null>(null)
  const [home, setHome] = useState(1)
  const [cloud, setCloud] = useState<Cloud>(() => store.get('archstory.cloud', 'neutral'))
  const [selected, setSelected] = useState<string | null>(null)
  const [tab, setTab] = useState<InspectorTab>(start.flow ? 'step' : 'brief')   // a new design opens on what it has to do; playing moves on to the flow
  const [rightPref, setRightOpen] = useState(() => store.get('archstory.right', true))
  const [focusPref, setFocus] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [importing, setImporting] = useState(false)
  const [importText, setImportText] = useState('')
  const [aiOpen, setAiOpen] = useState(false)
  const [estimating, setEstimating] = useState(false)
  const [asking, setAsking] = useState(false)
  const [drill, setDrill] = useState<(DrillRequest & { n: number }) | null>(null)   // `n` makes asking again start again
  useEffect(() => onOpenDrill(r => setDrill(d => ({ ...r, n: (d?.n ?? 0) + 1 }))), [])
  useEffect(() => onOpenAiSettings(() => setAiOpen(true)), [])
  const predict = usePredict(design, flow, !hood)
  const player = usePlayer(flow?.steps.length ?? 0, `${design.id}/${flow?.id}`, predict.stops)
  const viewport = useViewportWidth()
  // The stacked small-screen layout puts both panels under the canvas and always shows them, so there is nothing to toggle.
  const stacked = viewport <= 900
  // On a phone the steps lead, and the diagram and brief slide up over them.
  const phone = viewport <= 600 && (mode === 'explore' || mode === 'hood')
  const [sheet, setSheet] = useState<'diagram' | 'brief' | null>(null)
  const focus = focusPref && !stacked && !homeLike
  const rightOpen = (rightPref && !focus) || stacked
  const modes: { key: Mode; label: string; title?: string }[] = [{ key: 'explore', label: 'Explore' }, { key: 'practice', label: 'Practice' },
    ...(hoodOn && PROTOCOLS.length ? [{ key: 'hood' as const, label: 'Under the hood', title: 'Labs preview: step-by-step timelines of how network protocols work' }] : [])]
  const merged = !stacked && viewport >= mergeAt(mode, modes.length)
  const barState = useMemo(() => ({ slot, merged, focus }), [slot, merged, focus])
  const panel = usePanelWidth(viewport)
  const bar = useBars(viewport, merged, focus)
  const insets = { ...panelInsets(viewport, 12, rightOpen, panel.width), top: bar.bars }
  const started = player.step >= 0
  const [wasStarted, setWasStarted] = useState(started)
  if (wasStarted !== started) { setWasStarted(started); if (started && tab === 'brief') setTab('step') }   // only as it starts: the Brief stays open if reopened
  const net = network && !!design.network
  const zoneCount = design.network?.zones ?? 1
  const failedZone = net && failed !== null && failed < zoneCount ? failed : null
  const homeZone = Math.min(home, zoneCount - 1)
  const zl = useMemo(() => (net && zoneCount > 1 ? layoutZones(design, failedZone) : null), [design, net, zoneCount, failedZone])
  const hops = useMemo(() => (zl && flow ? resolveFlow(zl, flow, homeZone, failedZone) : null), [zl, flow, homeZone, failedZone])
  const zoneState: ZoneState = { failed: failedZone, home: homeZone, zl, hops }
  // The regions view reuses the zones machinery with one column group per region.
  const regionCount = design.regions?.regions.length ?? 0
  const regionDown = failedRegion !== null && failedRegion < regionCount ? failedRegion : null
  const regionsOn = regionsView && regionCount > 0
  const rl = useMemo(() => (regionsOn ? layoutRegions(design, regionDown) : null), [design, regionsOn, regionDown])
  const rhops = useMemo(() => (rl && flow ? resolveFlow(rl, flow, homeRegion(design), regionDown) : null), [rl, flow, design, regionDown])
  const zone: ZoneState = rl ? { failed: regionDown, home: homeRegion(design), zl: rl, hops: rhops } : zoneState

  // The address follows the page. Moving to another page or design adds a history entry, so the browser's Back button
  // returns to it; changing the flow, view or layers only updates the current entry.
  const page: Page = mode === 'practice' ? { mode, problem: problemId } : homeLike ? { mode }
    : { mode, design: design.id, flow: flow?.id, view, network, zones: zonesView, regions: regionsView, monitoring }
  const key = pageKey(page), search = pageSearch(page)
  const at = mode === 'practice' ? problemId : mode === 'explore' ? system.id : null
  useEffect(() => { if (at && (mode === 'practice' || mode === 'explore')) noteRecent(storeKv, { id: at, mode, at: Date.now() }) }, [at, mode])
  const shownKey = useRef<string | null>(null)   // null: the browser already moved (first load, Back or Forward)
  const [pops, setPops] = useState(0)
  useEffect(() => {
    const moved = shownKey.current !== null && shownKey.current !== key
    shownKey.current = key
    history[moved ? 'pushState' : 'replaceState'](null, '', location.pathname + search)
  }, [key, search, pops])
  useEffect(() => {
    const onPop = () => {
      const p = readPage(location.search, protocolIds())
      shownKey.current = null; setPops(n => n + 1)
      setMode(p.mode); setSelected(null); setPicking(false)
      if (p.mode === 'practice') { if (p.problem) setProblemId(p.problem); return }
      if (p.mode === 'home' || p.mode === 'guide') return
      setFlowId(p.flow ?? ''); setTab('brief')
      if (p.mode === 'hood') { if (p.design) setProtoId(p.design); setHoodView(p.view ?? 'timeline'); return }
      if (p.design) setDesignId(p.design)
      setSysView(p.view ?? 'canvas'); setNetwork(!!p.network); setZonesView(!!p.zones); setRegionsView(!!p.regions); setMonitoring(!!p.monitoring)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !homeLike) { e.preventDefault(); setPicking(true); return }
      if (homeLike || stacked || keyIsTaken(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.toLowerCase() === 'f') setFocus(f => !f)
      else if (e.key === 'Escape' && mode !== 'practice') setFocus(false)   // in Practice, Escape ends connecting and recording
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [homeLike, stacked, mode])
  useEffect(() => { store.set('archstory.cloud', cloud) }, [cloud])
  useEffect(() => { store.set('archstory.right', rightPref) }, [rightPref])

  const open = (id: string) => { setDesignId(id); setFlowId(''); setSelected(null); setTab('brief') }
  const openProto = (id: string) => { setProtoId(id); setFlowId(''); setSelected(null); setTab('brief'); setHoodView('timeline') }
  const select = (id: string | null) => { setSelected(id); if (id) { setSheet(null); setTab(t => (t === 'monitoring' || t === 'questions' ? t : 'component')); setRightOpen(true) } }
  /** Switching mode keeps the learner on the same problem. */
  const goTo = (m: Mode) => {
    if (m === mode) return
    setSelected(null)
    if (m === 'practice') setProblemId(system.id)
    if (m === 'explore' && mode === 'practice' && problemId !== designId) open(problemId)
    setMode(m)
  }
  const saveMine = (list: Design[]) => { setMine(list); store.set(MINE_KEY, list) }
  const importDesign = (d: Design) => {
    const id = LIBRARY.some(x => x.id === d.id) ? `${d.id}-mine` : d.id
    saveMine([...mine.filter(x => x.id !== id), { ...d, id }])
    setImporting(false); open(id); setMode('explore')
  }
  const exportDesign = (d: Design = design) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${d.id}.json` })
    a.click(); URL.revokeObjectURL(url)
  }
  // Five quick clicks on the logo show the author's GitHub card.
  const [profile, setProfile] = useState(false)
  const clicks = useRef<number[]>([])
  const logoClick = () => {
    const now = Date.now(), c = clicks.current
    clicks.current = c.length && now - c[c.length - 1] < 600 ? [...c, now] : [now]   // a slower click starts a new run
    if (clicks.current.length >= 5) { clicks.current = []; setProfile(true) }
  }
  const barTitle = mode === 'practice' ? (all.find(d => d.id === problemId) ?? LIBRARY[0]).meta.title : design.meta.title
  const appMenu = <AppMenuItems theme={theme} />
  const closeSheet = useCallback(() => setSheet(null), [])
  const brief = { onCalculator: () => setEstimating(true), onAsk: () => setAsking(true), onPractice: hood ? undefined : () => goTo('practice') }
  const guess = flow && <PredictStep design={design} flow={flow} cloud={cloud} player={player} predict={predict} />
  const inspector = (
    <Inspector design={design} flow={flow} player={player} cloud={cloud} network={net} monitoring={monitoring} zone={zonesView || rl ? zone : { ...zone, hops: null }} regionFailed={regionDown} selected={selected}
      tab={tab} onTab={setTab} onFlow={setFlowId} onSelect={select} hideAhead={predict.on} brief={phone ? undefined : brief} />
  )
  /** The toolbar and the diagram: the middle of the window, or the Diagram sheet on a phone. */
  const stage = (
    <>
      <Toolbar barRef={bar.ref}>
        <Seg label="View" value={view} onChange={setView}
          options={[{ key: 'canvas', label: 'Architecture' }, { key: 'timeline', label: 'Timeline', disabled: !flow }]} />
        {!hood && (
          <LayersMenu cloud={cloud} onCloud={setCloud} on={view === 'canvas' && (net || (monitoring && !!design.observability))}>
            {view === 'canvas' && <>
              <Toggle on={net} disabled={!design.network} onClick={() => setNetwork(v => !v)}
                title={design.network ? 'Show VPC, subnets and availability zones' : 'This design has no network section'}>Network</Toggle>
              <Toggle on={monitoring && !!design.observability} disabled={!design.observability}
                onClick={() => { setMonitoring(v => !v); if (!monitoring) { setTab('monitoring'); setRightOpen(true) } }}
                title={design.observability ? 'Show where telemetry comes from, SLOs, alerts and what to watch' : 'This design has no monitoring section'}>Monitoring</Toggle>
            </>}
          </LayersMenu>
        )}
        {view === 'canvas' && !hood && net && zoneCount > 1 && (
          <AvailabilityMenu zoneCount={zoneCount} cloud={cloud} zonesView={zonesView && !regionsOn} onZonesView={v => { setZonesView(v); if (v) setRegionsView(false) }}
            failed={failedZone} onFailed={setFailed} home={homeZone} onHome={setHome} />
        )}
        {view === 'canvas' && !hood && design.regions && (
          <RegionsMenu names={design.regions.regions.map(r => r.name)} regionsView={regionsOn}
            onRegionsView={v => { setRegionsView(v); if (v) { setZonesView(false); setTab('regions'); setRightOpen(true) } }}
            failed={regionDown} onFailed={r => { setFailedRegion(r); if (r !== null) { setTab('regions'); setRightOpen(true) } }} />
        )}
        <ToolbarSpacer />
        <MoreMenu>
          <ExportImageItem title={design.meta.title} disabled={view !== 'canvas'} />
          <MenuItem onClick={() => exportDesign()} hint="JSON">Export {hood ? 'protocol' : 'design'}</MenuItem>
          <MenuItem onClick={() => setJsonOf(design)}>View JSON</MenuItem>
          {!hood && <>
            <MenuSep />
            <MenuItem onClick={() => { setImportText(''); setImporting(true) }} title="Add any other system design question as a JSON design, then explore and practise it">Import a design</MenuItem>
            <MenuItem onClick={() => setGenerating(true)} title="Writes a prompt for ChatGPT, Claude, Gemini or any assistant to make a new design">Make a design with AI</MenuItem>
          </>}
          {appMenu}
        </MoreMenu>
      </Toolbar>
      <div className="stage-body">
        {view === 'timeline' && flow
          ? <Timeline hideAhead={predict.on} design={design} flow={flow} player={player} cloud={cloud} onSelect={select} />
          : <BandCanvas design={design} flow={flow} player={player} cloud={cloud} network={network} monitoring={monitoring} selected={selected}
                zonesView={zonesView} zone={zone} regionFailed={regionDown} insets={insets} captionDetail={!rightOpen || stacked} narrow={phone}
                onSelect={select} colorMode={theme.resolved} />}
      </div>
    </>
  )
  return (
    <BarContext value={barState}>
    <div className={homeLike ? 'app home-mode' : `app${rightOpen ? '' : ' no-right'}${merged ? ' one-bar' : ''}${focus ? ' focus' : ''}${phone ? ' phone' : ''}`}
      style={!homeLike && !stacked && rightOpen ? { '--pr': `${panel.live + 20}px` } as CSSProperties : undefined}>
      {focus
        ? <button className="focus-exit" onClick={() => setFocus(false)} title="Show the panels and toolbar again (F)">Exit focus <kbd>F</kbd></button>
        : <AppBar mode={mode} title={barTitle} modes={modes} onMode={goTo} theme={theme} slotRef={merged && !homeLike ? setSlot : undefined}
            onHome={() => { setMode('home'); logoClick() }} onGuide={() => setMode('guide')} onPick={() => setPicking(true)}
            right={!homeLike && !stacked ? { open: rightOpen, toggle: () => setRightOpen(o => !o) } : undefined}
            onFocus={!homeLike && !stacked ? () => setFocus(true) : undefined} />}

      {mode === 'guide' ? (
        <main className="home-main">
          <InterviewGuide onPractice={() => { setProblemId(LIBRARY.find(d => d.id === 'url-shortener')?.id ?? LIBRARY[0].id); setMode('practice') }}
            onExplore={() => { open(LIBRARY.find(d => d.id === 'url-shortener')?.id ?? LIBRARY[0].id); setMode('explore') }}
            onHome={() => setMode('home')} />
        </main>
      ) : mode === 'home' ? (
        <main className="home-main">
          <Home library={LIBRARY} mine={mine} protocols={hoodOn ? PROTOCOLS : []}
            onWatch={id => { openProto(id); setMode('hood') }}
            onExplore={id => { open(id); setMode('explore') }}
            onPractice={id => { setProblemId(id); setMode('practice') }}
            onGuide={() => setMode('guide')}
            onImport={() => { setImportText(''); setImporting(true) }} onGenerate={() => setGenerating(true)}
            onTour={() => { store.set('archstory.tour.explore', false); open(LIBRARY.find(d => d.id === 'url-shortener')?.id ?? LIBRARY[0].id); setRightOpen(true); setMode('explore'); setTour('explore') }} />
        </main>
      ) : mode === 'practice' ? (
        <Practice key={problemId} problems={all} problemId={problemId} cloud={cloud} colorMode={theme.resolved}
          rightOpen={rightOpen} panel={panel} onCloud={setCloud} appMenu={appMenu} onExport={exportDesign} onViewJson={setJsonOf} />
      ) : phone ? (
        <ReactFlowProvider>
          <ResizablePanel size={panel} fixed>{inspector}</ResizablePanel>
          <footer className="phone-dock">
            {sheet === 'diagram' && <BottomSheet title="Diagram" onClose={closeSheet}>{stage}</BottomSheet>}
            {sheet === 'brief' && <BottomSheet title={hood ? 'Key ideas' : 'Brief'} onClose={closeSheet}>
              <div className="panel-body"><BriefPanel design={design} cloud={cloud} onCalculator={brief.onCalculator} /></div>
              <BriefActions design={design} onAsk={brief.onAsk} onPractice={brief.onPractice} />
            </BottomSheet>}
            <div className="phone-tabs">
              <button aria-expanded={sheet === 'diagram'} className={sheet === 'diagram' ? 'on' : ''} onClick={() => setSheet(x => (x === 'diagram' ? null : 'diagram'))}>Diagram</button>
              <button aria-expanded={sheet === 'brief'} className={sheet === 'brief' ? 'on' : ''} onClick={() => setSheet(x => (x === 'brief' ? null : 'brief'))}>{hood ? 'Key ideas' : 'Brief'}</button>
              <span className="spacer" />
              {predict.available && <PredictSwitch predict={predict} player={player} />}
            </div>
            <PlayerBar flows={design.flows} flow={flow} onFlow={setFlowId} player={player} above={guess} />
          </footer>
        </ReactFlowProvider>
      ) : (<>
      <ReactFlowProvider>
      <main className="stage" style={{ '--bars': `${bar.bars}px` } as CSSProperties}>
        {stage}
        <PlayerBar flows={design.flows} flow={flow} onFlow={setFlowId} player={player} predict={predict} above={guess} />
      </main>
      </ReactFlowProvider>

      {rightOpen && <ResizablePanel size={panel} fixed={stacked}>{inspector}</ResizablePanel>}
      </>)}

      {jsonOf && <JsonDialog design={jsonOf} onClose={() => setJsonOf(null)} onDownload={() => exportDesign(jsonOf)} />}
      {importing && <ImportDialog initialText={importText} onClose={() => { setImporting(false); setImportText('') }} onImport={importDesign} />}
      {aiOpen && <AiSettings onClose={() => setAiOpen(false)} />}
      {asking && <DiscussDialog design={design} flowId={flow?.id} onClose={() => setAsking(false)} />}
      <ConfirmDialog />
      {profile && <ProfileCard onClose={() => setProfile(false)} />}
      {estimating && <EstimateDialog problem={design} cloud={cloud} onClose={() => setEstimating(false)} />}
      {drill && <DrillDialog key={drill.n} designs={[...LIBRARY, ...mine]} onlyId={drill.id} topic={drill.topic} onClose={() => setDrill(null)} />}
      {picking && <DesignPicker kind={hood ? 'protocol' : 'system'} library={hood ? PROTOCOLS : LIBRARY} mine={hood ? [] : mine}
        currentId={mode === 'practice' ? problemId : design.id} onClose={() => setPicking(false)}
        onOpen={id => { if (mode === 'practice') setProblemId(id); else if (hood) openProto(id); else { open(id); setMode('explore') } }}
        onDelete={id => { saveMine(mine.filter(d => d.id !== id)); if (id === design.id) open(LIBRARY[0].id); if (id === problemId) setProblemId(LIBRARY[0].id) }} />}
      {generating && <GenerateDialog example={LIBRARY.find(d => d.id === 'url-shortener') ?? LIBRARY[0]}
        onClose={() => setGenerating(false)} onPasteAnswer={reply => { setGenerating(false); setImportText(reply ?? ''); setImporting(true) }}
        onGenerated={d => { setGenerating(false); importDesign(d) }} />}
      {tour && <Tour key={tour} steps={tour === 'explore' ? EXPLORE_TOUR : PRACTICE_TOUR} onDone={endTour} />}
    </div>
    </BarContext>
  )
}

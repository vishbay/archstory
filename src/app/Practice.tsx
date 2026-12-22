// Practice mode: answer a library or imported problem in the order of an interview. The first three steps are for
// writing; from Design on, the learner draws on the same tier-band canvas as Explore, records request flows by clicking
// components, stresses the design, and then checks it against the reference.
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { attemptReport } from '../practice/report'
import { edgeId, type Design } from '../model/schema'
import type { Cloud } from '../model/kinds'
import { isTelemetry } from '../model/observability'
import { addFlow, addNode, addNote, appendStep, connect, emptyObservability, removeEdge, removeNode } from '../practice/attempt'
import { runChecks } from '../practice/checks'
import { compareDesigns } from '../practice/compare'
import { applySkeleton, duplicateNode, SKELETONS } from '../practice/quick'
import { isStep, STEPS, stepStates, type NextAction, type StepId } from '../practice/steps'
import { end as endTimed, isRunning, nextPhase, pause as pauseTimed, resume as resumeTimed, startSession, toggleTick, type TimedSession } from '../practice/timed'
import { BandCanvas, type EditProps, type ZoneState } from './BandCanvas'
import { ExportImageItem, LayersMenu, MoreMenu, Seg, Toggle, Toolbar, ToolbarSpacer } from './CanvasToolbar'
import { BarContext } from './barSlot'
import { askConfirm } from './confirm'
import { downloadText } from './files'
import { keyIsTaken, panelInsets, store, useBars, useNow, usePlayer, useViewportWidth, type PanelWidth } from './hooks'
import { Inspector, type InspectorTab } from './Inspector'
import { MenuItem, MenuSep } from './Menu'
import { PaletteDock } from './PaletteDock'
import { PhaseStepper, TimedStartDialog, type TimedControls } from './PhaseStepper'
import { PlayerBar } from './PlayerBar'
import { PracticeInspector } from './PracticeInspector'
import { tabsFor, type PracticeTab } from './practiceTabs'
import { QuickAdd, Shortcuts } from './QuickAdd'
import { ResizablePanel } from './ResizablePanel'
import { Timeline } from './Timeline'
import { useAnswer } from './useAnswer'
import { ApiSheet, ClarifyBoard, EstimateSheet } from './Worksheets'

const NO_ZONES: ZoneState = { failed: null, home: 0, zl: null, hops: null }
/** Side by side needs this much canvas between the floating panels: two panes of about 360px. */
const SIDE_MIN = 720
/** Width of the step rail and the palette, with the gaps around them (see .rail and .palette-dock). */
const RAIL_W = 114, DOCK_W = 194
const NONE = new Set<string>()

export function Practice({ problems, problemId, cloud, colorMode, rightOpen, panel, onCloud, appMenu, onExport, onViewJson }: {
  problems: Design[]; problemId: string; cloud: Cloud; colorMode: 'light' | 'dark'
  rightOpen: boolean; panel: PanelWidth; onCloud: (c: Cloud) => void
  /** App-wide items at the end of the More menu. */
  appMenu: ReactNode
  onExport: (d: Design) => void; onViewJson: (d: Design) => void
}) {
  const ref = problems.find(d => d.id === problemId) ?? problems[0]
  const [selected, setSelected] = useState<string | null>(null)
  const [picked, setPicked] = useState<{ from: string; to: string } | null>(null)
  const [flowId, setFlowId] = useState('')
  const [recording, setRecording] = useState(false)
  const [recFrom, setRecFrom] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [connFrom, setConnFrom] = useState<string | null>(null)
  const stopRecording = () => { setRecording(false); setRecFrom(null) }
  const stopConnecting = () => { setConnecting(false); setConnFrom(null) }
  const deselect = () => { setSelected(null); setPicked(null) }
  const answer = useAnswer(ref, problems, () => { deselect(); stopRecording(); stopConnecting(); setFlowId('') })
  const { attempt, setAttempt } = answer

  const stepKey = `archstory.step.${ref.id}`
  const [step, setStepState] = useState<StepId>(() => { const s = store.get<unknown>(stepKey, null); return isStep(s) ? s : attempt.nodes.length ? 'design' : 'clarify' })
  const [tab, setTab] = useState<PracticeTab>(() => tabsFor(step, false, false)[0])
  const [refTab, setRefTab] = useState<InspectorTab>('step')
  const [whose, setWhose] = useState<'mine' | 'ref' | 'side'>('mine')
  const [view, setView] = useState<'canvas' | 'timeline'>('canvas')
  const [network, setNetwork] = useState(false)
  const [monitoring, setMonitoring] = useState(false)
  const [failed, setFailed] = useState<number | null>(null)
  const [dropping, setDropping] = useState(false)
  const [dockPref, setDockPref] = useState(() => store.get('archstory.practice.dock', true))
  const showDock = (on: boolean) => { setDockPref(on); store.set('archstory.practice.dock', on) }

  // Timed interview: kept per problem so a reload does not lose the clock.
  const timedKey = `archstory.timed.${ref.id}`
  const [session, setSession] = useState<TimedSession | null>(() => store.get(timedKey, null))
  const timing = isRunning(session)
  const now = useNow(timing && !session.pausedAt)
  const putSession = (next: TimedSession | null) => { setSession(next); store.set(timedKey, next) }

  const [starting, setStarting] = useState(false)
  const [quickAdd, setQuickAdd] = useState(false)
  const [showKeys, setShowKeys] = useState(false)
  const clipboard = useRef<string | null>(null)

  /** Move to a step. The Interviewer tab stays open across steps, so the conversation carries on. */
  const goTo = (id: StepId, to?: PracticeTab) => {
    setStepState(id); store.set(stepKey, id)
    setTab(t => to ?? (t === 'ai' && tabsFor(id, timing, false).includes('ai') ? t : tabsFor(id, timing, false)[0]))
    if (id !== step) { deselect(); stopRecording(); stopConnecting(); setWhose('mine'); setFailed(null) }
  }
  const go = (a: Omit<NextAction, 'text'>) => goTo(a.step, a.tab)

  const drawing = step === 'design' || step === 'deep' || step === 'review'
  const compares = step === 'review' && !timing   // the reference is for the end, and never while the clock runs
  const showRef = compares && whose === 'ref', side = compares && whose === 'side'
  /** Back to the learner's own canvas from the reference; side by side stays, since its left canvas is the answer. */
  const leaveRef = () => setWhose(w => (w === 'ref' ? 'mine' : w))

  const [phoneNote, setPhoneNote] = useState(() => !store.get('archstory.phoneNote', false))
  const viewport = useViewportWidth(), stacked = viewport <= 900
  const { merged, focus } = useContext(BarContext)
  const bar = useBars(viewport, merged, focus)
  const dock = step === 'design' && dockPref && !stacked && !focus
  const left = stacked || focus ? 12 : RAIL_W + 10 + (dock ? DOCK_W : 0)
  const insets = { ...panelInsets(viewport, left, rightOpen, panel.width), top: bar.bars }
  const sideFits = !stacked && viewport - insets.left - insets.right >= SIDE_MIN
  if (side && !sideFits) setWhose('mine')
  const shown = showRef ? ref : attempt
  const flow = shown.flows.find(f => f.id === flowId) ?? shown.flows[0]
  const player = usePlayer(flow?.steps.length ?? 0, `${shown.id}/${flow?.id}`)
  const idle = usePlayer(0, 'reference')   // the reference pane in side by side does not play
  const result = useMemo(() => runChecks(attempt, ref), [attempt, ref])
  const gaps = useMemo(() => (side ? compareDesigns(attempt, ref) : null), [side, attempt, ref])
  // Review is done once this answer, as it stands, has been saved or reviewed; older attempts do not count.
  const states = useMemo(() => { const now = JSON.stringify(attempt); return stepStates(attempt, !!answer.review || answer.snaps.some(s => JSON.stringify(s.design) === now)) }, [attempt, answer.snaps, answer.review])
  const review = answer.review
  const flagged = useMemo(() => (step === 'review' && tab === 'results' ? new Set(result.checks.filter(c => c.level === 'fail' || c.level === 'warn').flatMap(c => c.nodes ?? [])) : NONE),
    [result, step, tab])
  // Review findings marked on their components while the review tab is open
  const marks = useMemo(() => {
    const m = new Map<string, { count: number; severity: string }>()
    if (tab !== 'review' || !review) return m
    const rank = ['critical', 'major', 'minor', 'praise']
    for (const f of review.review.findings) {
      if (!f.target) continue
      const cur = m.get(f.target)
      m.set(f.target, { count: (cur?.count ?? 0) + 1, severity: cur && rank.indexOf(cur.severity) < rank.indexOf(f.severity) ? cur.severity : f.severity })
    }
    return m
  }, [review, tab])

  // While recording, keep the player on the newest step so each click animates the hop just added.
  const steps = flow?.steps.length ?? 0
  useEffect(() => { if (recording && steps) player.jump(steps - 1) }, [steps]) // eslint-disable-line react-hooks/exhaustive-deps

  const startConnecting = () => { stopRecording(); setConnecting(true); setConnFrom(null); deselect(); leaveRef() }
  const startRecording = () => { stopConnecting(); setRecording(true); setRecFrom(null); deselect(); setView('canvas') }
  const recordNew = () => { const r = addFlow(attempt); setAttempt(r.design); setFlowId(r.id); startRecording(); setTab('flows') }
  const compare = () => { setWhose(sideFits ? 'side' : 'ref'); answer.takeHint(4); deselect() }
  const saveReport = () => downloadText(`archstory-${ref.id}-report.md`, attemptReport({ attempt, reference: ref, review, checks: result, at: new Date() }))

  /** Ending a timed interview keeps a copy of the answer, so the attempt list shows how each timed run went. */
  const finishTimed = (done: TimedSession) => {
    putSession(done)
    if (answer.started) answer.saveAttempt(`Timed interview, ${done.total} min`)
    goTo('review', 'results')
  }
  const timed: TimedControls = {
    session, now,
    start: (minutes, fresh) => {
      if (fresh) { answer.saveAttempt('Before timed interview'); answer.startOver() } else answer.setClarified({ revealed: false, had: [] })
      putSession(startSession(minutes, Date.now())); goTo('clarify')
    },
    pause: () => session && putSession(pauseTimed(session, Date.now())),
    resume: () => session && putSession(resumeTimed(session, Date.now())),
    next: () => {
      if (!session) return
      const s = nextPhase(resumeTimed(session, Date.now()), Date.now())
      if (s.endedAt !== null) finishTimed(s); else { putSession(s); goTo(STEPS[s.phase].id) }
    },
    end: async () => {
      if (session && await askConfirm({ title: 'End the interview now?', body: 'The clock stops here and your answer is saved as an attempt.', confirm: 'End interview', cancel: 'Keep going' })) finishTimed(endTimed(session, Date.now()))
    },
    reset: () => putSession(null),
    tick: key => session && putSession(toggleTick(session, key)),
  }

  const add = (kind: string, from: string | null = null) => {
    const r = addNode(attempt, kind)
    setAttempt(from ? connect(r.design, from, r.id) : r.design); setSelected(r.id); setPicked(null); setTab('build'); leaveRef()
  }
  /** Add from the quick-add box: connected from the selected component when there is one. */
  const quickPick = (kind: string) => add(kind, selected && attempt.nodes.some(n => n.id === selected) ? selected : null)
  const duplicate = (id: string | null) => {
    const r = id ? duplicateNode(attempt, id) : null
    if (r) { setAttempt(r.design); setSelected(r.id); setPicked(null); setTab('build') }
  }
  const onNode = (id: string | null) => {
    if (showRef) { setSelected(id); if (id) setRefTab(t => (t === 'monitoring' || t === 'questions' ? t : 'component')); return }
    // a part of the telemetry stack in the Monitoring lane: show what it is, but never draw to or from it
    if (id && isTelemetry(id)) { if (connecting || recording) return; if (step === 'deep') { setSelected(id); setPicked(null); setTab('monitoring') } return }
    if (connecting && id) {
      if (connFrom && connFrom !== id) setAttempt(connect(attempt, connFrom, id))
      setConnFrom(id)
      return
    }
    if (recording && id && flow) {
      if (recFrom) setAttempt(appendStep(attempt, flow.id, recFrom, id))
      setRecFrom(id)
      return
    }
    setSelected(id); setPicked(null); if (id) setTab('build')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyIsTaken(e) || showRef) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) answer.redo(); else answer.undo(); return }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); answer.redo(); return }
      if (e.key === '?') { setShowKeys(true); return }
      if (!drawing) return
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(selected); return }
      if (mod && e.key.toLowerCase() === 'c' && selected) { clipboard.current = selected; return }
      if (mod && e.key.toLowerCase() === 'v' && clipboard.current) { e.preventDefault(); duplicate(clipboard.current); return }
      if (e.key === '/' && !mod) { e.preventDefault(); stopRecording(); stopConnecting(); setQuickAdd(true); return }
      if (e.key === 'Escape') { stopRecording(); stopConnecting() }
      if (e.key === 'c' && !mod) { if (connecting) stopConnecting(); else startConnecting() }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      if (picked) { setAttempt(removeEdge(attempt, picked.from, picked.to)); setPicked(null) }
      else if (selected && attempt.nodes.some(n => n.id === selected)) { setAttempt(removeNode(attempt, selected)); setSelected(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const edit: EditProps | undefined = showRef ? undefined : {
    onConnect: (a, b) => setAttempt(connect(attempt, a, b)),
    onEdgeClick: (from, to) => { if (recording || connecting) return; setPicked({ from, to }); setSelected(null); setTab('build') },
    // side by side shows only the comparison outlines
    pickedEdge: picked ? edgeId(picked) : null, flagged: side ? NONE : flagged, marks: side ? undefined : marks, recordingFrom: recording ? recFrom : connecting ? connFrom : null,
    mode: recording ? 'record' : connecting ? 'connect' : null,
  }
  const played = flow?.steps.length ? flow : undefined
  const sheet = { attempt, setAttempt, onStep: goTo, timing }

  return (
    <>
      {!focus && (
        <aside className="left-col">
          <PhaseStepper step={step} states={states} onStep={goTo} timed={timed} onStartTimed={() => setStarting(true)} showNext={drawing} />
          {dock && <PaletteDock onAdd={add} onHide={() => showDock(false)} />}
        </aside>
      )}

      <ReactFlowProvider>
      <main className="stage" style={{ '--bars': `${bar.bars}px`, '--pl': `${left}px` } as CSSProperties}>
        <Toolbar barRef={bar.ref}>
          {drawing && <>
            <Seg label="View" value={view} onChange={setView}
              options={[{ key: 'canvas', label: 'Architecture' }, { key: 'timeline', label: 'Timeline', disabled: !flow?.steps.length }]} />
            {compares && <Seg label="Whose design" value={whose}
              onChange={k => { if (k !== 'mine') answer.takeHint(4); if (k === 'ref') { stopRecording(); stopConnecting(); setPicked(null) } setWhose(k); setSelected(null) }}
              options={[{ key: 'mine', label: 'Mine' }, { key: 'ref', label: 'Reference' },
                { key: 'side', label: 'Side by side', disabled: !sideFits, title: sideFits ? 'Your answer and the reference next to each other' : 'Side by side needs a wider window, or the side panel closed' }]} />}
            <LayersMenu cloud={cloud} onCloud={onCloud} on={view === 'canvas' && ((network && !!shown.network) || monitoring)}>
              {view === 'canvas' && <>
                <Toggle on={network && !!shown.network} disabled={!shown.network} onClick={() => setNetwork(v => !v)} title="Show VPC and subnets">Network</Toggle>
                {showRef
                  ? ref.observability && <Toggle on={monitoring} onClick={() => { setMonitoring(v => !v); if (!monitoring) setRefTab('monitoring') }} title="Show the reference's SLOs, alerts and telemetry">Monitoring</Toggle>
                  : <Toggle on={monitoring} disabled={side} onClick={() => setMonitoring(v => !v)} title="Show what each of your components emits, and your SLOs and alerts">Monitoring</Toggle>}
              </>}
            </LayersMenu>
          </>}
          <ToolbarSpacer />
          {!showRef && <>
            {answer.saved !== 'idle' && <span className={`save-state ${answer.saved}`} role="status" aria-label={answer.saved === 'saved' ? 'Saved' : undefined} title={answer.saved === 'saved' ? 'Your answer is saved in this browser' : undefined}>{answer.saved === 'saved' ? <span className="tb-txt">Saved</span> : 'Not saved: browser storage is blocked'}</span>}
            <button className="tb-btn" title="Undo (⌘Z / Ctrl+Z)" aria-label="Undo" disabled={!answer.canUndo} onClick={answer.undo}><span aria-hidden>↶</span><span className="tb-txt"> Undo</span></button>
            <button className="tb-btn" title="Redo (⇧⌘Z / Ctrl+Y)" aria-label="Redo" disabled={!answer.canRedo} onClick={answer.redo}><span aria-hidden>↷</span><span className="tb-txt"> Redo</span></button>
          </>}
          {drawing && !showRef && <>
            <button className="tb-btn" title="Add a component by typing (/)" aria-label="Add a component" onClick={() => { stopRecording(); stopConnecting(); setQuickAdd(true) }}><span aria-hidden>+</span><span className="tb-txt"> Add</span></button>
            <Toggle on={connecting} title="Connect mode (C): click a caller, then what it calls" onClick={() => (connecting ? stopConnecting() : startConnecting())}>Connect</Toggle>
          </>}
          <MoreMenu>
            {drawing && <ExportImageItem title={shown.meta.title} disabled={view !== 'canvas' || !shown.nodes.length} />}
            <MenuItem onClick={saveReport} hint="Markdown" title="Save your answer and its AI review as a readable Markdown file">Save report</MenuItem>
            <MenuItem onClick={() => onExport(attempt)} hint="JSON">Export answer</MenuItem>
            <MenuItem onClick={() => onViewJson(attempt)}>View JSON</MenuItem>
            <MenuItem onClick={() => void answer.clear().then(done => { if (done) { putSession(null); goTo('clarify') } })} disabled={!answer.started}>Clear this answer</MenuItem>
            <MenuSep />
            <MenuItem onClick={() => setShowKeys(true)} hint="?">Keyboard shortcuts</MenuItem>
            {appMenu}
          </MoreMenu>
        </Toolbar>

        {step === 'clarify' && <ClarifyBoard problem={ref} {...sheet} clarified={answer.clarified} onClarified={answer.setClarified} />}
        {step === 'estimate' && <EstimateSheet problem={ref} {...sheet} cloud={cloud} revealed={answer.clarified.revealed} />}
        {step === 'api' && <ApiSheet {...sheet} />}

        {drawing && <>
          {phoneNote && viewport <= 600 && (
            <div className="phone-note">
              <span>Drawing works best on a larger screen. The writing steps, Explore and the daily drill work well on a phone.</span>
              <button className="icon ghost" aria-label="Dismiss" onClick={() => { setPhoneNote(false); store.set('archstory.phoneNote', true) }}>×</button>
            </div>
          )}
          {connecting && !showRef && (
            <div className="rec-banner conn">
              <span className="rec-dot" />
              <span>Connect: {connFrom ? <>click what <b>{attempt.nodes.find(n => n.id === connFrom)?.label}</b> calls (keeps chaining)</> : 'click the caller'}</span>
              <button onClick={stopConnecting}>Done</button>
            </div>
          )}
          {recording && !showRef && flow && (
            <div className="rec-banner">
              <span className="rec-dot" />
              <span>Recording “{flow.title}”: {recFrom ? 'click the next component the request reaches (click the same one again for a step inside it)' : 'click the component where the request starts'}</span>
              <button onClick={stopRecording}>Done</button>
            </div>
          )}
          <div className={`stage-body${dropping ? ' dropping' : ''}`}
            onDragOver={e => { if (!showRef && e.dataTransfer.types.includes('application/x-kind')) { e.preventDefault(); setDropping(true) } }}
            onDragLeave={() => setDropping(false)}
            onDrop={e => { setDropping(false); const k = e.dataTransfer.getData('application/x-kind'); if (k) { e.preventDefault(); add(k) } }}>
            {step === 'design' && !dock && !stacked && !focus && <button className="dock-open" onClick={() => showDock(true)}>+ Components</button>}
            {view === 'timeline' && flow?.steps.length
              ? <Timeline design={shown} flow={flow} player={player} cloud={cloud} onSelect={onNode} />
              : gaps
                // Two canvases: the answer keeps the outer provider (so Export image saves it), the reference gets its own.
                ? <div className="side-by-side">
                    <div className="side-panes">
                      <section className="side-pane" aria-label="Your answer">
                        <span className="side-label">Your answer</span>
                        <BandCanvas design={attempt} flow={played} player={player} cloud={cloud} network={network}
                          zonesView={false} zone={NO_ZONES} insets={{ left: 12, right: 12, top: 28 }} captionDetail={!rightOpen} selected={selected} onSelect={onNode} colorMode={colorMode}
                          edit={edit} gaps={{ ids: gaps.extra, gap: 'extra' }} />
                      </section>
                      <section className="side-pane ref" aria-label="Reference">
                        <span className="side-label">Reference</span>
                        <ReactFlowProvider>
                          <BandCanvas id="reference" design={ref} flow={undefined} player={idle} cloud={cloud} network={network}
                            zonesView={false} zone={NO_ZONES} insets={{ left: 12, right: 12, top: 28 }} selected={null} onSelect={() => {}} colorMode={colorMode}
                            gaps={{ ids: gaps.missing, gap: 'missing' }} />
                        </ReactFlowProvider>
                      </section>
                    </div>
                    <p className="side-legend">Outlined on the reference: kinds of component your answer does not have yet. Outlined on yours: extras the reference does without.</p>
                  </div>
                : <BandCanvas design={!showRef && monitoring && !shown.observability ? { ...shown, observability: emptyObservability() } : shown} flow={played} player={player} cloud={cloud}
                    network={network || failed !== null} monitoring={monitoring} zonesView={false} zone={failed !== null ? { ...NO_ZONES, failed } : NO_ZONES} insets={insets}
                    captionDetail={!rightOpen || stacked} selected={selected} onSelect={onNode} colorMode={colorMode} edit={edit} />}
            {!showRef && !side && attempt.nodes.length === 0 && (
              <div className="empty-hint">
                <b>Draw your design for {ref.meta.title}</b>
                <span>Pick components from the list, or press <kbd>/</kbd> and type. Drag from one component's edge to another to connect them.</span>
                <div className="skeletons">
                  <span className="muted small">Or start from a common shape. Its parts count once you use them in a flow or say why they are there.</span>
                  {SKELETONS.map(k => <button key={k.id} onClick={() => { setAttempt(applySkeleton(attempt, k)); setSelected(null) }}><b>{k.title}</b><span>{k.blurb}</span></button>)}
                </div>
              </div>
            )}
            {showRef && <div className="ref-badge">Reference design</div>}
          </div>
          <PlayerBar flows={shown.flows.filter(f => f.steps.length)} flow={played} onFlow={setFlowId} player={player} picker
            empty={attempt.nodes.length > 1 && !recording ? <button className="record-first" onClick={() => (flow ? (startRecording(), setTab('flows')) : recordNew())}><span className="rec-dot still" aria-hidden />Record how a request flows</button> : <></>} />
        </>}
      </main>
      </ReactFlowProvider>

      {quickAdd && <QuickAdd connectFrom={selected ? attempt.nodes.find(n => n.id === selected)?.label ?? null : null} onPick={quickPick} onClose={() => setQuickAdd(false)} />}
      {showKeys && <Shortcuts onClose={() => setShowKeys(false)} />}
      {starting && <TimedStartDialog started={answer.started} onStart={timed.start} onClose={() => setStarting(false)} />}

      {rightOpen && (
        <ResizablePanel size={panel} fixed={stacked}>
          {showRef
            ? <Inspector design={ref} flow={flow} player={player} cloud={cloud} network={network && !!ref.network} monitoring={monitoring} zone={NO_ZONES}
                selected={selected} tab={refTab} onTab={setRefTab} onFlow={setFlowId} onSelect={id => setSelected(id)} />
            : <PracticeInspector answer={answer} reference={ref} cloud={cloud} step={step} onGo={go} tab={tab} onTab={setTab}
                selected={selected} onSelect={setSelected} picked={picked} onPick={setPicked}
                flow={flow} onFlow={id => { setFlowId(id); stopRecording() }} player={player}
                recording={recording} onRecord={startRecording} onStopRecording={stopRecording}
                result={result} onCompare={compare} timed={timed} onStartTimed={() => setStarting(true)} onAdd={stacked ? add : undefined}
                failed={failed} onFail={z => { setFailed(z); setView('canvas') }}
                onAddNote={(target, text) => { setAttempt(addNote(attempt, target, text)); setPicked(null); setSelected(target); setTab('build') }}
                monitoringLayer={monitoring} onMonitoringLayer={() => setMonitoring(v => !v)}
                onSaveReport={saveReport} />}
        </ResizablePanel>
      )}
    </>
  )
}

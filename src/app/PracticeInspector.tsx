// The right panel in Practice. Its tabs follow the step the learner is on, so only what helps with that step is there.
import { telemetryPart } from '../model/observability'
import { MonitoringEditor } from './MonitoringEditor'
import { TelemetryPartCard } from './TelemetryPartCard'
import { NodeNotes } from './NodeNotes'
import { OutlineField } from './OutlineField'
import { HA_MODES, STEP_KINDS, type Design, type Flow } from '../model/schema'
import { KINDS, type Cloud, nameOf } from '../model/kinds'
import { addFlow, flipEdge, removeEdge, removeFlow, removeNode, removeStep, renameFlow, setEdgeAsync, stepProblem, updateNode, updateStep, customRequirements } from '../practice/attempt'
import type { Check } from '../practice/checks'
import { nextName } from '../practice/snapshots'
import { STEPS, stepIndex, type NextAction, type StepId } from '../practice/steps'
import { ReviewPanel } from './ReviewPanel'
import { KIND_TEXT, KIND_VAR } from './stepKinds'
import { NodeIcon } from './NodeIcon'
import { useTabStrip, type Player } from './hooks'
import { AiInterviewer } from './AiInterviewer'
import { Attempts } from './Attempts'
import { HintLadder, ReviewSummary } from './ReviewSummary'
import { NoteField } from './Worksheets'
import { Palette } from './PaletteDock'
import { PhaseChecklist, TimedReport } from './PhaseChecklist'
import type { TimedControls } from './PhaseStepper'
import { isRunning } from '../practice/timed'
import { TAB_NAME, tabsFor, type PracticeTab } from './practiceTabs'
import { QuestionsPanel } from './Questions'
import { ScaleTable } from './Numbers'
import { WhatIfPanel } from './WhatIfPanel'
import type { Answer } from './useAnswer'

export function PracticeInspector(p: {
  answer: Answer; reference: Design; cloud: Cloud; step: StepId; onGo: (a: Omit<NextAction, 'text'>) => void
  tab: PracticeTab; onTab: (t: PracticeTab) => void
  selected: string | null; onSelect: (id: string | null) => void
  picked: { from: string; to: string } | null; onPick: (e: { from: string; to: string } | null) => void
  flow: Flow | undefined; onFlow: (id: string) => void; player: Player
  recording: boolean; onRecord: () => void; onStopRecording: () => void
  result: { checks: Check[]; passed: number; total: number }; onCompare: () => void
  timed: TimedControls; onStartTimed: () => void
  /** Show the palette in the Edit tab: on small screens there is no dock beside the canvas. */
  onAdd?: (kind: string) => void
  failed: number | null; onFail: (z: number | null) => void
  monitoringLayer: boolean; onMonitoringLayer: () => void
  onAddNote: (target: string, text: string) => void
  onSaveReport: () => void
}) {
  const { answer, cloud, reference } = p
  const { attempt: d, setAttempt } = answer
  const node = p.selected ? d.nodes.find(n => n.id === p.selected) : undefined
  const edge = p.picked ? d.edges.find(e => e.from === p.picked!.from && e.to === p.picked!.to) : undefined
  const label = (id: string) => { const n = d.nodes.find(x => x.id === id); return n ? nameOf(n, cloud) : id }
  const timing = isRunning(p.timed.session)
  const tabs = tabsFor(p.step, timing, !!node || !!edge)
  const shownTab = tabs.includes(p.tab) ? p.tab : tabs[0]
  const tabStrip = useTabStrip(shownTab)
  const pickNode = (id: string) => { p.onPick(null); p.onSelect(id) }
  const own = customRequirements(d, reference)
  const ticked = p.timed.session?.ticked ?? answer.ticks

  return (
    <>
      <div className="tabs" role="tablist" ref={tabStrip}>
        {tabs.map(t => <button key={t} role="tab" aria-selected={shownTab === t} className={shownTab === t ? 'on' : ''} onClick={() => p.onTab(t)}>
          {TAB_NAME[t]}{t === 'flows' && d.flows.length ? ` (${d.flows.length})` : t === 'attempts' && answer.snaps.length ? ` (${answer.snaps.length})` : ''}</button>)}
      </div>
      <div className="panel-body">

        {shownTab === 'build' && edge && (
          <>
            <h3>Connection</h3>
            <p>{label(edge.from)} <span className="muted">→</span> {label(edge.to)}</p>
            <p className="muted small">Arrows point from the caller to the component it calls. Responses travel back along the same connection.</p>
            <label className="check-row"><input type="checkbox" checked={!!edge.async} onChange={e => setAttempt(setEdgeAsync(d, edge.from, edge.to, e.target.checked))} /> Asynchronous (fire-and-forget)</label>
            <div className="row wrap">
              <button onClick={() => { setAttempt(flipEdge(d, edge.from, edge.to)); p.onPick({ from: edge.to, to: edge.from }) }}>Reverse direction</button>
              <button className="danger" onClick={() => { setAttempt(removeEdge(d, edge.from, edge.to)); p.onPick(null) }}>Delete</button>
            </div>
          </>
        )}

        {shownTab === 'build' && !edge && node && (
          <>
            <h3 className="with-icon"><NodeIcon node={node} cloud={cloud} size={24} /> {node.label}</h3>
            <label className="field">Name<input type="text" value={node.label} onChange={e => setAttempt(updateNode(d, node.id, { label: e.target.value }), `label:${node.id}`)} /></label>
            <label className="field">Kind
              <select value={node.kind} onChange={e => setAttempt(updateNode(d, node.id, { kind: e.target.value }))}>
                {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
              </select>
            </label>
            <OutlineField design={d} node={node} setAttempt={setAttempt} />
            <div className="field-row">
              <label className="field">AWS product<textarea rows={2} placeholder="e.g. ElastiCache Redis" value={node.cloud?.aws ?? ''}
                onChange={e => setAttempt(updateNode(d, node.id, { cloud: { ...node.cloud, aws: e.target.value.replace(/\s*\n\s*/g, ' ') || undefined } }), `aws:${node.id}`)} /></label>
              <label className="field">GCP product<textarea rows={2} placeholder="e.g. Memorystore Redis" value={node.cloud?.gcp ?? ''}
                onChange={e => setAttempt(updateNode(d, node.id, { cloud: { ...node.cloud, gcp: e.target.value.replace(/\s*\n\s*/g, ' ') || undefined } }), `gcp:${node.id}`)} /></label>
            </div>
            <div className="field-row">
              <label className="field">Replicas<input type="number" min={1} value={node.replicas ?? ''} placeholder="1"
                onChange={e => setAttempt(updateNode(d, node.id, { replicas: Number(e.target.value) > 1 ? Number(e.target.value) : undefined }))} /></label>
              {d.network && (
                <label className="field">Zone failure
                  <select value={node.ha ?? ''} onChange={e => setAttempt(updateNode(d, node.id, { ha: (e.target.value || undefined) as typeof node.ha }))}>
                    <option value="">default for kind</option>
                    {HA_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </label>
              )}
            </div>
            <label className="field">Why it is here (optional)<textarea rows={3} value={node.description ?? ''}
              onChange={e => setAttempt(updateNode(d, node.id, { description: e.target.value || undefined }), `desc:${node.id}`)} /></label>
            <NodeNotes design={d} node={node} setAttempt={setAttempt} />
            <button className="danger center-btn" onClick={() => { setAttempt(removeNode(d, node.id)); p.onSelect(null) }}>Delete component</button>
          </>
        )}

        {shownTab === 'build' && !edge && !node && (
          p.onAdd ? <><h3>Add components</h3><Palette onAdd={p.onAdd} /></> : (
            <>
              <h3>Build your answer</h3>
              <ol className="howto">
                <li><b>Add components</b> from the list on the left, or press <kbd>/</kbd> and type.</li>
                <li><b>Connect</b> them: press <kbd>C</kbd>, click the caller, then what it calls.</li>
                <li><b>Record a flow</b>: click components in the order a request travels.</li>
              </ol>
              <p className="muted small">Click a component or connection to edit it and say why it is there. Press <kbd>?</kbd> for every shortcut.</p>
              {!timing && <HintLadder attempt={d} reference={reference} hints={answer.hints} onHint={answer.takeHint} />}
            </>
          )
        )}

        {shownTab === 'flows' && (
          <>
            <div className="row wrap">
              <button className="primary" onClick={() => { const r = addFlow(d); setAttempt(r.design); p.onFlow(r.id); p.onRecord() }}>New flow</button>
              {d.flows.length > 1 && (
                <select value={p.flow?.id} onChange={e => p.onFlow(e.target.value)} aria-label="Flow">
                  {d.flows.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
                </select>
              )}
            </div>
            {!p.flow && <p className="muted small">A flow is one request's journey: for example "Create link" or "Redirect". Record the main read and write paths.</p>}
            {p.flow && (
              <>
                <label className="field">Title<input type="text" value={p.flow.title} onChange={e => setAttempt(renameFlow(d, p.flow!.id, e.target.value), `flow:${p.flow!.id}`)} /></label>
                <div className="row wrap">
                  {p.recording
                    ? <button onClick={p.onStopRecording}>■ Stop recording</button>
                    : <button onClick={p.onRecord}>● {p.flow.steps.length ? 'Continue recording' : 'Record'}</button>}
                  <button className="danger" onClick={() => { setAttempt(removeFlow(d, p.flow!.id)); p.onStopRecording() }}>Delete flow</button>
                </div>
                <ol className="rec-steps">
                  {p.flow.steps.map((s, i) => {
                    const problem = stepProblem(d, s)
                    return (
                      <li key={i} className={`${i === p.player.step ? 'cur' : ''}${problem ? ' bad' : ''}`}>
                        <button className="step-hop" onClick={() => p.player.jump(i)}>
                          <span className="dot" style={{ background: KIND_VAR[s.kind] }} />
                          {i + 1}. {label(s.from)}{s.from !== s.to && <> → {label(s.to)}</>}
                        </button>
                        <div className="step-edit">
                          <select value={s.kind} onChange={e => setAttempt(updateStep(d, p.flow!.id, i, { kind: e.target.value as typeof s.kind }))} aria-label="Step kind">
                            {STEP_KINDS.map(k => <option key={k} value={k}>{KIND_TEXT[k]}</option>)}
                          </select>
                          <input type="text" value={s.label} aria-label="Step label" onChange={e => setAttempt(updateStep(d, p.flow!.id, i, { label: e.target.value }), `step:${p.flow!.id}:${i}`)} />
                          <button className="icon ghost" title="Remove step" onClick={() => setAttempt(removeStep(d, p.flow!.id, i))}>×</button>
                        </div>
                        {problem && <span className="step-problem">✕ {problem}</span>}
                      </li>
                    )
                  })}
                </ol>
                {!p.flow.steps.length && !p.recording && <p className="muted small">No steps yet. Press Record, then click components on the canvas.</p>}
              </>
            )}
          </>
        )}

        {shownTab === 'checklist' && (
          <PhaseChecklist phase={STEPS[stepIndex(p.step)].phase} ticked={ticked} attempt={d} checks={p.result.checks} onTick={key => (p.timed.session ? p.timed.tick(key)
            : answer.setTicks(ticked.includes(key) ? ticked.filter(k => k !== key) : [...ticked, key]))} />
        )}

        {shownTab === 'brief' && (
          answer.clarified.revealed ? (
            <div className="req-body">
              {reference.meta.summary && <p className="req-summary">{reference.meta.summary}</p>}
              <h5>Functional requirements</h5><ul className="reqs">{[...reference.requirements.functional, ...own.functional].map(x => <li key={x}>{x}</li>)}</ul>
              <h5>Non-functional requirements</h5><ul className="reqs">{[...reference.requirements.nonFunctional, ...own.nonFunctional].map(x => <li key={x}>{x}</li>)}</ul>
              <h5>Scale</h5><ScaleTable design={reference} />
            </div>
          ) : (
            <div className="req-body">
              {reference.meta.summary && <p className="req-summary">{reference.meta.summary}</p>}
              <h5>Your requirements</h5>
              {d.reasoning?.requirements?.trim() ? <p className="own-notes">{d.reasoning.requirements}</p> : <p className="muted small">You have not written any yet.</p>}
              <button className="link" onClick={() => p.onGo({ step: 'clarify' })}>Compare with the given requirements in Clarify</button>
            </div>
          )
        )}

        {shownTab === 'questions' && <QuestionsPanel design={reference} cloud={cloud} plain />}
        {shownTab === 'whatif' && <WhatIfPanel design={d} cloud={cloud} failed={p.failed} onFail={p.onFail} onSelect={pickNode} />}
        {shownTab === 'notes' && (
          <>
            <p className="muted small">Write what you would say out loud. Saved with your answer, and read by the AI review.</p>
            {(p.step === 'review' ? ['tradeoffs', 'monitoring'] : ['tradeoffs', 'decisions', 'security']).map(k => <NoteField key={k} name={k} attempt={d} setAttempt={setAttempt} />)}
            {p.step === 'review' && <p className="muted small">Then sum up the design out loud in 30 seconds and press Finish. Your results show after that.</p>}
          </>
        )}

        {shownTab === 'monitoring' && (
          <>
            {p.selected && telemetryPart(p.selected) && <><TelemetryPartCard id={p.selected} cloud={cloud} onSelect={p.onSelect} /><hr /></>}
            <MonitoringEditor design={d} setAttempt={setAttempt} layerOn={p.monitoringLayer} onLayer={p.onMonitoringLayer} />
            <NoteField name="monitoring" attempt={d} setAttempt={setAttempt} />
          </>
        )}

        {shownTab === 'results' && (
          <ReviewSummary attempt={d} reference={reference} result={p.result} onGo={p.onGo} onCompare={p.onCompare} saved={answer.message}
            onSave={() => answer.saveAttempt('')} onReport={p.onSaveReport}
            timed={p.timed.session && !timing && <TimedReport session={p.timed.session} now={p.timed.now} attempt={d} checks={p.result.checks} onAgain={p.onStartTimed} onDismiss={p.timed.reset} />} />
        )}
        {shownTab === 'review' && (
          <ReviewPanel attempt={d} reference={reference} checks={p.result.checks} stored={answer.review} onStore={answer.setReview}
            onSelectNode={pickNode} cloud={cloud} onAddNote={p.onAddNote} onSaveReport={p.onSaveReport} />
        )}
        {shownTab === 'attempts' && (
          <Attempts snaps={answer.snaps} canSave={answer.started} suggested={nextName(answer.snaps)} message={answer.message}
            onSave={answer.saveAttempt} onOpen={answer.openAttempt} onDelete={answer.deleteAttempt} onBackup={answer.backUp} onRestore={answer.restore} />
        )}
        {shownTab === 'ai' && <AiInterviewer attempt={d} reference={reference} checks={p.result.checks} cloud={cloud} onSelectNode={pickNode} />}
      </div>
    </>
  )
}

// The six interview steps down the left edge, with the clock under them when a timed interview is running.
import { useEffect, useRef, useState } from 'react'
import { STEPS, stepIndex, type StepId, type StepState } from '../practice/steps'
import { budgets, isRunning, mmss, PHASES, PRESETS, status, type TimedSession } from '../practice/timed'

export interface TimedControls {
  session: TimedSession | null; now: number
  /** `fresh` starts from an empty answer and keeps the current one as a saved attempt. */
  start: (minutes: number, fresh: boolean) => void
  pause: () => void; resume: () => void; next: () => void; end: () => void; reset: () => void
  tick: (key: string) => void
}
const STATE_TEXT: Record<StepState, string> = { todo: 'not started', started: 'started', done: 'done' }

export function PhaseStepper({ step, states, onStep, timed, onStartTimed, showNext }: {
  step: StepId; states: Record<StepId, StepState>; onStep: (s: StepId) => void; timed: TimedControls; onStartTimed: () => void
  /** The writing steps have their own Next button at the end of the page. */
  showNext: boolean
}) {
  const at = stepIndex(step), next = STEPS[at + 1]
  const running = isRunning(timed.session) ? timed.session : null
  const st = running ? status(running, timed.now) : null
  const plan = running ? budgets(running.total) : null
  const list = useRef<HTMLOListElement>(null)
  // on small screens the steps are a row that scrolls sideways: keep the current one in view without moving the page
  useEffect(() => {
    const ol = list.current, li = ol?.children[at] as HTMLElement | undefined
    if (ol && li && ol.scrollWidth > ol.clientWidth) ol.scrollLeft = li.offsetLeft - (ol.clientWidth - li.offsetWidth) / 2
  }, [at])
  return (
    <nav className="rail" aria-label="Interview steps">
      <ol ref={list}>
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <button className={`rail-step ${states[s.id]}${s.id === step ? ' on' : ''}${st?.index === i ? ' timed' : ''}`} aria-current={s.id === step ? 'step' : undefined}
              title={`${s.title}: ${s.blurb} (${STATE_TEXT[states[s.id]]})`} onClick={() => onStep(s.id)}>
              <span className="rail-num">{states[s.id] === 'done' ? <span role="img" aria-label="done">✓</span> : i + 1}</span>
              <span className="rail-name">{s.title}</span>
              {plan && <span className="rail-min">{st!.index === i ? (st!.over ? `+${mmss(st!.over)}` : mmss(st!.budget - st!.spent)) : `${plan[i] / 60_000} min`}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="rail-foot">
        {running && st ? (
          <>
            <div className={`rail-clock${st.over ? ' over' : ''}`} role="timer" aria-label="Interview time left"><b>{mmss(st.totalLeft)}</b><span>{running.pausedAt ? 'paused' : st.over ? 'move on' : 'left'}</span></div>
            <button className="primary" onClick={timed.next}>{st.index < PHASES.length - 1 ? 'Next' : 'Finish'}</button>
            <div className="rail-pair">
              {running.pausedAt ? <button className="link" onClick={timed.resume}>Resume</button> : <button className="link" onClick={timed.pause}>Pause</button>}
              <button className="link" onClick={timed.end}>End</button>
            </div>
          </>
        ) : (
          <>
            {next && showNext && <button className="primary" onClick={() => onStep(next.id)} title={`Next: ${next.title}`}>Next</button>}
            <button onClick={onStartTimed} title="Do the six steps against the clock, like the real interview">Time me</button>
          </>
        )}
      </div>
    </nav>
  )
}

/** Choose a length. An answer already under way is saved first, so a timed interview can start from nothing, as a real one does. */
export function TimedStartDialog({ started, onStart, onClose }: { started: boolean; onStart: (minutes: number, fresh: boolean) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [minutes, setMinutes] = useState<number>(45)
  const [fresh, setFresh] = useState(true)
  useEffect(() => { dialog.current?.showModal() }, [])
  const plan = budgets(minutes)
  return (
    <dialog ref={dialog} className="dialog timed-start" onClose={onClose} aria-label="Timed interview" onClick={e => { if (e.target === dialog.current) dialog.current?.close() }}>
      <h3>Timed interview</h3>
      <p className="muted small">The same six steps, on the clock. Requirements start hidden, and the checks wait until you finish. Running over only gets you a nudge.</p>
      <div className="seg" role="group" aria-label="Length">
        {PRESETS.map(m => <button key={m} className={minutes === m ? 'on' : ''} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} min</button>)}
      </div>
      <ol className="timed-plan">
        {STEPS.map((s, i) => <li key={s.id}><b>{s.title}</b><span className="muted">{plan[i] / 60_000} min</span></li>)}
      </ol>
      {started && <label className="check-row"><input type="checkbox" checked={fresh} onChange={e => setFresh(e.target.checked)} /> Start from an empty answer (your current one is saved as an attempt)</label>}
      <div className="row end">
        <button onClick={() => dialog.current?.close()}>Cancel</button>
        <button className="primary" onClick={() => { onStart(minutes, started && fresh); dialog.current?.close() }}>Start {minutes} minutes</button>
      </div>
    </dialog>
  )
}

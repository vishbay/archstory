// What an interviewer listens for in this step: a short checklist that ticks itself where it can, and how to say it.
import type { Design } from '../model/schema'
import type { Check } from '../practice/checks'
import { phaseGuide } from '../practice/guide'
import { itemDone, itemKey, mmss, PHASES, report, checklistScore, clock, type TimedSession } from '../practice/timed'

export function PhaseChecklist({ phase, ticked, onTick, attempt, checks }: {
  phase: string; ticked: string[]; onTick: (key: string) => void; attempt: Design; checks: Check[]
}) {
  const p = PHASES.find(x => x.id === phase)!, g = phaseGuide(phase)
  return (
    <>
      <h3>{p.title}</h3>
      <p className="muted small">{p.goal}</p>
      <ul className="timed-items">
        {p.items.map(item => {
          const d = itemDone({ ticked }, p, item, attempt, checks)
          return (
            <li key={item.id}>
              <label className="check-row">
                <input type="checkbox" checked={d.done} disabled={d.auto} onChange={() => onTick(itemKey(p, item))} />
                <span>{item.text}{d.auto && <span className="auto-tag" title="Ticked from your drawing or notes">from your answer</span>}</span>
              </label>
            </li>
          )
        })}
      </ul>
      <h4>Say it like this</h4>
      <p className="say">{g.say}</p>
      <h4>Avoid</h4>
      <p className="small">{g.avoid}</p>
    </>
  )
}

/** How a finished timed interview went: planned against actual time, and what was left unticked. */
export function TimedReport({ session: s, now, attempt, checks, onAgain, onDismiss }: {
  session: TimedSession; now: number; attempt: Design; checks: Check[]; onAgain: () => void; onDismiss: () => void
}) {
  const score = checklistScore(s, attempt, checks)
  const missed = PHASES.flatMap(p => p.items.filter(i => !itemDone(s, p, i, attempt, checks).done).map(i => `${p.title}: ${i.text}`))
  return (
    <section className="timed-result" aria-label="Timed interview result">
      <div className="score"><span><b>{mmss(clock(s, now))}</b> of {s.total}:00</span><span>{score.done}/{score.total} checklist items</span></div>
      <table className="kv timed-report">
        <thead><tr><th>Phase</th><td>Planned</td><td>Actual</td></tr></thead>
        <tbody>{report(s, now).map(r => (
          <tr key={r.id}><th>{r.title}</th><td>{mmss(r.planned)}</td>
            <td className={r.actual === null ? 'muted' : r.actual > r.planned * 1.25 ? 'over' : r.actual < r.planned * 0.5 ? 'under' : ''}>{r.actual === null ? 'skipped' : mmss(r.actual)}</td></tr>
        ))}</tbody>
      </table>
      {missed.length > 0 && <details><summary>{missed.length} checklist items to practise</summary><ul className="reqs">{missed.map(m => <li key={m}>{m}</li>)}</ul></details>}
      <div className="row wrap"><button onClick={onAgain}>Go again</button><button className="link" onClick={onDismiss}>Hide this result</button></div>
    </section>
  )
}

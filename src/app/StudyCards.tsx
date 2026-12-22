// The top of the home page for a returning learner: pick up where you left off, drill what is due, or take the next problem.
import { MiniMap } from './MiniMap'
import type { deckStats } from '../practice/cards'
import { STEPS, stepIndex, type StepId, type StepState } from '../practice/steps'
import type { StudyRow, Suggestion } from '../practice/study'

/** Six dots, one per interview step. */
export function StepDots({ steps }: { steps: Record<StepId, StepState> }) {
  const done = STEPS.filter(s => steps[s.id] === 'done').length
  return <span className="step-dots" role="img" aria-label={`${done} of ${STEPS.length} steps done`} title={STEPS.map(s => `${s.title}: ${steps[s.id] === 'todo' ? 'not started' : steps[s.id]}`).join('\n')}>
    {STEPS.map(s => <i key={s.id} className={steps[s.id]} />)}</span>
}

export function ContinueCard({ row, more, explored, onPractice }: {
  row?: StudyRow; /** Other unfinished problems. */ more: StudyRow[]
  /** Shown when nothing is under way: a design they looked at and could now practise. */
  explored?: StudyRow
  onPractice: (id: string) => void
}) {
  const r = row ?? explored
  if (!r) return null
  const at = STEPS[stepIndex(r.at)]
  return (
    <section className="study-card continue" aria-labelledby="continue-h">
      {/* their own drawing, never the reference: the page should not give the answer away */}
      {(r.drawing || !row) && <div className="continue-map"><MiniMap design={r.drawing ?? r.design} /></div>}
      <div className="study-body">
        <p className="study-kind">{row ? 'Continue' : 'You explored this. Now practise it'}</p>
        <h2 id="continue-h">{r.design.meta.title}</h2>
        {row
          ? <p className="muted">{r.timed ? `Timed interview ${r.timed}. ` : ''}Step {stepIndex(r.at) + 1} of {STEPS.length}: {at.title}</p>
          : <p className="muted">{r.design.meta.summary}</p>}
        {row && <StepDots steps={r.steps} />}
        <div className="study-foot">
          <button className="primary big" onClick={() => onPractice(r.design.id)}>{row ? 'Continue' : 'Start practising'}</button>
          {more.length > 0 && <span className="muted small">Also open: {more.map((m, i) => <span key={m.design.id}>{i > 0 && ', '}<button className="link" onClick={() => onPractice(m.design.id)}>{m.design.meta.title}</button></span>)}</span>}
        </div>
      </div>
    </section>
  )
}

export function DueToday({ cards, onDrill }: { cards: ReturnType<typeof deckStats>; onDrill: () => void }) {
  const fresh = Math.min(10, cards.total - cards.seen)
  const n = cards.due + fresh
  return (
    <section className="study-card" aria-labelledby="due-h">
      <p className="study-kind">Due today</p>
      <h2 id="due-h">{n ? `${n} question${n === 1 ? '' : 's'}` : 'All caught up'}</h2>
      <p className="muted">{n ? [cards.due && `${cards.due} to review`, fresh && `${fresh} new`].filter(Boolean).join(', ') : 'Nothing is due. Missed questions come back tomorrow.'}</p>
      <div className="study-foot">
        {n > 0 && <button onClick={onDrill}>Start the drill</button>}
        <span className="muted small">{cards.learned} of {cards.total} learned</span>
      </div>
    </section>
  )
}

export function SuggestedNext({ items, onPractice, onExplore }: { items: Suggestion[]; onPractice: (id: string) => void; onExplore: (id: string) => void }) {
  return (
    <section className="study-card" aria-labelledby="next-h">
      <p className="study-kind" id="next-h">Suggested next</p>
      {items.length === 0 && <p className="muted">You have practised every problem here. Bring one of your own, or beat a score below.</p>}
      {items.map(({ row, reason }) => (
        <div key={row.design.id} className="suggestion">
          <div><h3>{row.design.meta.title}</h3><p className="muted small">{reason}</p></div>
          <div className="row"><button onClick={() => onPractice(row.design.id)}>Practise</button><button className="link" onClick={() => onExplore(row.design.id)}>Explore</button></div>
        </div>
      ))}
    </section>
  )
}

// The Results tab: how the answer scores, what to do next, and the checks with a way to each fix.
import type { ReactNode } from 'react'
import type { Design } from '../model/schema'
import type { Check } from '../practice/checks'
import { hintsFor, MAX_HINT } from '../practice/hints'
import { fixFor, nextActions, STEPS, stepIndex, type NextAction } from '../practice/steps'
import { cardKey } from '../practice/cards'
import { today, useDeck } from './useDeck'

const ICON = { pass: '✓', fail: '✕', warn: '!', info: 'i' } as const

export function CheckList({ checks, onFix }: { checks: Check[]; onFix?: (a: Omit<NextAction, 'text'>) => void }) {
  return (
    <ul className="checks">
      {checks.map(c => (
        <li key={c.id} className={`lvl-${c.level}`}>
          <span className="check-icon">{ICON[c.level]}</span>
          <div><b>{c.title}</b>{c.detail && <p>{c.detail}</p>}
            {onFix && (c.level === 'fail' || c.level === 'warn') && <button className="link small" onClick={() => onFix(fixFor(c))}>Fix in {STEPS[stepIndex(fixFor(c).step)].title}</button>}</div>
        </li>
      ))}
    </ul>
  )
}

/** Hints, one at a time; saved attempts note how many were used. */
export function HintLadder({ attempt, reference, hints, onHint }: { attempt: Design; reference: Design; hints: number; onHint: (level: number) => void }) {
  const left = MAX_HINT - hints
  return (
    <section className="hints">
      <h4>Stuck?</h4>
      {hints > 0 && (
        <ul className="checks">
          {hintsFor(attempt, reference).slice(0, hints).map(h => (
            <li key={h.level} className={h.done ? 'lvl-pass' : 'lvl-info'}><span className="check-icon">{h.level}</span><div><b>{h.title}</b>{h.lines.map(l => <p key={l}>{l}</p>)}</div></li>
          ))}
        </ul>
      )}
      {left > 0 && <button className="small-btn" onClick={() => onHint(hints + 1)}>{hints ? 'Next hint' : 'Show a hint'}</button>}
      <p className="muted small">{hints > MAX_HINT ? 'You have opened the reference; saved attempts note that.' : left <= 0 ? 'That is every hint. The Review step compares your answer with the reference.'
        : `${left} hint${left === 1 ? '' : 's'} left, each a little more direct. Saved attempts note how many you used.`}</p>
    </section>
  )
}

export function ReviewSummary({ attempt, reference, result, onGo, onCompare, onSave, onReport, saved, timed }: {
  attempt: Design; reference: Design; result: { checks: Check[]; passed: number; total: number }
  onGo: (a: Omit<NextAction, 'text'>) => void; onCompare: () => void; onSave: () => void; onReport: () => void
  /** The result line after saving. */
  saved: string; timed?: ReactNode
}) {
  const deck = useDeck()
  const due = reference.questions.filter(q => { const c = deck[cardKey(reference.id, q)]; return !c || c.due <= today() }).length
  const order = { fail: 0, warn: 1, info: 2, pass: 3 }
  const open = result.checks.filter(c => c.level !== 'pass').sort((a, b) => order[a.level] - order[b.level])
  const passed = result.checks.filter(c => c.level === 'pass')
  const actions = nextActions(attempt, result.checks, due)
  return (
    <>
      {timed}
      <div className="result-score">
        <b>{result.passed}<span>/{result.total}</span></b>
        <div><p>checks pass against the reference design</p><span className="progress-bar" aria-hidden><i style={{ width: `${result.total ? (result.passed / result.total) * 100 : 0}%` }} /></span></div>
      </div>
      <div className="row wrap">
        <button className="primary" onClick={onCompare}>Compare with the reference</button>
        <button onClick={onSave}>Save attempt</button>
        <button onClick={onReport} title="Save your answer and its AI review as a readable Markdown file">Save report</button>
      </div>
      {saved && <p className="muted small" role="status">{saved}</p>}
      {actions.length > 0 && <>
        <h4>Do next</h4>
        <ol className="next-actions">{actions.map(a => <li key={`${a.step}${a.text}`}><button onClick={() => onGo(a)}><span>{a.text}</span><span className="muted">{STEPS[stepIndex(a.step)].title}</span></button></li>)}</ol>
      </>}
      {open.length > 0 && <><h4>To improve</h4><CheckList checks={open} onFix={onGo} /></>}
      {passed.length > 0 && <details className="passed-checks"><summary>{passed.length} passed</summary><CheckList checks={passed} /></details>}
    </>
  )
}

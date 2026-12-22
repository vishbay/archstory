// The steps before drawing. They use the whole middle of the window for writing instead of an empty canvas.
import { useState, type ReactNode } from 'react'
import type { Design } from '../model/schema'
import type { Cloud } from '../model/kinds'
import { CLARIFY } from '../practice/guide'
import { STEPS, stepIndex, type Clarified, type StepId } from '../practice/steps'
import { CustomRequirements } from './CustomRequirements'
import { EstimateCalculator } from './EstimateDialog'
import { ScaleTable } from './Numbers'

type SetAttempt = (d: Design, key?: string) => void

const NOTES: Record<string, { title: string; hint: string }> = {
  requirements: { title: 'Requirements and assumptions', hint: 'What must users be able to do?\nHow fast, how available, how consistent?\nHow many users, how much data?\nWhat is out of scope?' },
  estimates: { title: 'Your working', hint: '10M daily users × 5 reads = 50M a day ≈ 600/s, about 2,000/s at peak.\nReads dominate, so cache them.\n\nStorage = new items per day × size × days kept × copies' },
  api: { title: 'API', hint: 'POST /links { url } → { code }\nGET /{code} → 302\n\nThe main endpoints or messages, with what goes in and comes out.' },
  data_model: { title: 'Data model', hint: 'links: code (key), url, owner, created_at\nLooked up by code, so a key-value lookup.\n\nTables or keys, indexes, and how the data is partitioned.' },
  tradeoffs: { title: 'Trade-offs and bottlenecks', hint: 'What breaks first at 10× load, and how would you fix it? What does the design give up?' },
  decisions: { title: 'Key decisions', hint: 'Two or three big choices, each as: the options, what you picked and why, what you give up.\nExample: Queue or direct call? Queue: absorbs spikes; gives up immediate results.' },
  security: { title: 'Security and compliance', hint: 'Who can call what, secrets and keys, encryption, network isolation, and any rules that apply (PCI, GDPR, data residency).' },
  monitoring: { title: 'Monitoring and alerting', hint: 'What pages someone, what only files a ticket, and how you would trace a slow request.' },
}

export function NoteField({ attempt, setAttempt, name, code = false }: { attempt: Design; setAttempt: SetAttempt; name: string; code?: boolean }) {
  const n = NOTES[name]
  return (
    <label className={`sheet-note${code ? ' code' : ''}`} id={`note-${name}`}><span>{n.title}</span>
      <textarea placeholder={n.hint} spellCheck={!code} value={attempt.reasoning?.[name] ?? ''}
        onChange={e => setAttempt({ ...attempt, reasoning: { ...attempt.reasoning, [name]: e.target.value } }, `reasoning:${name}`)} />
    </label>
  )
}

function Sheet({ step, lead, onStep, timing, children }: { step: StepId; lead: string; onStep: (s: StepId) => void; /** On the clock, Next is under the timer, so moving on also moves the clock. */ timing: boolean; children: ReactNode }) {
  const i = stepIndex(step), next = STEPS[i + 1]
  return (
    <div className="worksheet">
      <div className="sheet-in">
        <header><p className="eyebrow">Step {i + 1} of {STEPS.length}</p><h2>{STEPS[i].title}</h2><p className="muted">{lead}</p></header>
        <div className="sheet-cols">{children}</div>
        {!timing && <footer><button className="primary" onClick={() => onStep(next.id)}>Next: {next.title}</button></footer>}
      </div>
    </div>
  )
}

/** The given requirements, ticked off against what the learner had thought of. */
function Compare({ problem, clarified, onChange }: { problem: Design; clarified: Clarified; onChange: (c: Clarified) => void }) {
  const r = problem.requirements, all = [...r.functional, ...r.nonFunctional]
  const had = clarified.had.filter(x => all.includes(x))
  const toggle = (x: string) => onChange({ ...clarified, had: had.includes(x) ? had.filter(y => y !== x) : [...had, x] })
  const list = (title: string, items: string[]) => items.length > 0 && (
    <><h4>{title}</h4>{items.map(x => <label key={x} className="check-row top"><input type="checkbox" checked={had.includes(x)} onChange={() => toggle(x)} /><span>{x}</span></label>)}</>
  )
  return (
    <>
      <p className="muted small">Tick the ones you had. You had <b>{had.length} of {all.length}</b>; the rest are what to ask about next time.</p>
      {list('Functional', r.functional)}
      {list('Non-functional', r.nonFunctional)}
      <h4>Scale</h4>
      <ScaleTable design={problem} />
    </>
  )
}

export function ClarifyBoard({ problem, attempt, setAttempt, clarified, onClarified, onStep, timing }: {
  problem: Design; attempt: Design; setAttempt: SetAttempt; clarified: Clarified; onClarified: (c: Clarified) => void; onStep: (s: StepId) => void; timing: boolean
}) {
  const wrote = !!attempt.reasoning?.requirements?.trim()
  return (
    <Sheet step="clarify" lead="Agree what to build before you draw anything." onStep={onStep} timing={timing}>
      <section className="sheet-card">
        <div className="prompt-card"><span>The interviewer says</span><b>Design: {problem.meta.title}</b>{problem.meta.summary && <p>{problem.meta.summary}</p>}</div>
        <NoteField attempt={attempt} setAttempt={setAttempt} name="requirements" />
      </section>
      <section className="sheet-card">
        {clarified.revealed ? (
          <>
            <div className="sheet-head"><h3>What the interviewer would tell you</h3><button className="link" onClick={() => onClarified({ ...clarified, revealed: false })}>Hide</button></div>
            <Compare problem={problem} clarified={clarified} onChange={onClarified} />
            <h4>Anything they missed?</h4>
            <CustomRequirements attempt={attempt} reference={problem} onChange={d => setAttempt(d)} />
          </>
        ) : (
          <>
            <h3>What to ask</h3>
            <p className="muted small">Ask these, decide on an answer, and write it down.</p>
            {CLARIFY.map((g, i) => (
              <details key={g.title} open={i === 0} className="ask-group">
                <summary>{g.title}</summary>
                <ul>{g.questions.map(q => <li key={q.ask}><b>{q.ask}</b><span>{q.changes}</span></li>)}</ul>
              </details>
            ))}
            <button className={wrote ? 'primary' : ''} onClick={() => onClarified({ ...clarified, revealed: true })}>{wrote ? 'Compare with the given requirements' : 'Show me the requirements'}</button>
            {!wrote && <p className="muted small">Write your own first if you can: asking for these is what the first five minutes are scored on.</p>}
          </>
        )}
      </section>
    </Sheet>
  )
}

export function EstimateSheet({ problem, attempt, setAttempt, cloud, revealed, onStep, timing }: {
  problem: Design; attempt: Design; setAttempt: SetAttempt; cloud: Cloud; revealed: boolean; onStep: (s: StepId) => void; timing: boolean
}) {
  const [calc, setCalc] = useState(false)
  return (
    <Sheet step="estimate" lead="Rough numbers are enough. Each one should change a decision." onStep={onStep} timing={timing}>
      <section className="sheet-card">
        {revealed && <><h3>Given</h3><ScaleTable design={problem} /></>}
        {!revealed && <p className="muted small">Use the numbers you assumed in <button className="link" onClick={() => onStep('clarify')}>Clarify</button>. The problem's own scale shows once you compare requirements there.</p>}
        <NoteField attempt={attempt} setAttempt={setAttempt} name="estimates" />
      </section>
      <section className="sheet-card">
        {calc
          ? <EstimateCalculator problem={problem} cloud={cloud} onAddToNotes={text => {
              const cur = attempt.reasoning?.estimates?.trim()
              setAttempt({ ...attempt, reasoning: { ...attempt.reasoning, estimates: cur ? `${cur}\n\n${text}` : text } })
            }} />
          : <>
              <h3>Check your numbers</h3>
              <p className="muted small">Work it out by hand first: requests per second, storage, bandwidth, cache size. The calculator shows this problem's numbers with the arithmetic behind each one.</p>
              <button onClick={() => setCalc(true)}>Open the calculator</button>
            </>}
      </section>
    </Sheet>
  )
}

export function ApiSheet({ attempt, setAttempt, onStep, timing }: { attempt: Design; setAttempt: SetAttempt; onStep: (s: StepId) => void; timing: boolean }) {
  return (
    <Sheet step="api" lead="The main endpoints, and the data they read and write. Pick the datastore from how the data is looked up." onStep={onStep} timing={timing}>
      <section className="sheet-card"><NoteField attempt={attempt} setAttempt={setAttempt} name="api" code /></section>
      <section className="sheet-card"><NoteField attempt={attempt} setAttempt={setAttempt} name="data_model" code /></section>
    </Sheet>
  )
}

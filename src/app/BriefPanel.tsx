// The Brief tab: the problem as an interviewer would state it (what it does, how well, how big), then what to do with it.
import { isProtocol, type Design } from '../model/schema'
import type { Cloud } from '../model/kinds'
import { EstimateTable, ScaleTable } from './Numbers'

export function BriefPanel({ design, cloud, onCalculator }: { design: Design; cloud: Cloud; onCalculator: () => void }) {
  const r = design.requirements
  const proto = isProtocol(design)   // a protocol has key ideas rather than requirements, and nothing to estimate
  const has = !!design.meta.summary || r.functional.length + r.nonFunctional.length + r.scale.length > 0
  return (
    <div className="req-body">
      {design.meta.summary && <p className="req-summary">{design.meta.summary}</p>}
      {r.functional.length > 0 && <><h5>{proto ? 'What it does' : 'Functional requirements'}</h5><ul className="reqs">{r.functional.map(x => <li key={x}>{x}</li>)}</ul></>}
      {r.nonFunctional.length > 0 && <><h5>{proto ? 'Gotchas' : 'Non-functional requirements'}</h5><ul className="reqs">{r.nonFunctional.map(x => <li key={x}>{x}</li>)}</ul></>}
      {r.scale.length > 0 && <><h5>{proto ? 'By the numbers' : 'Scale'}</h5><ScaleTable design={design} /></>}
      {!has && <p className="muted small">This design has no requirements listed.</p>}
      {!proto && <>
        <h5>Estimates</h5>
        <EstimateTable design={design} cloud={cloud} />
        <button className="small-btn" onClick={onCalculator}>Open the calculator</button>
      </>}
    </div>
  )
}

export function BriefActions({ design, onAsk, onPractice }: { design: Design; onAsk: () => void; onPractice?: () => void }) {
  const noun = isProtocol(design) ? 'protocol' : 'design'
  return (
    <div className="panel-foot brief-actions">
      {onPractice && <button className="primary" onClick={onPractice} title="Build your own answer to this problem and get it checked">Practise this</button>}
      <button onClick={onAsk} title={`Copy this ${noun} as a prompt for ChatGPT, Claude, Gemini or any assistant, then ask your questions about it`}>✦ Ask AI</button>
    </div>
  )
}

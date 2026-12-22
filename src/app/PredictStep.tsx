// "What happens next?": the player waits while the learner predicts the next hop, then shows it and says why.
import { useEffect } from 'react'
import { nameOf, type Cloud } from '../model/kinds'
import type { Design, Flow } from '../model/schema'
import { keyIsTaken, type Player } from './hooks'
import type { Predict } from './usePredict'

export function PredictStep({ design, flow, cloud, player, predict }: { design: Design; flow: Flow; cloud: Cloud; player: Player; predict: Predict }) {
  const { asking, step } = player
  const q = asking !== null ? predict.list.find(p => p.step === asking) : undefined
  const told = q ? undefined : predict.list.find(p => p.step === step && p.step in predict.answers)
  const name = (id: string) => { const n = design.nodes.find(x => x.id === id); return n ? nameOf(n, cloud) : id }
  const choose = (id: string) => { if (!q) return; predict.answer(q.step, id); player.reveal() }
  useEffect(() => {
    if (!q) return
    const onKey = (e: KeyboardEvent) => { const id = q.options[Number(e.key) - 1]; if (id && !keyIsTaken(e)) { e.preventDefault(); choose(id) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!predict.on) return null

  if (q) return (
    <section className="predict" aria-label="Predict the next step">
      <p className="predict-q" role="status"><b>What happens next?</b> {q.kind === 'async' ? `${name(q.from)} hands work off without waiting. Who gets it?` : `Who does ${name(q.from)} call?`}</p>
      <div className="predict-options">{q.options.map((id, i) => <button key={id} onClick={() => choose(id)}><kbd>{i + 1}</kbd>{name(id)}</button>)}</div>
    </section>
  )
  if (told) {
    const s = flow.steps[told.step], ok = predict.answers[told.step] === told.answer
    const all = predict.answered === predict.list.length
    return (
      <section className={`predict told ${ok ? 'ok' : 'no'}`} aria-label="Your prediction">
        <p className="predict-q" role="status"><b>{ok ? 'Right' : `Not here: it goes to ${name(told.answer)}`}</b> <span className="mono">{s.label}</span></p>
        {s.detail && <p>{s.detail}</p>}
        <div className="predict-foot"><span className="muted small">{all ? `You predicted ${predict.right} of ${predict.list.length}` : `${predict.right} of ${predict.answered} right so far`}</span>
          {step < player.last && <button className="primary" onClick={player.toggle}>{player.playing ? 'Pause' : 'Keep going'}</button>}</div>
      </section>
    )
  }
  return null
}

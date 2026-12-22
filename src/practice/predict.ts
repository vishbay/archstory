// "What happens next?": pauses while a flow plays, where the learner predicts the next hop before seeing it.
import { findEdge, type Design, type Flow } from '../model/schema'

export interface Prediction {
  /** The step being predicted. */
  step: number
  from: string
  kind: 'req' | 'async'
  /** Component ids to choose from, in the order shown; `answer` is one of them. */
  options: string[]; answer: string
}
const MAX_STOPS = 6, OPTIONS = 4

/** A shuffle that is the same every time for the same seed, so a question does not reorder while it is on screen. */
function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items]
  let x = (seed + 1) * 2654435761 >>> 0
  for (let i = out.length - 1; i > 0; i--) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0
    const j = x % (i + 1); [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Where to pause in a flow: up to six decisions, spread over it. Responses, work inside a component, the opening step and
 *  hops already seen are not worth asking about. */
export function predictions(d: Design, flow: Flow): Prediction[] {
  const seen = new Set<string>(), used = new Set(flow.steps.flatMap(s => [s.from, s.to]))
  const near = (id: string) => d.nodes.filter(n => findEdge(d, id, n.id)).map(n => n.id)
  const all = flow.steps.flatMap((s, step): Prediction[] => {
    const key = `${s.from}>${s.to}`, repeat = seen.has(key)
    seen.add(key)
    if (step === 0 || repeat || s.lost || s.from === s.to || (s.kind !== 'req' && s.kind !== 'async')) return []
    // wrong answers a learner could believe: what this component also talks to, then what this flow uses, then the rest
    const wrong = [...new Set([...near(s.from), ...used, ...d.nodes.map(n => n.id)])].filter(id => id !== s.from && id !== s.to).slice(0, OPTIONS - 1)
    return wrong.length < 2 ? [] : [{ step, from: s.from, kind: s.kind, answer: s.to, options: shuffle([s.to, ...wrong], step) }]
  })
  if (all.length <= MAX_STOPS) return all
  return Array.from({ length: MAX_STOPS }, (_, i) => all[Math.round((i * (all.length - 1)) / (MAX_STOPS - 1))])
}

/** The first pause between the current step and the one asked for, or null when the way is clear. Going back is always free. */
export function firstStop(step: number, target: number, stops: ReadonlySet<number>): number | null {
  for (let i = step + 1; i <= target; i++) if (stops.has(i)) return i
  return null
}

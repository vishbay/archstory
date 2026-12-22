// Practice follows the order of an interview. The six steps are the timer's six phases, so practising at your own pace
// and practising on the clock are the same path.
import type { Design } from '../model/schema'
import { stepProblem, writtenMonitoring } from './attempt'
import type { Check } from './checks'

export type StepId = 'clarify' | 'estimate' | 'api' | 'design' | 'deep' | 'review'
export interface StepInfo { id: StepId; title: string; /** The timer phase this step belongs to. */ phase: string; blurb: string }
export const STEPS: StepInfo[] = [
  { id: 'clarify', title: 'Clarify', phase: 'requirements', blurb: 'Agree what to build' },
  { id: 'estimate', title: 'Estimate', phase: 'estimates', blurb: 'Numbers that drive the design' },
  { id: 'api', title: 'API & data', phase: 'interface', blurb: 'The contract and the data' },
  { id: 'design', title: 'Design', phase: 'design', blurb: 'Components and request flows' },
  { id: 'deep', title: 'Deep dive', phase: 'deep', blurb: 'Bottlenecks and failures' },
  { id: 'review', title: 'Review', phase: 'wrap', blurb: 'Check, compare, improve' },
]
/** Where the step a learner is on is kept, per problem. */
export const stepKey = (id: string) => `archstory.step.${id}`
export const stepIndex = (id: StepId) => STEPS.findIndex(s => s.id === id)
export const isStep = (v: unknown): v is StepId => STEPS.some(s => s.id === v)

const wrote = (d: Design, ...keys: string[]) => keys.filter(k => d.reasoning?.[k]?.trim()).length
export type StepState = 'todo' | 'started' | 'done'
const of = (have: number, need: number): StepState => (have >= need ? 'done' : have ? 'started' : 'todo')

/** How far each step has got, judged only from the answer itself. `finished`: an attempt was saved or a review came back. */
export function stepStates(d: Design, finished: boolean): Record<StepId, StepState> {
  const flows = d.flows.filter(f => f.steps.length && f.steps.every(s => !stepProblem(d, s))).length
  const mon = writtenMonitoring(d)
  return {
    clarify: of(wrote(d, 'requirements'), 1),
    estimate: of(wrote(d, 'estimates'), 1),
    api: of(wrote(d, 'api', 'data_model'), 2),
    design: d.nodes.length >= 4 && d.edges.length >= 3 && flows ? 'done' : d.nodes.length ? 'started' : 'todo',
    deep: of(wrote(d, 'tradeoffs', 'decisions', 'security') + (wrote(d, 'monitoring') || mon.slos.length || mon.alerts.length ? 1 : 0), 2),
    review: finished ? 'done' : 'todo',
  }
}

export interface NextAction { step: StepId; text: string; /** A tab to open there, when the step has one for it. */ tab?: 'flows' | 'notes' | 'monitoring' | 'questions' }

/** Where in Practice a check is put right. */
export function fixFor(c: Check): { step: StepId; tab?: NextAction['tab'] } {
  if (c.id === 'monitoring') return { step: 'deep', tab: 'monitoring' }
  if (c.id === 'regions' || c.id.startsWith('region')) return { step: 'deep', tab: 'notes' }
  if (c.id === 'flows' || c.id.startsWith('flow:')) return { step: 'design', tab: 'flows' }
  return { step: 'design' }
}

/** The most useful things to do next, in order: what is broken, what was never written, then what to rehearse. */
export function nextActions(d: Design, checks: Check[], dueQuestions: number, max = 4): NextAction[] {
  const out: NextAction[] = checks.filter(c => c.level === 'fail').slice(0, 2).map(c => ({ ...fixFor(c), text: c.title }))
  const missing: [StepId, string, string, NextAction['tab']?][] = [
    ['clarify', 'requirements', 'Write the requirements in your own words'], ['estimate', 'estimates', 'Work out the main numbers'],
    ['api', 'api', 'List the main endpoints'], ['api', 'data_model', 'Sketch the data model'],
    ['deep', 'tradeoffs', 'Say what breaks first at 10x, and what you traded away', 'notes'],
  ]
  for (const [step, key, text, tab] of missing) if (!wrote(d, key)) out.push({ step, text, tab })
  if (dueQuestions) out.push({ step: 'deep', tab: 'questions', text: `Answer ${dueQuestions} follow-up question${dueQuestions === 1 ? '' : 's'} out loud` })
  return out.slice(0, max)
}

/** What the learner has uncovered on a problem, and which of the given requirements they had thought of. */
export interface Clarified { revealed: boolean; had: string[] }
export function cleanClarified(v: unknown, answer: Design): Clarified {
  const c = v as Partial<Clarified> | null
  if (c && typeof c.revealed === 'boolean') return { revealed: c.revealed, had: Array.isArray(c.had) ? c.had.filter(x => typeof x === 'string') : [] }
  // Answers drawn before requirements could be hidden were made with them in view.
  return { revealed: answer.nodes.length > 0, had: [] }
}

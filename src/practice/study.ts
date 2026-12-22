// What the home page tells a returning learner: what they were doing, what to do next, and where they stand on each
// problem. Everything is worked out from what this browser has saved.
import type { Design } from '../model/schema'
import { MOST_ASKED } from '../library/popularity'
import { answerStarted } from './attempt'
import type { Check } from './checks'
import { percent, practised, progressOf, type Progress } from './progress'
import { attemptKey, loadSnapshots, reviewKey, type Kv } from './snapshots'
import { isStep, stepKey, STEPS, stepStates, type StepId, type StepState } from './steps'
import { isRunning, timedKey, type TimedSession } from './timed'

type Score = { passed: number; total: number }

// ---------- what was opened, newest first ----------
export interface Recent { id: string; mode: 'explore' | 'practice'; at: number }
export const RECENT_KEY = 'archstory.recent'
const MAX_RECENT = 12
export const loadRecent = (kv: Kv): Recent[] => {
  const v = kv.get(RECENT_KEY)
  return Array.isArray(v) ? v.filter((r): r is Recent => !!r && typeof r.id === 'string' && (r.mode === 'explore' || r.mode === 'practice') && Number.isFinite(r.at)) : []
}
/** One entry per problem and mode, so going back and forth does not push older work out. */
export const noteRecent = (kv: Kv, r: Recent) => kv.set(RECENT_KEY, [r, ...loadRecent(kv).filter(x => x.id !== r.id || x.mode !== r.mode)].slice(0, MAX_RECENT))

// ---------- one row per problem ----------
export interface StudyRow {
  design: Design; progress: Progress
  steps: Record<StepId, StepState>; stepsDone: number
  /** The step the learner left off on. */
  at: StepId
  /** The latest check score: the working answer once something is drawn, otherwise the newest saved attempt. */
  last: Score | null
  timed: 'running' | 'paused' | null
  /** The learner's own answer, once something is drawn. */
  drawing: Design | null
}
export function studyRow(kv: Kv, design: Design, score: (a: Design, ref: Design) => Score & { checks?: Check[] }): StudyRow {
  const progress = progressOf(kv, design, score)
  const answer = kv.get(attemptKey(design.id)) as Design | null
  const snaps = loadSnapshots(kv, design.id)
  const started = !!answer && answerStarted(answer)
  const now = started ? JSON.stringify(answer) : ''
  const steps = started ? stepStates(answer, !!kv.get(reviewKey(design.id)) || snaps.some(s => JSON.stringify(s.design) === now))
    : Object.fromEntries(STEPS.map(s => [s.id, 'todo'])) as Record<StepId, StepState>
  const drawn = answer?.nodes?.length ? score(answer, design) : null
  const last = drawn?.total ? { passed: drawn.passed, total: drawn.total } : snaps[0]?.total ? { passed: snaps[0].passed, total: snaps[0].total } : null
  const at = kv.get(stepKey(design.id)), session = kv.get(timedKey(design.id)) as TimedSession | null
  return {
    design, progress, steps, stepsDone: Object.values(steps).filter(s => s === 'done').length,
    at: isStep(at) ? at : STEPS.find(s => steps[s.id] !== 'done')?.id ?? 'review', last,
    timed: isRunning(session) ? (session.pausedAt ? 'paused' : 'running') : null, drawing: answer?.nodes?.length ? answer : null,
  }
}

// ---------- continue ----------
/** Problems with work under way: a running clock first, then the most recently opened. */
export function unfinished(rows: StudyRow[], recent: Recent[]): StudyRow[] {
  const when = (r: StudyRow) => recent.find(x => x.id === r.design.id && x.mode === 'practice')?.at ?? 0
  return rows.filter(r => r.timed || (r.progress.inProgress && r.stepsDone < STEPS.length))
    .sort((a, b) => Number(!!b.timed) - Number(!!a.timed) || when(b) - when(a))
}
/** The design explored most recently that has not been practised: the natural next thing to practise. */
export const lastExplored = (rows: StudyRow[], recent: Recent[]): StudyRow | undefined =>
  recent.filter(r => r.mode === 'explore').map(r => rows.find(x => x.design.id === r.id)).find(r => r && !practised(r.progress))

// ---------- what next ----------
export interface Suggestion { row: StudyRow; reason: string }
/** Enough practised at one level to move up to the next. */
const ENOUGH = { easy: 2, medium: 4 } as const
const WEAK = 50

/** Up to two problems to take on: the most asked one at the learner's level, and a weak one worth another try. */
export function suggest(rows: StudyRow[], skip: string[] = []): Suggestion[] {
  const rank = (r: StudyRow) => { const i = MOST_ASKED.indexOf(r.design.id); return i < 0 ? MOST_ASKED.length : i }
  const fresh = rows.filter(r => !practised(r.progress) && !skip.includes(r.design.id)).sort((a, b) => rank(a) - rank(b))
  const done = (level: string) => rows.filter(r => r.design.meta.difficulty === level && practised(r.progress)).length
  const level = done('medium') >= ENOUGH.medium ? 'hard' : done('easy') >= ENOUGH.easy ? 'medium' : 'easy'
  const order = level === 'easy' ? ['easy', 'medium', 'hard'] : level === 'medium' ? ['medium', 'easy', 'hard'] : ['hard', 'medium', 'easy']
  const next = order.map(l => fresh.find(r => r.design.meta.difficulty === l)).find(Boolean) ?? fresh[0]
  const weak = rows.filter(r => r.progress.best && percent(r.progress.best) < WEAK && !r.timed && !skip.includes(r.design.id))
    .sort((a, b) => percent(a.progress.best!) - percent(b.progress.best!))[0]
  return [
    ...(next ? [{ row: next, reason: next.design.meta.difficulty ? `The most asked ${next.design.meta.difficulty} problem you have not practised` : 'One of yours that you have not practised' }] : []),
    ...(weak ? [{ row: weak, reason: `Your best is ${percent(weak.progress.best!)}%. Worth another try` }] : []),
  ]
}

// ---------- the library list ----------
export type LibrarySort = 'asked' | 'level' | 'progress'
export type LibraryStatus = 'all' | 'new' | 'practised'
const LEVEL = { easy: 0, medium: 1, hard: 2 } as const
export function listRows(rows: StudyRow[], o: { q: string; level: 'all' | 'easy' | 'medium' | 'hard'; status: LibraryStatus; sort: LibrarySort }): StudyRow[] {
  const q = o.q.trim().toLowerCase()
  const asked = (r: StudyRow) => { const i = MOST_ASKED.indexOf(r.design.id); return i < 0 ? MOST_ASKED.length : i }
  const by: Record<LibrarySort, (r: StudyRow) => number> = {
    asked, level: r => (r.design.meta.difficulty ? LEVEL[r.design.meta.difficulty] : 3),
    progress: r => (practised(r.progress) ? -1 - (r.last ? r.last.passed / r.last.total : 0) : 0),
  }
  return rows
    .filter(r => o.level === 'all' || r.design.meta.difficulty === o.level)
    .filter(r => o.status === 'all' || practised(r.progress) === (o.status === 'practised'))
    .filter(r => !q || [r.design.meta.title, r.design.meta.summary ?? '', ...r.design.meta.tags].some(t => t.toLowerCase().includes(q)))
    .sort((a, b) => by[o.sort](a) - by[o.sort](b) || asked(a) - asked(b))
}

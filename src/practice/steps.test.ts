import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../library'
import { addFlow, addNode, appendStep, blankAttempt, connect, updateNode } from './attempt'
import { earned, runChecks } from './checks'
import { applySkeleton, duplicateNode, SKELETONS } from './quick'
import { progressOf } from './progress'
import { attemptKey, collectBackup, parseBackup } from './snapshots'
import { cleanClarified, nextActions, stepStates, STEPS } from './steps'
import { PHASES } from './timed'
import { whatIfs } from './whatif'

const ref = LIBRARY.find(d => d.id === 'payment-ledger')!
const blank = blankAttempt(ref)

describe('practice steps', () => {
  it('are the timer phases, in order', () => expect(STEPS.map(s => s.phase)).toEqual(PHASES.map(p => p.id)))
  it('move from to do, to started, to done as the answer grows', () => {
    expect(new Set(Object.values(stepStates(blank, false)))).toEqual(new Set(['todo']))
    let d = { ...blank, reasoning: { requirements: 'Transfers', api: 'POST /transfers' } }
    expect(stepStates(d, false)).toMatchObject({ clarify: 'done', estimate: 'todo', api: 'started', design: 'todo' })
    const kinds = ['client', 'load_balancer', 'service', 'sql_db']
    for (const k of kinds) d = addNode(d, k).design as typeof d
    for (let i = 1; i < 4; i++) d = connect(d, kinds[i - 1], kinds[i]) as typeof d
    expect(stepStates(d, false).design).toBe('started')
    const f = addFlow(d)
    expect(stepStates(appendStep(f.design, f.id, 'client', 'load_balancer'), true)).toMatchObject({ design: 'done', review: 'done' })
  })
  it('suggests at most a few next actions, broken things first', () => {
    const list = nextActions(blank, runChecks(blank, ref).checks, 6)
    expect(list).toHaveLength(4)
    expect(list[0]).toMatchObject({ step: 'design', text: 'Add more components' })
    expect(list[1].step).toBe('clarify')
  })
  it('keeps requirements in view for answers drawn before they could be hidden', () => {
    expect(cleanClarified(null, blank).revealed).toBe(false)
    expect(cleanClarified(null, addNode(blank, 'cache').design).revealed).toBe(true)
    expect(cleanClarified({ revealed: false, had: ['a', 3] }, addNode(blank, 'cache').design)).toEqual({ revealed: false, had: ['a'] })
  })
})

describe('starting from a template', () => {
  it('scores nothing by itself, on every problem and template', () => {
    for (const r of LIBRARY) for (const s of SKELETONS) expect(runChecks(applySkeleton(blankAttempt(r), s), r).passed, `${r.id}/${s.id}`).toBe(0)
  })
  it('counts a part once it is explained, used in a flow, or changed to another kind', () => {
    const d = applySkeleton(blank, SKELETONS[0]), has = (x: typeof d, id: string) => runChecks(x, ref).checks.find(c => c.id === id)?.level
    expect(has(d, 'has:cache')).toBe('warn')
    expect(has(updateNode(d, 'cache', { description: 'Hot balances' }), 'has:cache')).toBe('pass')
    const f = addFlow(d)
    expect(has(appendStep(f.design, f.id, 'service', 'cache'), 'has:cache')).toBe('pass')
    const changed = updateNode(d, 'cache', { kind: 'queue' })
    expect(earned(changed, changed.nodes.find(n => n.id === 'cache')!)).toBe(true)
  })
  it('treats a component the learner adds or duplicates as their own', () => {
    const d = applySkeleton(blank, SKELETONS[0]), copy = duplicateNode(d, 'cache')!
    expect(copy.design.nodes.find(n => n.id === copy.id)!.starter).toBeUndefined()
    expect(runChecks(addNode(blankAttempt(ref), 'cache').design, ref).checks.length).toBeGreaterThan(0)
  })
})

describe('answers that are only written so far', () => {
  const written = { ...blank, reasoning: { requirements: 'Move money safely' } }
  const kv = { get: (k: string) => (k === attemptKey(ref.id) ? written : null), set: () => true }
  it('count as in progress, without a check score', () => expect(progressOf(kv, ref, runChecks)).toMatchObject({ inProgress: true, best: null }))
  it('survive a backup', () => {
    const b = collectBackup([ref.id], kv, new Date(0)), r = parseBackup(JSON.parse(JSON.stringify(b)), [ref.id])
    expect(r.ok && r.backup.attempts[ref.id]).toMatchObject({ nodes: [], reasoning: written.reasoning })
  })
})

describe('what-if questions', () => {
  it('ask once about each kind of part in the drawing', () => {
    expect(whatIfs(blank)).toEqual([])
    let d = blank
    for (const k of ['cache', 'cache', 'sql_db', 'client']) d = addNode(d, k).design
    expect(whatIfs(d).map(w => w.node)).toEqual(['cache', 'sql_db'])
  })
})

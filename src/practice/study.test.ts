import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../library'
import { addNode, blankAttempt } from './attempt'
import { runChecks } from './checks'
import { addSnapshot, attemptKey, newSnapshot, snapshotsKey, type Kv } from './snapshots'
import { stepKey, STEPS } from './steps'
import { lastExplored, listRows, loadRecent, noteRecent, RECENT_KEY, studyRow, suggest, unfinished } from './study'
import { pause, startSession, timedKey } from './timed'

const memory = (): Kv => { const m = new Map<string, unknown>(); return { get: k => (m.has(k) ? JSON.parse(JSON.stringify(m.get(k))) : null), set: (k, v) => (m.set(k, v), true) } }
const get = (id: string) => LIBRARY.find(d => d.id === id)!
const rows = (kv: Kv) => LIBRARY.map(d => studyRow(kv, d, runChecks))
const draw = (kv: Kv, id: string, kinds = ['client', 'service', 'sql_db']) => {
  let a = blankAttempt(get(id))
  for (const k of kinds) a = addNode(a, k).design
  kv.set(attemptKey(id), a); return a
}
const save = (kv: Kv, id: string, passed: number, total: number) =>
  kv.set(snapshotsKey(id), addSnapshot([], newSnapshot([], blankAttempt(get(id)), { passed, total }, null, '', new Date(1000))))

describe('recent problems', () => {
  it('keeps the newest first, once per problem and mode, and ignores junk', () => {
    const kv = memory()
    noteRecent(kv, { id: 'chat', mode: 'explore', at: 1 }); noteRecent(kv, { id: 'chat', mode: 'practice', at: 2 }); noteRecent(kv, { id: 'chat', mode: 'explore', at: 3 })
    expect(loadRecent(kv).map(r => `${r.id}/${r.mode}/${r.at}`)).toEqual(['chat/explore/3', 'chat/practice/2'])
    kv.set(RECENT_KEY, [null, { id: 4 }, { id: 'chat', mode: 'explore', at: 5 }])
    expect(loadRecent(kv)).toHaveLength(1)
  })
})

describe('a problem row', () => {
  it('is empty for a problem never touched', () =>
    expect(studyRow(memory(), get('chat'), runChecks)).toMatchObject({ stepsDone: 0, last: null, timed: null, at: 'clarify' }))
  it('knows the step left off on, and scores the drawing over older attempts', () => {
    const kv = memory(); save(kv, 'chat', 9, 10); draw(kv, 'chat'); kv.set(stepKey('chat'), 'deep')
    const r = studyRow(kv, get('chat'), runChecks), c = runChecks(kv.get(attemptKey('chat')) as never, get('chat'))
    expect(r.at).toBe('deep'); expect(r.last).toEqual({ passed: c.passed, total: c.total }); expect(r.steps.design).toBe('started')
  })
  it('falls back to the newest saved attempt once the answer is cleared', () => {
    const kv = memory(); save(kv, 'chat', 9, 10)
    expect(studyRow(kv, get('chat'), runChecks).last).toEqual({ passed: 9, total: 10 })
  })
})

describe('continue', () => {
  it('lists unfinished work by when it was opened, a timed interview first', () => {
    const kv = memory(); for (const id of ['chat', 'news-feed', 'url-shortener']) draw(kv, id)
    noteRecent(kv, { id: 'news-feed', mode: 'practice', at: 1 }); noteRecent(kv, { id: 'chat', mode: 'practice', at: 2 })
    expect(unfinished(rows(kv), loadRecent(kv)).map(r => r.design.id)).toEqual(['chat', 'news-feed', 'url-shortener'])
    kv.set(timedKey('news-feed'), pause(startSession(45, 0), 10))
    expect(unfinished(rows(kv), loadRecent(kv))[0]).toMatchObject({ timed: 'paused', design: { id: 'news-feed' } })
  })
  it('offers the last design explored but not practised', () => {
    const kv = memory(); draw(kv, 'chat')
    noteRecent(kv, { id: 'news-feed', mode: 'explore', at: 1 }); noteRecent(kv, { id: 'chat', mode: 'explore', at: 2 })
    expect(lastExplored(rows(kv), loadRecent(kv))?.design.id).toBe('news-feed')
  })
})

describe('what to practise next', () => {
  const level = (kv: Kv) => suggest(rows(kv))[0].row.design.meta.difficulty
  it('starts easy and moves up as problems are practised', () => {
    const kv = memory()
    expect(level(kv)).toBe('easy')
    for (const d of LIBRARY.filter(x => x.meta.difficulty === 'easy').slice(0, 2)) save(kv, d.id, 9, 10)
    expect(level(kv)).toBe('medium')
    for (const d of LIBRARY.filter(x => x.meta.difficulty === 'medium').slice(0, 4)) save(kv, d.id, 9, 10)
    expect(level(kv)).toBe('hard')
  })
  it('adds the weakest problem for another try, and never one that is already offered elsewhere', () => {
    const kv = memory(); save(kv, 'chat', 4, 10); save(kv, 'news-feed', 2, 10)
    expect(suggest(rows(kv))[1].row.design.id).toBe('news-feed')
    expect(suggest(rows(kv), ['news-feed'])[1].row.design.id).toBe('chat')
  })
  it('has nothing new to offer once everything is practised well', () => {
    const kv = memory(); for (const d of LIBRARY) save(kv, d.id, 9, 10)
    expect(suggest(rows(kv))).toEqual([])
  })
})

describe('the library list', () => {
  const all = { q: '', level: 'all', status: 'all', sort: 'asked' } as const
  it('sorts by how often a problem is asked, by level, or by progress', () => {
    const kv = memory(); save(kv, 'cloud-migration', 9, 10)
    expect(listRows(rows(kv), all)[0].design.id).toBe('url-shortener')
    expect(listRows(rows(kv), { ...all, sort: 'level' })[0].design.meta.difficulty).toBe('easy')
    expect(listRows(rows(kv), { ...all, sort: 'progress' })[0].design.id).toBe('cloud-migration')
  })
  it('filters by level, status and text', () => {
    const kv = memory(); save(kv, 'chat', 9, 10)
    expect(listRows(rows(kv), { ...all, status: 'practised' }).map(r => r.design.id)).toEqual(['chat'])
    expect(listRows(rows(kv), { ...all, status: 'new' })).toHaveLength(LIBRARY.length - 1)
    expect(listRows(rows(kv), { ...all, level: 'easy' }).every(r => r.design.meta.difficulty === 'easy')).toBe(true)
    expect(listRows(rows(kv), { ...all, q: ' LEDGER ' }).map(r => r.design.id)).toContain('payment-ledger')
  })
  it('covers every step', () => expect(Object.keys(rows(memory())[0].steps)).toEqual(STEPS.map(s => s.id)))
})

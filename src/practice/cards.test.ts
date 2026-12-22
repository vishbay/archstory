import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../library'
import { cardKey, cleanDeck, dayOf, deckStats, dueCards, INTERVALS, rate, topicCards, topicStats, type Deck, type Rating } from './cards'

const today = 20_000
describe('schedule', () => {
  it('spaces a question further apart each time you get it, and brings a miss back tomorrow', () => {
    let c = rate(undefined, 'got', today)
    expect(c).toMatchObject({ box: 1, due: today + INTERVALS[1], seen: 1 })
    c = rate(c, 'got', c.due); expect(c.box).toBe(2)
    c = rate(c, 'missed', c.due); expect(c).toMatchObject({ box: 0, last: 'missed' }); expect(c.due).toBe(today + INTERVALS[1] + INTERVALS[2] + 1)
  })
  it('keeps a partly-right answer in its box', () => {
    const c = rate({ box: 3, due: today, seen: 4, last: 'got' }, 'partly', today)
    expect(c).toMatchObject({ box: 3, due: today + INTERVALS[3] })
  })
  it('never goes past the last box', () => {
    let c = rate(undefined, 'got', today)
    for (let i = 0; i < 20; i++) c = rate(c, 'got', c.due)
    expect(c.box).toBe(INTERVALS.length - 1)
  })
  it('counts days in local time', () => {
    expect(dayOf(new Date(2026, 10, 10, 23, 59).getTime()) + 1).toBe(dayOf(new Date(2026, 10, 11, 0, 1).getTime()))
  })
})

describe('what to drill', () => {
  it('starts with new questions, limited per day', () => {
    const due = dueCards(LIBRARY, {}, today, 10)
    expect(due).toHaveLength(10); expect(due.every(c => !c.state)).toBe(true)
  })
  it('puts questions that are due before new ones, and leaves future ones out', () => {
    const [a, b, c] = LIBRARY[0].questions
    const deck: Deck = {
      [cardKey(LIBRARY[0].id, a)]: { box: 2, due: today - 1, seen: 2, last: 'got' },
      [cardKey(LIBRARY[0].id, b)]: { box: 0, due: today, seen: 1, last: 'missed' },
      [cardKey(LIBRARY[0].id, c)]: { box: 3, due: today + 5, seen: 3, last: 'got' },
    }
    const due = dueCards(LIBRARY, deck, today, 2)
    expect(due.map(x => x.question.id).slice(0, 2)).toEqual([a.id, b.id])
    expect(due.some(x => x.question.id === c.id && x.design.id === LIBRARY[0].id)).toBe(false)
    expect(due).toHaveLength(4)
    expect(deckStats(LIBRARY, deck, today)).toMatchObject({ seen: 3, due: 2, learned: 1 })
  })
  it('counts questions from designs outside the library', () => {
    const extra = { ...LIBRARY[1], id: 'mine-1', questions: LIBRARY[1].questions.slice(0, 2) }
    const all = [...LIBRARY, extra]
    const deck: Deck = { [cardKey(extra.id, extra.questions[0])]: { box: 3, due: today, seen: 2, last: 'got' } }
    expect(deckStats(all, deck, today)).toMatchObject({ total: deckStats(LIBRARY, {}, today).total + 2, seen: 1, due: 1, learned: 1 })
    expect(deckStats(LIBRARY, deck, today)).toMatchObject({ seen: 0, due: 0 })
    expect(dueCards(all, deck, today, 1000).some(c => c.design.id === 'mine-1' && c.question.id === extra.questions[1].id)).toBe(true)
  })
  it('ignores junk in storage', () => {
    expect(cleanDeck({ x: { box: 'a' }, y: { box: 9, due: 1, seen: 2, last: 'got' }, z: null })).toEqual({ y: { box: INTERVALS.length - 1, due: 1, seen: 2, last: 'got' } })
    expect(cleanDeck('nope')).toEqual({})
  })
})

describe('topics', () => {
  const of = (topic: string) => LIBRARY.flatMap(d => d.questions.filter(q => q.topic === topic).map(q => cardKey(d.id, q)))
  const deckOf = (marks: Record<string, Rating[]>, due = today + 9): Deck =>
    Object.fromEntries(Object.entries(marks).flatMap(([t, rs]) => rs.map((last, i) => [of(t)[i], { box: 1, due, seen: 1, last }])))
  it('puts the weakest first and topics not tried last, and needs two answers to call one weak', () => {
    const list = topicStats(LIBRARY, deckOf({ consistency: ['missed', 'partly'], scale: ['got', 'got'], security: ['missed'] }))
    expect(list.slice(0, 3).map(t => [t.topic, t.score, t.weak])).toEqual([['security', 0, false], ['consistency', 0.25, true], ['scale', 1, false]])
    expect(list.slice(3).every(t => !t.seen)).toBe(true)
  })
  it('gives up to half of the new questions to weak topics', () => {
    const due = dueCards(LIBRARY, deckOf({ consistency: ['missed', 'missed'] }), today, 10)
    expect(due).toHaveLength(10); expect(new Set(due.map(c => c.key)).size).toBe(10)
    expect(due.slice(0, 5).every(c => c.question.topic === 'consistency')).toBe(true)
    expect(due.slice(5).some(c => c.question.topic !== 'consistency')).toBe(true)
  })
  it('drills one topic, and goes back to the worst answers once all of it is seen', () => {
    expect(topicCards(LIBRARY, {}, today, 'security').every(c => c.question.topic === 'security')).toBe(true)
    const all = deckOf({ security: of('security').map((_, i) => (i === 2 ? 'missed' : 'got')) })
    expect(topicCards(LIBRARY, all, today, 'security')[0].key).toBe(of('security')[2])
  })
})

describe('library questions', () => {
  it('every design has 4 to 8 questions with answers and no em dashes', () => {
    for (const d of LIBRARY) {
      expect(d.questions.length, d.id).toBeGreaterThanOrEqual(4); expect(d.questions.length, d.id).toBeLessThanOrEqual(8)
      for (const q of d.questions) { expect(q.a.length, `${d.id}/${q.id}`).toBeGreaterThan(80); expect(q.q + q.a).not.toContain('—'); expect(q.targets.length).toBeGreaterThan(0) }
    }
  })
})

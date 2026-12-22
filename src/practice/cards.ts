// Spaced repetition for follow-up questions (a simple Leitner schedule). A question you get right comes back after
// longer and longer gaps; one you miss comes back tomorrow. Days are counted in the learner's local calendar.
import { QUESTION_TOPICS, type Design, type Question } from '../model/schema'

export type Rating = 'missed' | 'partly' | 'got'
export interface CardState { box: number; due: number; seen: number; last: Rating }
export type Deck = Record<string, CardState>   // keyed by "designId:questionId"

/** Days until the next review for each box. */
export const INTERVALS = [1, 2, 4, 8, 16, 32]

/** Today as a whole number of days, in local time, so a card due "tomorrow" turns up after midnight. */
export const dayOf = (ms: number) => { const d = new Date(ms); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000) }
export const cardKey = (designId: string, q: Question) => `${designId}:${q.id}`

export function rate(card: CardState | undefined, rating: Rating, today: number): CardState {
  const box = rating === 'missed' ? 0 : rating === 'partly' ? Math.max(0, (card?.box ?? 0)) : Math.min(INTERVALS.length - 1, (card ? card.box + 1 : 1))
  const days = rating === 'missed' ? 1 : INTERVALS[box]
  return { box, due: today + days, seen: (card?.seen ?? 0) + 1, last: rating }
}

export interface DrillCard { design: Design; question: Question; key: string; state?: CardState }

export type Topic = (typeof QUESTION_TOPICS)[number]
export const TOPIC_NAME: Record<Topic, string> = {
  requirements: 'Requirements', scale: 'Scale', data: 'Data', consistency: 'Consistency', reliability: 'Reliability',
  performance: 'Performance', security: 'Security', operations: 'Operations', tradeoffs: 'Trade-offs',
}
export interface TopicStat { topic: Topic; total: number; seen: number; /** 0 to 1 over the questions seen, from the latest answer to each. */ score: number; weak: boolean }
const WORTH = { got: 1, partly: 0.5, missed: 0 } as const

/** How the learner does on each topic, weakest first, topics not tried yet last. Two answers are the least that say anything. */
export function topicStats(designs: Design[], deck: Deck): TopicStat[] {
  return QUESTION_TOPICS.map(topic => {
    const states = designs.flatMap(d => d.questions.filter(q => q.topic === topic).map(q => deck[cardKey(d.id, q)]))
    const seen = states.filter(s => !!s), score = seen.length ? seen.reduce((n, s) => n + WORTH[s.last], 0) / seen.length : 0
    return { topic, total: states.length, seen: seen.length, score, weak: seen.length >= 2 && score < 0.6 }
  }).filter(t => t.total > 0).sort((a, b) => Number(!a.seen) - Number(!b.seen) || a.score - b.score || b.total - a.total)
}

/** Questions due today (seen before and now due), then new ones, up to a daily limit of new cards. Up to half of the new
 *  ones come from the topics the learner misses most. */
export function dueCards(designs: Design[], deck: Deck, today: number, newLimit = 10): DrillCard[] {
  const all = designs.flatMap(d => d.questions.map(q => ({ design: d, question: q, key: cardKey(d.id, q), state: deck[cardKey(d.id, q)] })))
  const due = all.filter(c => c.state && c.state.due <= today).sort((a, b) => a.state!.due - b.state!.due || a.state!.box - b.state!.box)
  const unseen = all.filter(c => !c.state)
  const weak = topicStats(designs, deck).filter(t => t.weak).map(t => t.topic)
  const rank = (c: DrillCard) => weak.indexOf(c.question.topic as Topic)
  const extra = unseen.filter(c => rank(c) >= 0).sort((a, b) => rank(a) - rank(b)).slice(0, Math.ceil(newLimit / 2))
  const fresh = [...extra, ...unseen.filter(c => !extra.includes(c))].slice(0, newLimit)
  return [...due, ...fresh]
}

/** A session on one topic: what is due, then new ones; when neither is left, the ones answered worst. */
export function topicCards(designs: Design[], deck: Deck, today: number, topic: Topic, limit = 10): DrillCard[] {
  const pool = designs.map(d => ({ ...d, questions: d.questions.filter(q => q.topic === topic) }))
  const due = dueCards(pool, deck, today, limit).slice(0, limit)
  if (due.length) return due
  return pool.flatMap(d => d.questions.map(q => ({ design: d, question: q, key: cardKey(d.id, q), state: deck[cardKey(d.id, q)] })))
    .sort((a, b) => WORTH[a.state!.last] - WORTH[b.state!.last] || a.state!.due - b.state!.due).slice(0, limit)
}

export function deckStats(designs: Design[], deck: Deck, today: number) {
  const keys = designs.flatMap(d => d.questions.map(q => cardKey(d.id, q)))
  const seen = keys.filter(k => deck[k])
  return {
    total: keys.length, seen: seen.length,
    due: seen.filter(k => deck[k].due <= today).length,
    learned: seen.filter(k => deck[k].box >= 3).length,   // reached an 8-day gap
  }
}

/** Keep only well-formed entries from storage. */
export function cleanDeck(raw: unknown): Deck {
  const out: Deck = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const c = v as CardState
    if (c && Number.isInteger(c.box) && Number.isFinite(c.due) && ['missed', 'partly', 'got'].includes(c.last)) out[k] = { box: Math.min(Math.max(c.box, 0), INTERVALS.length - 1), due: c.due, seen: c.seen | 0, last: c.last }
  }
  return out
}

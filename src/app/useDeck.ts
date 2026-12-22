import { useSyncExternalStore } from 'react'
import { cleanDeck, dayOf, rate, type Deck, type Rating, type Topic } from '../practice/cards'
import { store } from './hooks'

// The learner's review schedule for follow-up questions, shared by the Questions tab, the drill and the Home page.
const KEY = 'archstory.deck'
let deck: Deck | null = null
const listeners = new Set<() => void>()
const get = () => (deck ??= cleanDeck(store.get(KEY, {})))

export const useDeck = () => useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb) }, get)
export function rateCard(key: string, rating: Rating) {
  deck = { ...get(), [key]: rate(get()[key], rating, dayOf(Date.now())) }
  store.set(KEY, deck)
  listeners.forEach(l => l())
}
/** Read the schedule from storage again (after a backup is restored). */
export function reloadDeck() { deck = null; listeners.forEach(l => l()) }
export const today = () => dayOf(Date.now())

const OPEN = 'archstory:drill'
export interface DrillRequest { id: string | null; topic: Topic | null }
/** Open the drill: for one design, for one topic across the library, or with neither for what is due today. */
export const openDrill = (id: string | null = null, topic: Topic | null = null) => window.dispatchEvent(new CustomEvent<DrillRequest>(OPEN, { detail: { id, topic } }))
export const onOpenDrill = (cb: (r: DrillRequest) => void) => {
  const h = (e: Event) => cb((e as CustomEvent<DrillRequest>).detail)
  window.addEventListener(OPEN, h); return () => window.removeEventListener(OPEN, h)
}

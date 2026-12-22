import { useMemo, useState } from 'react'
import type { Design, Flow } from '../model/schema'
import { predictions } from '../practice/predict'
import { store } from './hooks'

const NONE: ReadonlySet<number> = new Set()
const KEY = 'archstory.predict'

/** The learner's predictions for the flow on screen. `stops` are the steps still to be predicted: the player waits before them. */
export function usePredict(design: Design, flow: Flow | undefined, allowed: boolean) {
  const [pref, setPref] = useState(() => store.get(KEY, false))
  const list = useMemo(() => (allowed && flow ? predictions(design, flow) : []), [design, flow, allowed])
  const on = pref && list.length > 0
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const key = `${design.id}/${flow?.id}`
  const [forKey, setForKey] = useState(key)
  if (forKey !== key) { setForKey(key); setAnswers({}) }
  const stops = useMemo(() => (on ? new Set(list.filter(p => !(p.step in answers)).map(p => p.step)) : NONE), [on, list, answers])
  const done = list.filter(p => p.step in answers)
  return {
    available: list.length > 0, on, list, answers, stops,
    right: done.filter(p => answers[p.step] === p.answer).length, answered: done.length,
    set: (v: boolean) => { setPref(v); store.set(KEY, v); setAnswers({}) },
    answer: (step: number, id: string) => setAnswers(a => ({ ...a, [step]: id })),
    clear: () => setAnswers({}),
  }
}
export type Predict = ReturnType<typeof usePredict>

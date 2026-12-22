import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../library'
import { firstStop, predictions } from './predict'

describe('predictions', () => {
  const each = LIBRARY.flatMap(d => d.flows.map(f => ({ d, f, list: predictions(d, f) })))
  it('ask a few answerable questions, in order, in every flow', () => {
    for (const { d, f, list } of each) {
      const at = `${d.id}/${f.id}`
      expect(list.length, at).toBeLessThanOrEqual(6)
      expect(list.map(p => p.step), at).toEqual([...new Set(list.map(p => p.step))].sort((a, b) => a - b))
      for (const p of list) {
        const s = f.steps[p.step]
        expect(p.step, at).toBeGreaterThan(0)
        expect([p.from, p.answer], at).toEqual([s.from, s.to])
        expect(p.options, at).toContain(p.answer); expect(p.options, at).not.toContain(p.from)
        expect(new Set(p.options).size, at).toBe(p.options.length); expect(p.options.length, at).toBeGreaterThanOrEqual(3)
      }
    }
  })
  it('are there for every built-in design', () => {
    for (const d of LIBRARY) expect(d.flows.some(f => predictions(d, f).length >= 2), d.id).toBe(true)
  })
  it('stay the same from one look to the next, and do not always put the answer in the same place', () => {
    const { d, f, list } = each[0]
    expect(predictions(d, f)).toEqual(list)
    expect(new Set(each.flatMap(e => e.list.map(p => p.options.indexOf(p.answer)))).size).toBe(4)
  })
})

describe('pausing', () => {
  const stops = new Set([3, 7])
  it('stops at the first question on the way forward, never on the way back', () => {
    expect(firstStop(0, 1, stops)).toBeNull(); expect(firstStop(2, 3, stops)).toBe(3)
    expect(firstStop(0, 9, stops)).toBe(3); expect(firstStop(3, 9, stops)).toBe(7); expect(firstStop(8, 2, stops)).toBeNull()
  })
})

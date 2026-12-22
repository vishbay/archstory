import { describe, expect, it } from 'vitest'
import { pageKey, pageSearch, readPage, type Page } from './pageUrl'

describe('page URLs', () => {
  const pages: Page[] = [
    { mode: 'home' }, { mode: 'guide' }, { mode: 'practice', problem: 'chat' },
    { mode: 'explore', design: 'chat', flow: 'send', view: 'timeline', network: true, zones: false, regions: true, monitoring: false },
    { mode: 'hood', design: 'tcp', flow: 'open', view: 'canvas' },
  ]
  it('reads back every page it writes', () => {
    for (const p of pages) expect(readPage(pageSearch(p), ['http', 'tcp'])).toEqual(p)
  })
  it('opens the home page for a bare address', () => expect(readPage('', []).mode).toBe('home'))
  it('falls back to Explore for protocol links while Under the hood is locked', () => {
    expect(readPage('?mode=hood&d=tcp', [])).toMatchObject({ mode: 'explore', design: 'tcp' })
    expect(readPage('?mode=hood', ['http', 'tcp'])).toMatchObject({ mode: 'hood', design: 'http' })
  })
  it('adds a history entry for a new page or design, not for a flow, view or layer', () => {
    const a: Page = { mode: 'explore', design: 'chat', flow: 'send', view: 'canvas' }
    expect(pageKey({ ...a, flow: 'read', view: 'timeline', network: true })).toBe(pageKey(a))
    expect(pageKey({ ...a, design: 'news-feed' })).not.toBe(pageKey(a))
    expect(pageKey({ mode: 'practice', problem: 'chat' })).not.toBe(pageKey(a))
  })
})

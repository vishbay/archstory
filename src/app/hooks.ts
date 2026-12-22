import type { Kv } from '../practice/snapshots'
import { firstStop } from '../practice/predict'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

// ---------- storage (best-effort: private windows may throw) ----------
/** One-time move of browser data saved under the pre-rename "sdl." prefix, so saved answers survive the rename. */
export function migrateStorage(from = 'sdl.', to = 'archstory.') {
  try {
    const old = Object.keys(localStorage).filter(k => k.startsWith(from))
    for (const k of old) {
      const next = to + k.slice(from.length)
      if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(k)!)
      localStorage.removeItem(k)
    }
  } catch { /* storage unavailable: nothing to migrate */ }
}
migrateStorage()

export const store = {
  get<T>(key: string, fallback: T): T {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback } catch { return fallback }
  },
  set(key: string, value: unknown): boolean { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } },
}

/** The same storage, shaped for the practice modules. */
export const storeKv: Kv = { get: k => store.get<unknown>(k, null), set: (k, v) => store.set(k, v) }

// ---------- theme ----------
export type ThemePref = 'system' | 'light' | 'dark'
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
const subscribe = (cb: () => void) => { media?.addEventListener('change', cb); return () => media?.removeEventListener('change', cb) }

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(() => store.get('archstory.theme', 'system'))
  const systemDark = useSyncExternalStore(subscribe, () => media?.matches ?? false)
  const resolved: 'light' | 'dark' = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
  useEffect(() => {
    const root = document.documentElement
    if (pref === 'system') delete root.dataset.theme
    else root.dataset.theme = pref
    store.set('archstory.theme', pref)
  }, [pref])
  // Every click flips what is shown. Landing on what the system already shows goes back to following the system, so a
  // click never changes only the icon (the old system, light, dark cycle had one invisible step whichever way the system was set).
  const toggle = () => setPref(() => { const next = resolved === 'dark' ? 'light' : 'dark'; return next === (systemDark ? 'dark' : 'light') ? 'system' : next })
  return { pref, resolved, toggle }
}

// ---------- flow player ----------
const BASE_MS = 1700

const NO_STOPS: ReadonlySet<number> = new Set()

/** `stops` are steps the learner predicts first: the player waits before each one, with it in `asking`, until `reveal`. */
export function usePlayer(length: number, resetKey: string, stops = NO_STOPS) {
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [nonce, setNonce] = useState(0)
  const [asking, setAsking] = useState<number | null>(null)
  const [key, setKey] = useState(resetKey)
  if (key !== resetKey) { setKey(resetKey); setStep(-1); setPlaying(false); setAsking(null) }
  if (asking !== null && !stops.has(asking)) setAsking(null)   // answered, or predictions were switched off

  const last = length - 1
  const stepMs = BASE_MS / speed
  const go = useCallback((i: number) => { setStep(Math.max(-1, Math.min(last, i))); setNonce(n => n + 1) }, [last])

  useEffect(() => {
    if (!playing || step >= last) return
    const t = setTimeout(() => { if (stops.has(step + 1)) { setPlaying(false); setAsking(step + 1); return } go(step + 1); if (step + 1 >= last) setPlaying(false) }, step < 0 ? 150 : stepMs)
    return () => clearTimeout(t)
  }, [playing, step, last, stepMs, go, stops])

  const toggle = () => {
    if (asking !== null) return
    if (playing) return setPlaying(false)
    if (step >= last) go(-1)
    setPlaying(true)
  }
  const jump = (i: number) => {
    setPlaying(false)
    const stop = firstStop(step, Math.min(i, last), stops)
    setAsking(stop)
    if (stop === null) go(i); else if (stop - 1 !== step) go(stop - 1)
  }
  const reveal = () => { if (asking !== null) { go(asking); setAsking(null) } }
  return { step, playing, speed, setSpeed, nonce, stepMs, packetMs: stepMs * 0.7, toggle, jump, asking, reveal, last, length }
}
export type Player = ReturnType<typeof usePlayer>

/** Whether the viewer asked the OS to reduce motion. */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Wide enough for the side panels to float over the canvas (below this they stack under it). */
const wideQuery = typeof matchMedia === 'function' ? matchMedia('(min-width: 901px)') : null
const subscribeWide = (cb: () => void) => { wideQuery?.addEventListener('change', cb); return () => wideQuery?.removeEventListener('change', cb) }
export const useWide = () => useSyncExternalStore(subscribeWide, () => wideQuery?.matches ?? true)

/** Below this width the right panel starts narrower. */
export const COMPACT_BELOW = 1180
export function useViewportWidth() {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  useEffect(() => {
    const on = () => setW(window.innerWidth)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return w
}

/** The right panel's width: what the learner dragged it to, kept between a readable minimum and half the window. */
export const PANEL_MIN = 300
export const panelMax = (width: number) => Math.max(PANEL_MIN, Math.min(720, Math.round(width / 2)))
export const panelWidth = (width: number, chosen: number | null) =>
  Math.min(panelMax(width), Math.max(PANEL_MIN, chosen ?? (width <= COMPACT_BELOW ? 320 : 360)))

/** The panel width for this window. `live` follows a drag; `width` changes when it ends, so the camera refits once. */
export function usePanelWidth(viewport: number) {
  const [chosen, setChosen] = useState<number | null>(() => store.get<number | null>('archstory.right.width', null))
  const [drag, setDrag] = useState<number | null>(null)
  const width = panelWidth(viewport, chosen)
  const set = (w: number | null) => { setDrag(null); setChosen(w); store.set('archstory.right.width', w) }
  return { width, live: drag === null ? width : panelWidth(viewport, drag), max: panelMax(viewport), set, setDrag }
}
export type PanelWidth = ReturnType<typeof usePanelWidth>

/** How far the floating panels cover the canvas, so the camera frames designs in the visible middle. `left` is what the caller has there. */
export function panelInsets(width: number, left: number, rightOpen: boolean, rightWidth = panelWidth(width, null)) {
  if (width <= 900) return { left: 12, right: 12 }          // stacked layout: nothing floats over the canvas
  return { left, right: rightOpen ? rightWidth + 20 : 12 }
}

/** Whether focus last moved by keyboard. Space on a control reached with Tab presses it; after a mouse click Space keeps playing the flow. */
let tabbed = false
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => { if (e.key === 'Tab') tabbed = true }, true)
  window.addEventListener('pointerdown', () => { tabbed = false }, true)
}
/** A key press that belongs to a field, an open dialog or a control in keyboard use, so page shortcuts must leave it alone. */
export function keyIsTaken(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement
  if (t.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return true
  return tabbed && (e.key === ' ' || e.key === 'Enter') && !!t.closest('button, a, summary')
}

/** The current time, refreshed every second while `active`. */
export function useNow(active: boolean, every = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())   // eslint-disable-line react-hooks/set-state-in-effect
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [active, every])
  return now
}

/** For a row of tabs that can overflow: marks whether it does (for an edge fade) and keeps the active tab in view sideways. */
export function useTabStrip(active: string) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      el.dataset.overflow = el.scrollWidth > el.clientWidth + 1 ? (el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 ? 'start' : el.scrollLeft > 1 ? 'both' : 'end') : ''
    }
    const on = el.querySelector<HTMLElement>('[aria-selected="true"]')
    const reveal = () => {   // scroll only the strip, so a phone page never jumps
      if (on) {
        const l = on.offsetLeft, r = l + on.offsetWidth
        if (l < el.scrollLeft) el.scrollLeft = l - 8
        else if (r > el.scrollLeft + el.clientWidth) el.scrollLeft = r - el.clientWidth + 8
      }
      update()
    }
    reveal()
    el.addEventListener('scroll', update, { passive: true })
    // labels can grow (a running clock in a tab name), so re-check when the strip or the active tab changes size
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(reveal) : null
    ro?.observe(el); if (on) ro?.observe(on)
    return () => { el.removeEventListener('scroll', update); ro?.disconnect() }
  }, [active])
  return ref
}

const TOPBAR_H = 48
/** On wide screens the bars float over the canvas: how much of its top they cover. The toolbar usually sits inside the top
 *  bar (`merged`); otherwise it is a second row that can wrap, measured through `ref`. 0 when stacked or in focus mode. */
export function useBars(width: number, merged = false, hidden = false) {
  const [h, setH] = useState(48)
  const ro = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect()
    if (!el) return
    ro.current = new ResizeObserver(() => setH(el.offsetHeight))
    ro.current.observe(el); setH(el.offsetHeight)
  }, [])
  return { ref, bars: width <= 900 || hidden ? 0 : merged ? TOPBAR_H : TOPBAR_H + h }
}

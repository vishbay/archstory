import { createContext } from 'react'

/** Where the canvas toolbar goes. On wide windows it moves into the top bar, so the two share one row above the diagram. */
export interface Bar {
  /** The place kept for it in the top bar. */
  slot: HTMLElement | null
  /** The window is wide enough for one row. */
  merged: boolean
  /** Focus mode: only the diagram and the player. */
  focus: boolean
}
export const BarContext = createContext<Bar>({ slot: null, merged: false, focus: false })

/** The narrowest window whose top bar has room for the toolbar. Practice has more buttons. */
export const mergeAt = (mode: string, tabs: number) => (mode === 'practice' ? 1420 : 1260) + (tabs > 2 ? 120 : 0)

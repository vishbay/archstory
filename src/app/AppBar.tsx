// The top bar: where you are, the mode, and (on wide windows) the canvas toolbar in the same row.
import type { Mode } from './pageUrl'
import { isConfigured, providerLabel } from '../ai/providers'
import { openAiSettings, useAiConfig } from './useAiConfig'
import type { useTheme } from './hooks'
import { MenuItem, MenuSep } from './Menu'

type Theme = ReturnType<typeof useTheme>
const themeText = (t: Theme) => (t.pref === 'system' ? `following your system (${t.resolved})` : t.pref)

export function AppBar({ mode, title, modes, onMode, onHome, onGuide, onPick, theme, slotRef, right, onFocus }: {
  mode: Mode; title: string
  modes: { key: Mode; label: string; title?: string }[]; onMode: (m: Mode) => void
  onHome: () => void; onGuide: () => void; onPick: () => void
  theme: Theme
  /** Set when the canvas toolbar goes in this bar. */
  slotRef?: (el: HTMLElement | null) => void
  /** Absent where there is no panel to toggle (home, the stacked small-screen layout). */
  right?: { open: boolean; toggle: () => void }
  onFocus?: () => void
}) {
  const page = mode === 'home' || mode === 'guide'
  const next = theme.resolved === 'dark' ? 'light' : 'dark'
  const noun = mode === 'practice' ? 'problem' : mode === 'hood' ? 'protocol' : 'design'
  return (
    <header className="topbar">
      <span className="icon-slot" aria-hidden />
      <button className="brand" onClick={onHome} title="Home" aria-label="ArchStory home"><img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="22" height="22" /><span className="brand-name">Arch<span>Story</span></span></button>
      {mode === 'guide' && <><span className="sep" /><span className="crumb">Interview guide</span></>}
      {!page && <>
        <span className="sep" />
        <button className="title-btn" onClick={onPick} aria-haspopup="dialog" title={`${title}. Switch ${noun} (⌘K / Ctrl+K)`}>
          <span className="title-text">{title}</span><span className="chev-down" aria-hidden>▾</span>
        </button>
        <nav className="seg" aria-label="Mode">
          {modes.map(m => <button key={m.key} className={mode === m.key ? 'on' : ''} aria-current={mode === m.key ? 'page' : undefined} title={m.title} onClick={() => onMode(m.key)}>{m.label}</button>)}
        </nav>
      </>}
      {slotRef ? <div className="bar-slot" ref={slotRef} /> : <span className="spacer" />}
      {mode === 'home' && <button className="ghost" onClick={onGuide} title="How to approach a system design interview">Interview guide</button>}
      {page && <>
        <AiTopButton />
        <button className="icon ghost" aria-label={`Theme: ${themeText(theme)}. Switch to ${next}`} title={`Theme: ${themeText(theme)}. Click for ${next}`} onClick={theme.toggle}>
          {theme.pref === 'system' ? '◐' : theme.pref === 'light' ? '☀' : '☾'}</button>
      </>}
      {onFocus && <button className="icon ghost" aria-label="Focus mode" title="Focus mode: only the diagram and the player (F)" onClick={onFocus}>
        <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 2H2v4M10 2h4v4M6 14H2v-4M10 14h4v-4" /></svg></button>}
      {right && <button className="icon ghost" aria-label="Show or hide the side panel" aria-expanded={right.open} title={`${right.open ? 'Hide' : 'Show'} the side panel`} onClick={right.toggle}>◫</button>}
    </header>
  )
}

/** The end of every "More" menu: settings that belong to the whole app. */
export function AppMenuItems({ theme }: { theme: Theme }) {
  const ai = useAiConfig()
  return (
    <>
      <MenuSep />
      <MenuItem onClick={openAiSettings} hint={isConfigured(ai) ? `${providerLabel(ai)} key` : 'copy and paste'}>AI settings</MenuItem>
      <MenuItem onClick={theme.toggle} hint={theme.pref === 'system' ? 'matches system' : undefined}>Switch to {theme.resolved === 'dark' ? 'light' : 'dark'} theme</MenuItem>
    </>
  )
}

/** AI settings in the top bar of the home page and guide (elsewhere they are in the More menu): a status dot (green when a key is connected) and where the AI features go. */
function AiTopButton() {
  const ai = useAiConfig()
  const ready = isConfigured(ai)
  const status = ready ? providerLabel(ai) : 'copy and paste'
  return (
    <button className={`ai-top${ready ? ' ready' : ''}`} onClick={openAiSettings} aria-label={`AI settings: ${ready ? `${status} key connected` : 'no key, copy and paste'}`}
      title={ready ? `Sending with your ${status} key. Change the provider or models per feature.` : 'Using copy and paste. Connect your own API key to send reviews, designs and interviews straight from here.'}>
      <i className="ai-dot" aria-hidden /><span className="ai-top-label">AI settings</span><span className="ai-top-status">{status}</span>
    </button>
  )
}

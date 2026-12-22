import { useState, type ReactNode } from 'react'
import { store } from './hooks'
import { openNumbers } from './numbersBus'
import { isConfigured, providerLabel } from '../ai/providers'
import { openAiSettings, useAiConfig } from './useAiConfig'

/** A collapsible sidebar section whose open/closed state survives reloads. */
export function Section({ id, title, count, forceOpen, children }: { id: string; title: string; count?: number; forceOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(() => store.get(`archstory.section.${id}`, true))
  const toggle = () => setOpen(o => { store.set(`archstory.section.${id}`, !o); return !o })
  const shown = open || forceOpen
  return (
    <section className="section">
      <button className="section-head" aria-expanded={shown} onClick={toggle}>
        <span className={`chev${shown ? ' open' : ''}`}>›</span>{title}{count !== undefined && <span className="count-pill">{count}</span>}
      </button>
      {shown && <div className="section-body">{children}</div>}
    </section>
  )
}

/** AI settings in the top bar of the home page and guide (elsewhere they are in the More menu): a status dot (green when a key is connected) and where the AI features go. */
export function AiTopButton() {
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

/** Scale and estimates live in the Numbers panel on the canvas; this line points there from the requirements. */
export function NumbersHint() {
  return <p className="muted small req-numbers">Scale and estimates: <button className="link" onClick={() => openNumbers('scale')}>Numbers</button> on the canvas.</p>
}

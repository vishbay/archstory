// The home page. A first visit gets a short introduction and a path to follow; after that it is a study dashboard:
// what to continue, what is due, what to take on next. The library comes straight after, either way.
import { useMemo } from 'react'
import type { Design } from '../model/schema'
import { runChecks } from '../practice/checks'
import { deckStats, topicStats } from '../practice/cards'
import { practised } from '../practice/progress'
import { lastExplored, loadRecent, studyRow, suggest, unfinished } from '../practice/study'
import { groupBySection } from '../protocols/sections'
import { storeKv } from './hooks'
import { HeroPreview, HowToImport, HowToInterview } from './HowTo'
import { LibraryTable } from './LibraryTable'
import { TopicProgress } from './TopicProgress'
import { ContinueCard, DueToday, SuggestedNext } from './StudyCards'
import { openAiSettings } from './useAiConfig'
import { openDrill, today, useDeck } from './useDeck'

/** A protocol timeline (Under the hood): no map, just what it is and a button to watch it. */
function ProtocolCard({ d, onWatch }: { d: Design; onWatch: () => void }) {
  return (
    <article className="design-card hood-card">
      <div className="card-body">
        <h3>{d.meta.title}</h3>
        {d.meta.summary && <p className="card-summary">{d.meta.summary}</p>}
        <div className="design-tags">
          {d.meta.difficulty && <span className={`diff diff-${d.meta.difficulty}`}>{d.meta.difficulty}</span>}
          {d.meta.tags.slice(0, 3).map(t => <span key={t} className="tag">{t}</span>)}
        </div>
        <p className="card-meta">{d.nodes.length} actors · {d.flows.length} scenario{d.flows.length === 1 ? '' : 's'}</p>
        <div className="row"><button className="primary" onClick={onWatch}>Watch</button></div>
      </div>
    </article>
  )
}

export function Home({ library, mine, protocols = [], onWatch, onExplore, onPractice, onGuide, onImport, onGenerate, onTour }: {
  library: Design[]; mine: Design[]
  /** Under the hood (labs): empty while the lab is locked, and then the section is not shown at all. */
  protocols?: Design[]; onWatch?: (id: string) => void
  onExplore: (id: string) => void; onPractice: (id: string) => void; onGuide: () => void
  onImport: () => void; onGenerate: () => void; onTour: () => void
}) {
  const first = library.find(d => d.id === 'url-shortener') ?? library[0]
  // Read once when the page opens; Home remounts each time the learner comes back to it.
  const rows = useMemo(() => [...library, ...mine].map(d => studyRow(storeKv, d, runChecks)), [library, mine])
  const recent = useMemo(() => loadRecent(storeKv), [])
  const deck = useDeck()
  const cards = deckStats([...library, ...mine], deck, today())
  const done = rows.filter(r => practised(r.progress)).length
  const returning = recent.length > 0 || done > 0 || cards.seen > 0

  const open = unfinished(rows, recent), explored = open.length ? undefined : lastExplored(rows, recent)
  const shown = open[0] ?? explored
  const next = suggest(rows, [...open.slice(0, 3), ...(explored ? [explored] : [])].map(r => r.design.id))
  const path = [
    { title: 'Read the interview guide', body: 'The six steps, what to ask in each, and the numbers worth knowing.', action: 'Open the guide', go: onGuide },
    { title: `Watch ${first.meta.title}`, body: 'Play each request through a finished design, hop by hop.', action: 'Explore it', go: () => onExplore(first.id) },
    { title: 'Practise it yourself', body: 'Work through the same six steps, then compare with the reference.', action: 'Start practising', go: () => onPractice(first.id) },
  ]

  return (
    <div className="home-page">
      {!returning && (
        <div className="hero-band">
          <section className="hero">
            <div className="hero-copy">
              <h1>System design, <span className="hero-grad">one request at a time.</span></h1>
              <p>Watch real architectures handle each request, build your own answer in the order of an interview, and get it checked.</p>
              <div className="row wrap hero-ctas">
                <button className="primary big" onClick={() => onPractice(first.id)}>Start practising</button>
                <button className="link" onClick={onTour}>Take the 1-minute tour</button>
              </div>
              <p className="hero-trust"><span>✓ Free and open source</span><span>✓ No account</span><span title="Nothing is collected: no analytics or trackers. Your work stays in this browser, and AI features send it only where you choose.">✓ Your work stays in this browser</span></p>
            </div>
            <HeroPreview />
          </section>
        </div>
      )}

      <div className={`home${returning ? ' dash' : ''}`}>
        {returning ? (
          <>
            <header className="dash-head">
              <h1>Your practice</h1>
              <p className="muted">{done} of {rows.length} problems practised</p>
            </header>
            <div className={`study-grid${shown ? '' : ' two'}`}>
              <ContinueCard row={open[0]} more={open.slice(1, 3)} explored={explored} onPractice={onPractice} />
              {cards.total > 0 && <DueToday cards={cards} onDrill={() => openDrill()} />}
              <SuggestedNext items={next} onPractice={onPractice} onExplore={onExplore} />
            </div>
            {cards.seen > 0 && (
              <section className="study-card topics-card" aria-labelledby="topics-h">
                <div className="topics-head"><p className="study-kind" id="topics-h">Your topics</p><span className="muted small">Weakest first. Choose one to drill it.</span></div>
                <TopicProgress stats={topicStats([...library, ...mine], deck)} />
              </section>
            )}
          </>
        ) : (
          <section aria-labelledby="path-h">
            <h2 className="section-title" id="path-h">New here? Start with these three</h2>
            <ol className="path">
              {path.map((p, i) => <li key={p.title}><span className="path-num" aria-hidden>{i + 1}</span><div><b>{p.title}</b><p>{p.body}</p><button onClick={p.go}>{p.action}</button></div></li>)}
            </ol>
          </section>
        )}

        <LibraryTable rows={rows} mine={new Set(mine.map(d => d.id))} onExplore={onExplore} onPractice={onPractice} onImport={onImport} onGenerate={onGenerate} />

        {protocols.length > 0 && (
          <section id="under-the-hood">
            <p className="eyebrow">Labs preview</p>
            <div className="lib-head"><h2>Under the hood</h2></div>
            <p className="lib-note muted">How the network protocols behind every design work, message by message: who sends what, the header fields on the wire, each side's state and how many round trips it costs.</p>
            {groupBySection(protocols).map(g => (
              <div key={g.section} className="hood-group" data-section={g.section}>
                <h3 className="hood-heading">{g.section}</h3>
                <div className="card-grid">
                  {g.designs.map(d => <ProtocolCard key={d.id} d={d} onWatch={() => onWatch?.(d.id)} />)}
                </div>
              </div>
            ))}
          </section>
        )}

        {!returning && <>
          <HowToInterview onPractice={() => onPractice(first.id)} onConnect={openAiSettings} />
          <HowToImport onImport={onImport} onGenerate={onGenerate} />
        </>}

        <footer className="home-foot">
          <span className="foot-brand">Arch<span>Story</span></span>
          <span className="muted small">Open source under the MIT license. Not affiliated with Amazon or Google.</span>
          <span className="spacer" />
          {returning && <button className="link small" onClick={onTour}>Take the tour</button>}
          <button className="link small" onClick={openAiSettings}>AI settings</button>
          <a className="small" href="https://github.com/vishbay/archstory" target="_blank" rel="noreferrer">GitHub</a>
        </footer>
      </div>
    </div>
  )
}

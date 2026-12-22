// Every problem in one list: what it is, how hard, how far the learner has got, and their last score.
import { useState } from 'react'
import { MiniMap } from './MiniMap'
import { Seg } from './CanvasToolbar'
import { StepDots } from './StudyCards'
import { practised } from '../practice/progress'
import { listRows, type LibrarySort, type LibraryStatus, type StudyRow } from '../practice/study'

type Level = 'all' | 'easy' | 'medium' | 'hard'

function Score({ r }: { r: StudyRow }) {
  if (!r.last) return <span className="muted">{practised(r.progress) ? 'Not checked' : 'Not started'}</span>
  const best = r.progress.best, pct = Math.round((r.last.passed / r.last.total) * 100)
  return (
    <span className="lib-score" title={[best && `Best: ${best.passed}/${best.total} checks`, r.progress.review !== null && `AI review: ${r.progress.review}/5`, r.progress.attempts && `${r.progress.attempts} saved attempt${r.progress.attempts === 1 ? '' : 's'}`].filter(Boolean).join('\n')}>
      <b>{r.last.passed}/{r.last.total}</b><span className="progress-bar" aria-hidden><i style={{ width: `${pct}%` }} /></span>
    </span>
  )
}

export function LibraryTable({ rows, mine, onExplore, onPractice, onImport, onGenerate }: {
  rows: StudyRow[]; mine: Set<string>
  onExplore: (id: string) => void; onPractice: (id: string) => void; onImport: () => void; onGenerate: () => void
}) {
  const [q, setQ] = useState('')
  const [level, setLevel] = useState<Level>('all')
  const [status, setStatus] = useState<LibraryStatus>('all')
  const [sort, setSort] = useState<LibrarySort>('asked')
  const shown = listRows(rows, { q, level, status, sort })
  const any = rows.some(r => practised(r.progress))
  return (
    <section id="library" aria-labelledby="library-h">
      <div className="lib-head">
        <h2 id="library-h">Problems</h2>
        <Seg label="Difficulty" value={level} onChange={setLevel} options={(['all', 'easy', 'medium', 'hard'] as const).map(l => ({ key: l, label: l === 'all' ? 'All' : l[0].toUpperCase() + l.slice(1) }))} />
        {any && <select value={status} aria-label="Show" onChange={e => setStatus(e.target.value as LibraryStatus)}>
          <option value="all">Practised or not</option><option value="new">Not practised</option><option value="practised">Practised</option></select>}
        <select value={sort} aria-label="Sort by" onChange={e => setSort(e.target.value as LibrarySort)}>
          <option value="asked">Most asked first</option><option value="level">Easiest first</option>{any && <option value="progress">Your progress first</option>}</select>
        <input className="search" placeholder="Search problems or tags…" aria-label="Search problems" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <table className="lib-table">
        <thead><tr><th scope="col">Problem</th><th scope="col">Level</th><th scope="col">Steps</th><th scope="col">Last score</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {shown.map(r => {
            const d = r.design, begun = r.timed !== null || r.progress.inProgress
            return (
              <tr key={d.id}>
                <th scope="row">
                  <button className="lib-open" onClick={() => onExplore(d.id)} title={`Explore ${d.meta.title}`}>
                    <span className="lib-map"><MiniMap design={d} /></span>
                    <span className="lib-text"><b>{d.meta.title}{mine.has(d.id) && <span className="tag">yours</span>}</b><span>{d.meta.summary}</span></span>
                  </button>
                </th>
                <td className="lib-level">{d.meta.difficulty && <span className={`diff diff-${d.meta.difficulty}`}>{d.meta.difficulty}</span>}</td>
                <td className="lib-steps"><StepDots steps={r.steps} /></td>
                <td className="lib-last"><Score r={r} /></td>
                <td className="lib-act"><button onClick={() => onExplore(d.id)}>Explore</button><button className={begun ? 'primary' : ''} onClick={() => onPractice(d.id)}>{begun ? 'Continue' : 'Practise'}</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!shown.length && <p className="muted lib-none">No problems match. <button className="link" onClick={() => { setQ(''); setLevel('all'); setStatus('all') }}>Clear the filters</button></p>}
      <div className="lib-own"><span><b>Practising something else?</b> Any system design question works the same way.</span><button onClick={onGenerate}>Make a design with AI</button><button onClick={onImport}>Import a design</button></div>
    </section>
  )
}

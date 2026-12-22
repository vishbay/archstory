// How the learner does on each kind of follow-up question, weakest first. Each topic starts a drill on it.
import { TOPIC_NAME, type TopicStat } from '../practice/cards'
import { openDrill } from './useDeck'

export function TopicProgress({ stats }: { stats: TopicStat[] }) {
  return (
    <ul className="topics">
      {stats.map(t => (
        <li key={t.topic}>
          <button className={t.weak ? 'weak' : ''} onClick={() => openDrill(null, t.topic)} title={`Drill ${TOPIC_NAME[t.topic].toLowerCase()} questions`}>
            <span className="topic-name">{TOPIC_NAME[t.topic]}</span>
            <span className="muted">{t.seen ? `${Math.round(t.score * 100)}%${t.weak ? ', weak' : ''}` : 'Not tried'}</span>
            <span className="progress-bar" aria-hidden><i style={{ width: `${t.score * 100}%` }} /></span>
          </button>
        </li>
      ))}
    </ul>
  )
}

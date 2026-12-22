// "What if it fails?" questions for the parts a learner's own design uses, to rehearse the deep dive.
import type { Design } from '../model/schema'
import { familyOf } from './checks'

const BY_FAMILY: Record<string, string> = {
  cache: 'It restarts empty at peak. What reaches the database, and does it cope?',
  database: 'Writes grow tenfold. What is the limit, and what do you partition by?',
  db_replica: 'It falls 30 seconds behind. Who sees stale data, and does it matter?',
  queue: 'Consumers stop for an hour. How big does the backlog get, and how do you catch up?',
  worker: 'It crashes halfway through a job. Is the job lost, or done twice?',
  entry: 'One client sends a hundred times its normal traffic. What protects everyone else?',
  service: 'One instance hangs but still accepts connections. How is it noticed and removed?',
  push_gateway: 'It restarts and every client reconnects at once. What stops the stampede?',
  cdn: 'It serves an old copy after an update. How long for, and can you purge it?',
  object_store: 'An upload succeeds but saving its record fails. Who cleans up?',
  auth: 'It is down. Can people who are already signed in keep working?',
  search_index: 'It misses an update. How does it get back in step with the source of truth?',
  geo_index: 'A location update arrives late or out of order. What does the user see?',
  key_gen: 'It is unreachable. Can you still create new items?',
  rate_limiter: 'Its counters are unavailable. Do you let requests through or turn them away?',
  payment_provider: 'It times out. Did the charge happen, and how do you find out?',
  notification_provider: 'It rejects half of your messages. Which do you retry, and for how long?',
  external_api: 'It becomes ten times slower. What stops it from using up your threads?',
  llm: 'It is slow or over its quota. What does the user get instead?',
  analytics: 'Events are counted twice. Does anyone notice, and how do you correct it?',
}

export interface WhatIf { node: string; label: string; question: string }
/** One question per kind of part, for the first component of that kind. */
export function whatIfs(d: Design): WhatIf[] {
  const seen = new Set<string>()
  return d.nodes.flatMap(n => {
    const f = familyOf(n), question = BY_FAMILY[f]
    if (!question || seen.has(f)) return []
    seen.add(f)
    return [{ node: n.id, label: n.label, question }]
  })
}

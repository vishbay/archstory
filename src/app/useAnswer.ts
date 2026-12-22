// A learner's answer to one problem and everything saved with it: undo history, saved attempts, the AI review, hints used,
// and what they have uncovered. All of it lives in this browser.
import { useEffect, useRef, useState } from 'react'
import type { Design } from '../model/schema'
import { answerStarted, blankAttempt } from '../practice/attempt'
import { runChecks } from '../practice/checks'
import { commit, initHistory, redo, undo } from '../practice/history'
import { addSnapshot, applyBackup, attemptKey, cleanHints, collectBackup, hintsKey, loadSnapshots, newSnapshot, parseBackup, reviewKey, snapshotsKey, type Snapshot } from '../practice/snapshots'
import { cleanClarified, type Clarified } from '../practice/steps'
import { askConfirm } from './confirm'
import { downloadJson } from './files'
import { store, storeKv as kv } from './hooks'
import type { StoredReview } from './ReviewPanel'
import { reloadDeck } from './useDeck'

const clarifiedKey = (id: string) => `archstory.clarified.${id}`
const ticksKey = (id: string) => `archstory.ticks.${id}`
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : [])

/** `onReplaced` runs when a different answer takes the place of this one, so selections in the old one can be dropped. */
export function useAnswer(ref: Design, problems: Design[], onReplaced: () => void) {
  const id = ref.id
  const load = () => store.get(attemptKey(id), blankAttempt(ref))
  const [hist, setHist] = useState(() => initHistory<Design>(load()))
  const attempt = hist.present
  const [review, setReviewState] = useState<StoredReview | null>(() => store.get(reviewKey(id), null))
  const [snaps, setSnaps] = useState<Snapshot[]>(() => loadSnapshots(kv, id))
  const [message, setMessage] = useState('')
  // Highest hint level used on this problem (4: opened the reference), so saved attempts can say how much help they had.
  const [hints, setHintsState] = useState(() => cleanHints(store.get(hintsKey(id), 0)))
  const setHints = (n: number) => { setHintsState(n); store.set(hintsKey(id), n) }
  const [clarified, setClarifiedState] = useState<Clarified>(() => cleanClarified(store.get(clarifiedKey(id), null), attempt))
  const setClarified = (c: Clarified) => { setClarifiedState(c); store.set(clarifiedKey(id), c) }
  const [ticks, setTicksState] = useState(() => strings(store.get(ticksKey(id), [])))
  const setTicks = (t: string[]) => { setTicksState(t); store.set(ticksKey(id), t) }

  /** Every edit goes through history; `key` groups rapid edits to one field into a single undo step. */
  const setAttempt = (d: Design, key?: string) => setHist(h => commit(h, d, key))
  const setReview = (r: StoredReview | null) => { setReviewState(r); store.set(reviewKey(id), r) }
  const [saved, setSaved] = useState<'idle' | 'saved' | 'failed'>('idle')
  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return }
    setSaved(store.set(attemptKey(id), attempt) ? 'saved' : 'failed')
  }, [attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveAttempt = (name: string) => {
    const next = addSnapshot(snaps, newSnapshot(snaps, attempt, runChecks(attempt, ref), review, name, new Date(), hints))
    setSnaps(next)
    setMessage(store.set(snapshotsKey(id), next) ? 'Attempt saved.' : 'Could not save: browser storage is blocked or full. Use Back up to keep a copy.')
  }
  /** An empty answer, with the requirements hidden again. Undo brings the old answer back. */
  const startOver = () => { setAttempt(blankAttempt(ref)); setReview(null); setHints(0); setTicks([]); setClarified({ revealed: false, had: [] }); onReplaced() }

  return {
    attempt, setAttempt, started: answerStarted(attempt), saved, review, setReview, snaps, message,
    canUndo: hist.past.length > 0, canRedo: hist.future.length > 0, undo: () => setHist(undo), redo: () => setHist(redo),
    hints, takeHint: (n: number) => { if (n > hints) setHints(n) },
    clarified, setClarified, ticks, setTicks, saveAttempt, startOver,
    clear: async () => {
      if (await askConfirm({ title: `Clear your answer for "${ref.meta.title}"?`, body: 'Your drawing and notes are removed. Saved attempts stay.', confirm: 'Clear answer', danger: true })) { startOver(); return true }
      return false
    },
    openAttempt: (s: Snapshot) => {
      setAttempt(s.design); setReview(s.review); onReplaced()
      setMessage(`Opened "${s.name}". Undo brings your previous answer back.`)
    },
    deleteAttempt: async (s: Snapshot) => {
      if (!await askConfirm({ title: `Delete "${s.name}"?`, body: 'This cannot be undone.', confirm: 'Delete attempt', danger: true })) return
      const next = snaps.filter(x => x.id !== s.id)
      setSnaps(next); store.set(snapshotsKey(id), next); setMessage('Attempt deleted.')
    },
    backUp: () => {
      const b = collectBackup(problems.map(d => d.id), kv, new Date())
      const n = Object.keys(b.attempts).length
      if (!n && !Object.keys(b.snapshots).length) return setMessage('Nothing to back up yet.')
      downloadJson(`archstory-practice-${new Date().toISOString().slice(0, 10)}.json`, b)
      setMessage(`Backed up ${n} answer${n === 1 ? '' : 's'} and ${Object.values(b.snapshots).reduce((a, l) => a + l.length, 0)} saved attempts.`)
    },
    restore: async (file: File) => {
      let json: unknown
      try { json = JSON.parse(await file.text()) } catch { return setMessage('That file is not valid JSON.') }
      const r = parseBackup(json, problems.map(d => d.id))
      if (!r.ok) return setMessage(r.errors.join(' '))
      const n = Object.keys(r.backup.attempts).length
      if (!await askConfirm({ title: `Restore ${n} answer${n === 1 ? '' : 's'}?`, body: 'Any different answer you have now is kept as a "Before restore" attempt.', confirm: 'Restore' })) return
      const byId = Object.fromEntries(problems.map(d => [d.id, d]))
      const done = applyBackup(r.backup, kv, new Date(), (pid, d) => { const c = runChecks(d, byId[pid]); return { passed: c.passed, total: c.total } })
      setHist(initHistory<Design>(load())); setReviewState(store.get(reviewKey(id), null)); setSnaps(loadSnapshots(kv, id)); reloadDeck(); onReplaced()
      setMessage(`Restored ${done.attempts} answer${done.attempts === 1 ? '' : 's'} and ${done.snapshots} new saved attempts${done.kept ? `; ${done.kept} current answer${done.kept === 1 ? ' was' : 's were'} kept as "Before restore"` : ''}.${r.skipped.length ? ` Skipped ${r.skipped.length}: ${r.skipped.join('; ')}.` : ''}`)
    },
  }
}
export type Answer = ReturnType<typeof useAnswer>

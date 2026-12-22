import type { StepId } from '../practice/steps'

export type PracticeTab = 'checklist' | 'brief' | 'ai' | 'build' | 'flows' | 'questions' | 'whatif' | 'notes' | 'monitoring' | 'results' | 'review' | 'attempts'
export const TAB_NAME: Record<PracticeTab, string> = {
  checklist: 'Checklist', brief: 'Brief', ai: 'Interviewer', build: 'Edit', flows: 'Flows', questions: 'Questions', whatif: 'What if', notes: 'Notes',
  monitoring: 'Monitoring', results: 'Results', review: 'AI review', attempts: 'Attempts',
}
const TABS: Record<StepId, PracticeTab[]> = {
  clarify: ['checklist', 'ai'], estimate: ['checklist', 'brief', 'ai'], api: ['checklist', 'brief', 'ai'],
  design: ['build', 'flows', 'checklist', 'brief', 'ai'],
  deep: ['questions', 'whatif', 'notes', 'monitoring', 'checklist', 'ai'],
  review: ['results', 'review', 'attempts', 'brief'],
}
/** The tabs for a step. The wrap-up of a timed interview keeps the results back until it ends, and a component selected
 *  outside the Design step adds the Edit tab. */
export function tabsFor(step: StepId, timing: boolean, picking: boolean): PracticeTab[] {
  const base: PracticeTab[] = step === 'review' && timing ? ['notes', 'checklist', 'ai'] : TABS[step]
  return picking && !base.includes('build') ? [...base, 'build'] : base
}

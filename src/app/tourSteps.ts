// Steps for the first-visit tours (selectors point at elements in App and Practice).
export interface TourStep { target: string; title: string; body: string }

export const EXPLORE_TOUR: TourStep[] = [
  { target: '.player', title: 'Play a request', body: 'Press ▶ (or space) to send a request through the system. ← and → step through it hop by hop.' },
  { target: '.stage-body', title: 'The architecture', body: 'Components sit in tier bands: clients at the top, then edge, entry, services, data and background work. Click any component to learn what it does.' },
  { target: '.right .tabs', title: 'Explanations', body: 'Brief has the requirements and numbers. Flow explains every hop with the actual message. Component and Notes cover trade-offs, scaling and failure handling. Questions has what an interviewer asks next, with model answers.' },
  { target: '.toolbar .tb-menu', title: 'Go deeper', body: 'Layers adds the VPC, subnets and availability-zone failure drills, shows SLOs, alerts and what to watch, and switches between neutral, AWS and GCP names. Timeline, next to it, shows the whole flow as a sequence.' },
  { target: 'nav[aria-label="Mode"]', title: 'Your turn', body: 'Switch to Practice to build your own answer to any of these problems and get it checked.' },
]

export const PRACTICE_TOUR: TourStep[] = [
  { target: '.left', title: 'Add components', body: 'Click a component in the palette, or drag it onto the canvas. Faster: press / and type, like "redis" or "kafka". Each lands in its tier band automatically.' },
  { target: '.toolbar', title: 'Connect and undo', body: 'Press Connect (or C), click a caller, then what it calls. Undo and Redo are here too, and your answer saves as you go.' },
  { target: '.right .tabs', title: 'Flows, checks and review', body: 'Record request flows, run the automatic checks, compare with the reference, and get an AI review.' },
  { target: '.right .tabs', title: 'Rehearse', body: 'Interview runs a timed mock interview with a checklist per phase, or an AI interviewer on your own key. Press ? any time for keyboard shortcuts.' },
]

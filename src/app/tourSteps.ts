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
  { target: '.rail', title: 'Six steps, like the interview', body: 'Work down the steps: agree what to build, estimate, sketch the API and data, draw, go deep, then review. You can jump to any of them.' },
  { target: '.worksheet, .stage-body', title: 'Your workspace', body: 'It changes with the step: room to write first, then a canvas to draw your design and record request flows. Everything saves as you go.' },
  { target: '.right .tabs', title: 'Help for this step', body: 'The checklist shows what an interviewer listens for and how to say it. Interviewer is a mock interview on your own AI key.' },
  { target: '.rail-foot', title: 'When you are ready', body: 'Time me runs the same steps on the clock. Your results and the reference design wait in Review.' },
]

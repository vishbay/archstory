// The archstory/v1 design format. Everything (library, imports, LLM output, practice answers) is one of these.
// Zod is the single source of truth: types are inferred and the published JSON Schema is generated from it.
import { z } from 'zod'

export const TIERS = ['client', 'edge', 'entry', 'services', 'data', 'async', 'external'] as const
export const STEP_KINDS = ['req', 'res', 'async', 'local'] as const
export const GROUP_KINDS = ['region', 'zone', 'network', 'tenant', 'cluster', 'boundary'] as const
export const HA_MODES = ['active-active', 'primary-standby', 'quorum', 'regional', 'single'] as const
export const NOTE_KINDS = ['tradeoff', 'scaling', 'failure', 'security', 'note'] as const
export const SLO_KINDS = ['availability', 'latency', 'freshness', 'durability', 'correctness'] as const
export const ALERT_SEVERITIES = ['page', 'ticket'] as const
export const REGION_ROLES = ['primary', 'secondary', 'active'] as const
export const DR_STRATEGIES = ['backup-restore', 'pilot-light', 'warm-standby', 'active-active'] as const
export const FOOTPRINTS = ['all', 'primary', 'global'] as const
export const REPLICATION_MODES = ['sync', 'async', 'backup', 'none'] as const
export const SITES = ['cloud', 'onprem'] as const
export const DESIGN_KINDS = ['system', 'protocol'] as const
export const LAYOUTS = ['lifelines', 'free'] as const

const Id = z.string().regex(/^[a-z0-9][a-z0-9_-]*$/, 'ids are lowercase letters, digits, "-" or "_"')

export const NodeSchema = z.object({
  id: Id,
  label: z.string().min(1).describe('Cloud-neutral display name, e.g. "Load Balancer"'),
  kind: z.string().min(1).describe('Component type, e.g. load_balancer (L7, HTTP), network_load_balancer (L4, TCP/UDP), service, cache, sql_db. Unknown kinds are allowed.'),
  tier: z.enum(TIERS).optional().describe('Band on the canvas. Defaults from kind when omitted.'),
  description: z.string().optional(),
  group: Id.optional().describe('Id of a group (region, tenant, …) this node sits inside'),
  subnet: Id.optional().describe('Override the subnet chosen by tier; "none" places the node outside the VPC (managed service)'),
  site: z.enum(SITES).optional()
    .describe('Where it runs: "cloud" (default) or "onprem" (your own data centre, reached from the cloud over a hybrid_link node). An on-prem node sits outside the VPC, the cloud zones and the regions: it takes no cloud subnet, regions or replication, and zones and ha are ignored'),
  zones: z.number().int().positive().optional().describe('Availability zones this node spans; defaults to network.zones'),
  ha: z.enum(HA_MODES).optional()
    .describe('How it survives a zone failure. Defaults by kind: services active-active, SQL/cache primary-standby, managed services regional'),
  replicas: z.number().int().positive().optional(),
  starter: z.boolean().optional().describe('Practice answers only: placed by a starting template and not yet explained or used by the learner'),
  regions: z.enum(FOOTPRINTS).optional()
    .describe('Where it runs when the design has a regions section: "all" (a copy in every region, run as the DR strategy says), "primary" (only in the primary region, so it is lost with it), "global" (one global service outside any region: DNS, CDN, global load balancer, or a globally replicated store). Defaults: edge tier (DNS, CDN, WAF) global, everything else all; clients and external services always sit outside the regions'),
  replication: z.enum(REPLICATION_MODES).optional()
    .describe('Data stores only: how its data reaches other regions. "sync" (a write commits in two regions: nothing lost, every write pays a cross-region round trip), "async" (replicated after commit: a region loss loses the replication lag), "backup" (snapshots copied across: loses everything since the last one), "none". Defaults to "backup" for the backup-restore strategy, "none" for caches, otherwise "async"'),
  icon: z.string().optional().describe('Emoji override'),
  at: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional()
    .describe('Protocol designs with meta.layout "free": the position of the node centre in percent (0 to 100) of the free canvas, x from the left and y from the top'),
  cloud: z.object({ aws: z.string().optional(), gcp: z.string().optional(), azure: z.string().optional() }).optional()
    .describe('Provider-specific product names, e.g. { "aws": "ALB", "gcp": "Cloud Load Balancing" }'),
})

export const SubnetSchema = z.object({
  id: Id, label: z.string(),
  public: z.boolean().default(false).describe('Has a route to the internet gateway'),
  tiers: z.array(z.enum(TIERS)).default([]).describe('Nodes in these tiers land in this subnet unless they override it'),
  cidr: z.string().optional(),
})

export const NetworkSchema = z.object({
  cidr: z.string().optional().describe('VPC address range, e.g. 10.0.0.0/16'),
  zones: z.number().int().min(1).max(6).default(1).describe('Availability zones the VPC spans'),
  subnets: z.array(SubnetSchema).min(1),
  egress: z.enum(['nat', 'none']).default('nat').describe('How private subnets reach the internet'),
}).describe('Optional network layer: VPC, subnets and availability zones')

export const RegionSchema = z.object({
  id: Id, name: z.string().min(1).describe('Display name, e.g. "us-east-1" or "Europe (Frankfurt)"'),
  role: z.enum(REGION_ROLES).describe('primary serves traffic and secondary waits as the DR site (backup-restore, pilot-light, warm-standby); every region is active in active-active'),
})

export const RegionsSchema = z.object({
  regions: z.array(RegionSchema).min(2),
  strategy: z.enum(DR_STRATEGIES)
    .describe('Disaster recovery strategy, cheapest and slowest first: backup-restore (restore data and redeploy: hours), pilot-light (data replicated, compute off: tens of minutes), warm-standby (a scaled-down copy running: minutes), active-active (every region serves: near zero)'),
  rto: z.string().describe('Recovery time objective: how long the system may be down after losing a region, e.g. "15 min"'),
  rpo: z.string().describe('Recovery point objective: how much recent data may be lost, e.g. "1 min" or "0"'),
  failover: z.string().describe('How traffic moves to the surviving region, e.g. "DNS failover on health checks" or "global load balancer with anycast IPs"'),
  dnsTtl: z.number().int().positive().optional().describe('TTL in seconds of the DNS records failover changes; resolvers keep sending users to the failed region until it expires'),
}).describe('Optional multi-region layer: regions, disaster recovery strategy, RTO and RPO, and how traffic fails over')

export const GroupSchema = z.object({ id: Id, label: z.string(), kind: z.enum(GROUP_KINDS).default('boundary') })

export const EdgeSchema = z.object({
  from: Id, to: Id,
  label: z.string().optional(), protocol: z.string().optional(),
  async: z.boolean().optional().describe('Fire-and-forget / queued connection'),
})

export const StepSchema = z.object({
  from: Id, to: Id,
  kind: z.enum(STEP_KINDS).describe('req/res/async travel an edge (either direction); local happens inside one node (from === to)'),
  phase: z.string().optional().describe('Stage of the flow this step belongs to, e.g. "Request in" or "Persist & replicate". Consecutive steps with the same phase are grouped in the step list; a step with no phase continues the previous one'),
  label: z.string().describe('Short wire label, e.g. "GET /aZ3k9Q" or "SET key ttl=24h"'),
  detail: z.string().optional().describe('Why this hop happens; the teaching text'),
  payload: z.string().optional().describe('Example message: HTTP, SQL, JSON event…'),
  state: z.record(Id, z.string().min(1)).optional()
    .describe('Protocol designs: the named state of each listed actor (node id) AFTER this step, e.g. { "client": "ESTABLISHED" }. Actors not listed keep their state'),
  fields: z.array(z.object({
    name: z.string().min(1).describe('Header field or section, e.g. "flags" or "seq"'),
    value: z.string().describe('Its value in this message, e.g. "SYN, ACK" or "5000"'),
    note: z.string().optional().describe('Why it has this value'),
  })).optional().describe('Protocol designs: the anatomy of the message on the wire (flags, sequence numbers, header bits, sections)'),
  wait: z.number().positive().optional()
    .describe('Protocol designs: a fixed wait in milliseconds that does not change with the distance (a retransmission timeout, a client timeout). Overrides delay'),
  delay: z.number().nonnegative().optional()
    .describe('One-way network delay of this step, in one-way trips (half a round trip). Defaults to 1 for a step between two nodes, 0 for a local step and 0 for a lost step; use 0 for a message sent right behind the previous one. A local step with a delay is a wait, such as a retransmission timeout'),
  lost: z.boolean().optional()
    .describe('Protocol designs: the message is sent but never arrives (req, res and async steps only). It takes no network time unless it has a delay of its own; show the wait before the retransmission as a following local step with a delay'),
  data: z.record(Id, z.object({
    title: z.string().min(1).optional().describe('Name of the data structure, e.g. "log" or "tokens". Defaults to "data"'),
    items: z.array(z.string()).describe('Its contents after this step, one short line each, e.g. ["1: x=1 (term 1)", "2: y=2 (term 1)"]. The UI shows at most 6 lines and "+N more"'),
    mark: z.array(z.number().int().nonnegative()).optional().describe('Indexes in items that just changed or are special'),
  })).optional()
    .describe('Protocol designs: the contents of a data structure that belongs to each listed actor (node id) AFTER this step. Actors not listed keep what they had'),
})

export const FlowSchema = z.object({
  id: Id, title: z.string(), summary: z.string().optional(),
  steps: z.array(StepSchema).min(1),
})

export const QUESTION_TOPICS = ['requirements', 'scale', 'data', 'consistency', 'reliability', 'performance', 'security', 'operations', 'tradeoffs'] as const
export const QuestionSchema = z.object({
  id: Id,
  q: z.string().describe('A follow-up question an interviewer would ask about this design'),
  a: z.string().describe('A short model answer: the points a strong candidate makes, in 2 to 4 sentences'),
  topic: z.enum(QUESTION_TOPICS).optional(),
  targets: z.array(Id).default([]).describe('Ids of the components the question is about'),
})

export const NoteSchema = z.object({
  target: Id.optional().describe('Node, group or flow id; omit for a design-wide note'),
  kind: z.enum(NOTE_KINDS).default('note'),
  text: z.string(),
})

export const SloSchema = z.object({
  id: Id, name: z.string(), kind: z.enum(SLO_KINDS),
  sli: z.string().describe('How it is measured: good events divided by all events, and where it is measured'),
  target: z.number().min(50).max(100).describe('Percent of events that must be good, e.g. 99.9'),
  threshold: z.string().optional().describe('What counts as a good event for latency or freshness SLOs, e.g. "< 100 ms"'),
  window: z.number().int().positive().default(30).describe('Rolling window in days'),
})

export const AlertSchema = z.object({
  id: Id, severity: z.enum(ALERT_SEVERITIES).describe('page: wake someone now (users are hurting); ticket: fix in working hours'),
  when: z.string().describe('The condition, with a threshold and duration'),
  why: z.string().describe('What it protects and why this severity'),
  target: Id.optional().describe('Component it watches'), slo: Id.optional().describe('SLO it protects'),
})

export const SignalSchema = z.object({
  target: Id, name: z.string(), metric: z.string().optional(), why: z.string().optional(),
}).describe('A signal specific to this design, shown with the component\'s standard signals')

export const DebugSchema = z.object({ symptom: z.string(), steps: z.array(z.string()).min(1) })

export const ObservabilitySchema = z.object({
  slos: z.array(SloSchema).default([]),
  alerts: z.array(AlertSchema).default([]),
  signals: z.array(SignalSchema).default([]),
  debug: z.array(DebugSchema).default([]),
}).describe('Optional monitoring layer: service level objectives, alerts, signals and debugging paths. Standard signals per component type are built in.')

export const DesignSchema = z.object({
  schema: z.literal('archstory/v1'),
  id: Id,
  meta: z.object({
    title: z.string(),
    summary: z.string().optional(),
    tags: z.array(z.string()).default([]),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
    author: z.string().optional(),
    source: z.string().optional(),
    kind: z.enum(DESIGN_KINDS).optional()
      .describe('"system" (default): a system design. "protocol": a step-by-step network protocol timeline, where nodes are the actors and flows are scenarios'),
    order: z.number().optional().describe('Sort position among designs of the same kind (lower first); designs without one sort by title after those with one'),
    section: z.string().min(1).optional().describe('Protocol designs: the group the module is listed under on Home and in the picker, e.g. "Network", "Security" or "Distributed systems". Free text; known sections come first in that order'),
    layout: z.enum(LAYOUTS).optional()
      .describe('Protocol designs: how the Architecture view places the actors. "lifelines" (default) uses the tier bands; "free" places every node at its own `at` position (a ring, a topology) with straight edges and no bands'),
    nodeSize: z.enum(['compact']).optional().describe('Protocol designs with a free layout: draw the nodes small, for rings with many actors'),
    rtt: z.number().positive().optional().describe('Protocol designs: the round trip time in milliseconds the module is drawn for, the default of the Distance control. Omit for 50 ms'),
  }),
  requirements: z.object({
    functional: z.array(z.string()).default([]),
    nonFunctional: z.array(z.string()).default([]),
    scale: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
    estimate: z.object({
      source: z.enum(['users', 'volume']).optional().describe('Work out daily writes from users (dau x writesPerUser) or from a stated volume'),
      dau: z.number().nonnegative().optional(), writesPerUser: z.number().nonnegative().optional(),
      volume: z.number().nonnegative().optional(), volumeUnit: z.enum(['second', 'day', 'month']).optional(),
      readsPerWrite: z.number().nonnegative().optional().describe('Reads for every write; use 0 for write-only systems'),
      peakFactor: z.number().nonnegative().optional().describe('Peak traffic as a multiple of the average'),
      writeBytes: z.number().nonnegative().optional().describe('Bytes stored per write'), readBytes: z.number().nonnegative().optional().describe('Bytes sent per read'),
      years: z.number().nonnegative().optional(), replicas: z.number().nonnegative().optional().describe('Copies of the data kept'),
      cachePercent: z.number().nonnegative().optional().describe("Percent of a day's reads worth caching"), perInstance: z.number().nonnegative().optional().describe('Requests per second one service instance handles'),
      objectPercent: z.number().nonnegative().optional().describe('Percent of stored data in object storage rather than a database (cost estimate)'),
      cdnPercent: z.number().nonnegative().optional().describe('Percent of egress already served by a CDN'), cdnPotential: z.number().nonnegative().optional().describe('Percent of egress a CDN could serve'),
      spotPercent: z.number().nonnegative().optional().describe('Percent of compute that is interruptible background work'),
    }).optional().describe('Starting numbers for the estimate calculator, matching the scale above'),
  }).default({ functional: [], nonFunctional: [], scale: [] }),
  nodes: z.array(NodeSchema).min(1),
  groups: z.array(GroupSchema).default([]),
  edges: z.array(EdgeSchema).default([]),
  flows: z.array(FlowSchema).default([]),
  notes: z.array(NoteSchema).default([]),
  network: NetworkSchema.optional(),
  regions: RegionsSchema.optional(),
  observability: ObservabilitySchema.optional(),
  questions: z.array(QuestionSchema).default([]).describe('Follow-up questions with model answers, for drilling'),
  reasoning: z.record(z.string(), z.string()).optional()
    .describe('Practice mode written answers keyed by section, e.g. { "estimates": "…", "api": "…" }'),
})

export type Question = z.infer<typeof QuestionSchema>
export type Tier = typeof TIERS[number]
export type HAMode = typeof HA_MODES[number]
export type StepKind = typeof STEP_KINDS[number]
export type Design = z.infer<typeof DesignSchema>
export type DNode = z.infer<typeof NodeSchema>
export type DEdge = z.infer<typeof EdgeSchema>
export type Flow = z.infer<typeof FlowSchema>
export type Step = z.infer<typeof StepSchema>
export type WireField = NonNullable<Step['fields']>[number]
export type Group = z.infer<typeof GroupSchema>
export type Network = z.infer<typeof NetworkSchema>
export type Observability = z.infer<typeof ObservabilitySchema>
export type Slo = z.infer<typeof SloSchema>
export type Alert = z.infer<typeof AlertSchema>
export type Subnet = z.infer<typeof SubnetSchema>
export type Regions = z.infer<typeof RegionsSchema>
export type Region = z.infer<typeof RegionSchema>
export type Footprint = typeof FOOTPRINTS[number]
export type Replication = typeof REPLICATION_MODES[number]

export type ParseResult = { ok: true; design: Design } | { ok: false; errors: string[] }

/** Shape check (zod) + referential checks a schema can't express. Errors are human-readable paths. */
/** Format ids from before the project was renamed to ArchStory; files using them still import. */
const LEGACY_FORMATS = new Set(['sysdesign/v1'])

export function parseDesign(input: unknown): ParseResult {
  const raw = input && typeof input === 'object' && LEGACY_FORMATS.has((input as { schema?: unknown }).schema as string)
    ? { ...input, schema: 'archstory/v1' } : input
  const r = DesignSchema.safeParse(raw)
  if (!r.success) return { ok: false, errors: r.error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`) }
  const d = r.data
  const errors: string[] = []
  const nodeIds = new Set<string>()
  for (const n of d.nodes) {
    if (nodeIds.has(n.id)) errors.push(`nodes: duplicate id "${n.id}"`)
    nodeIds.add(n.id)
  }
  if (d.meta.layout === 'free') for (const n of d.nodes) if (!n.at) errors.push(`node "${n.id}": a free layout needs "at" on every node`)
  const groupIds = new Set(d.groups.map(g => g.id))
  for (const n of d.nodes) if (n.group && !groupIds.has(n.group)) errors.push(`node "${n.id}": unknown group "${n.group}"`)
  d.edges.forEach((e, i) => {
    for (const end of [e.from, e.to]) if (!nodeIds.has(end)) errors.push(`edges[${i}] ${e.from}→${e.to}: unknown node "${end}"`)
  })
  const flowIds = new Set<string>()
  for (const f of d.flows) {
    if (flowIds.has(f.id)) errors.push(`flows: duplicate id "${f.id}"`)
    flowIds.add(f.id)
    f.steps.forEach((s, i) => {
      const at = `flow "${f.id}" step ${i + 1}`
      for (const end of [s.from, s.to]) if (!nodeIds.has(end)) errors.push(`${at}: unknown node "${end}"`)
      if (s.kind === 'local' && s.from !== s.to) errors.push(`${at}: a "local" step must have from === to`)
      if (s.kind !== 'local' && s.from === s.to) errors.push(`${at}: from === to needs kind "local"`)
      for (const k of Object.keys(s.state ?? {})) if (!nodeIds.has(k)) errors.push(`${at}: state for unknown node "${k}"`)
      if (s.lost && s.kind === 'local') errors.push(`${at}: a "local" step cannot be lost (only req, res and async steps travel the network)`)
      for (const [k, v] of Object.entries(s.data ?? {})) {
        if (!nodeIds.has(k)) errors.push(`${at}: data for unknown node "${k}"`)
        for (const m of v.mark ?? []) if (m >= v.items.length) errors.push(`${at}: data for "${k}" marks item ${m} but has only ${v.items.length} items`)
      }
      if (s.kind !== 'local' && s.from !== s.to && nodeIds.has(s.from) && nodeIds.has(s.to) && !findEdge(d, s.from, s.to))
        errors.push(`${at}: no edge between "${s.from}" and "${s.to}" (a step must follow a connection, and a response retraces the request path one connection at a time)`)
    })
  }
  if (d.network) {
    const subnetIds = new Set<string>()
    const claimed = new Map<string, string>()
    for (const s of d.network.subnets) {
      if (subnetIds.has(s.id)) errors.push(`network.subnets: duplicate id "${s.id}"`)
      subnetIds.add(s.id)
      for (const t of s.tiers) {
        if (claimed.has(t)) errors.push(`network.subnets: tier "${t}" is claimed by both "${claimed.get(t)}" and "${s.id}"`)
        else claimed.set(t, s.id)
      }
    }
    for (const n of d.nodes) if (n.subnet && n.subnet !== 'none' && !subnetIds.has(n.subnet) && n.site !== 'onprem')
      errors.push(`node "${n.id}": unknown subnet "${n.subnet}"`)
  } else {
    for (const n of d.nodes) if (n.subnet) errors.push(`node "${n.id}": has a subnet but the design has no network section`)
  }
  for (const n of d.nodes.filter(isOnPrem)) {
    if (n.subnet && n.subnet !== 'none') errors.push(`node "${n.id}": is on-premises, so it cannot sit in the cloud subnet "${n.subnet}"`)
    if (n.regions || n.replication) errors.push(`node "${n.id}": is on-premises, so it has no cloud regions or replication`)
  }
  if (d.regions) {
    const r = d.regions, ids = new Set<string>()
    for (const g of r.regions) { if (ids.has(g.id)) errors.push(`regions.regions: duplicate id "${g.id}"`); ids.add(g.id) }
    const roles = r.regions.map(g => g.role)
    if (r.strategy === 'active-active') {
      if (roles.some(x => x !== 'active')) errors.push('regions: active-active needs every region to have role "active"')
    } else if (roles.filter(x => x === 'primary').length !== 1 || roles.includes('active'))
      errors.push(`regions: ${r.strategy} needs exactly one "primary" region, the others "secondary"`)
  } else {
    for (const n of d.nodes) if ((n.regions || n.replication) && !isOnPrem(n)) errors.push(`node "${n.id}": has regions or replication but the design has no regions section`)
  }
  if (d.observability) {
    const o = d.observability, sloIds = new Set<string>(), alertIds = new Set<string>()
    for (const s of o.slos) { if (sloIds.has(s.id)) errors.push(`observability.slos: duplicate id "${s.id}"`); sloIds.add(s.id) }
    for (const a of o.alerts) {
      if (alertIds.has(a.id)) errors.push(`observability.alerts: duplicate id "${a.id}"`)
      alertIds.add(a.id)
      if (a.target && !nodeIds.has(a.target)) errors.push(`alert "${a.id}": unknown component "${a.target}"`)
      if (a.slo && !sloIds.has(a.slo)) errors.push(`alert "${a.id}": unknown SLO "${a.slo}"`)
    }
    o.signals.forEach((s, i) => { if (!nodeIds.has(s.target)) errors.push(`observability.signals[${i}]: unknown component "${s.target}"`) })
  }
  const questionIds = new Set<string>()
  for (const q of d.questions) {
    if (questionIds.has(q.id)) errors.push(`questions: duplicate id "${q.id}"`)
    questionIds.add(q.id)
    for (const t of q.targets) if (!nodeIds.has(t)) errors.push(`question "${q.id}": unknown component "${t}"`)
  }
  const targets = new Set([...nodeIds, ...groupIds, ...flowIds])
  d.notes.forEach((n, i) => { if (n.target && !targets.has(n.target)) errors.push(`notes[${i}]: unknown target "${n.target}"`) })
  return errors.length ? { ok: false, errors } : { ok: true, design: d }
}

/** A step-by-step protocol timeline rather than a system design. */
export const isProtocol = (d: Pick<Design, 'meta'>) => d.meta.kind === 'protocol'

/** The edge a hop travels, and whether it travels it backwards (responses ride request edges in reverse). */
export function findEdge(d: Pick<Design, 'edges'>, from: string, to: string): { edge: DEdge; index: number; reverse: boolean } | null {
  let index = d.edges.findIndex(e => e.from === from && e.to === to)
  if (index >= 0) return { edge: d.edges[index], index, reverse: false }
  index = d.edges.findIndex(e => e.from === to && e.to === from)
  return index >= 0 ? { edge: d.edges[index], index, reverse: true } : null
}

export const edgeId = (e: DEdge) => `${e.from}->${e.to}`

// Managed, regional services that normally live outside your VPC and are reached through a private endpoint.
// The hybrid link is outside the subnets too: it attaches to the VPC through a gateway.
const MANAGED_KINDS = new Set(['object_store', 'queue', 'nosql_db', 'stream', 'hybrid_link'])

/** Runs in your own data centre rather than the cloud. */
export const isOnPrem = (n: Pick<DNode, 'site'>) => n.site === 'onprem'

/** The subnet a node sits in, or null when it is outside the VPC (or the design has no network). */
export function subnetOf(d: Pick<Design, 'network'>, n: DNode, tier: Tier): Subnet | null {
  if (!d.network || n.subnet === 'none' || isOnPrem(n)) return null
  if (n.subnet) return d.network.subnets.find(s => s.id === n.subnet) ?? null
  if (MANAGED_KINDS.has(n.kind)) return null
  return d.network.subnets.find(s => s.tiers.includes(tier)) ?? null
}

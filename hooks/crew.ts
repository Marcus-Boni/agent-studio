// What the agents did, turned into what the studio shows. No engine calls here.

import type { Act, Agent, AlertKind, Costume, Hub, Job, Step, Task, Taste, Why } from '../types'
import { WARDROBE, costumeOf } from './cast'
import { MAX_ISLANDS } from './scene'
import type { Actor } from './scene'
import { kilo, money, span, times } from './words'
import type { Words } from './words'

const base = (path: string): string => path.split(/[\\/]/).pop() ?? ''
const host = (url: string): string => url.replace(/^\w+:\/\//, '').split('/')[0] ?? ''

// ---------------------------------------------------------------------------
// Tool calls.

export type Use = { name: string; input: unknown }

/** Calls about a to-do list: they move the progress bar and are not work of their own. */
const isWork = (use: Use): boolean => !/^(TodoWrite|Task(Create|Update|List|Get)|mcp__ccd_turn__.*|mcp__savvy-progress__.*|mcp__agent-studio__.*)$/.test(use.name)

// What comes before the command that matters: a change of folder, variables, wrappers.
const PREAMBLE = /^(?:(?:cd|pushd|Set-Location)\s+(?:"[^"]*"|'[^']*'|[^\s;&]+)\s*(?:&&|;|\n)|(?:export\s+)?\w+=(?:\$\([^)]*\)|"[^"]*"|'[^']*'|[^\s;&]*)(?:\s*(?:&&|;)|\s+(?=\S))|\$(?:env:)?\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^;\n]*)[;\n]|#[^\n]*\n|&\s|(?:rtk(?:\s+proxy)?|time|timeout\s+\S+)\s)\s*/

/** The command itself, its program named without folder or extension. */
const commandOf = (text: string): string => {
  let rest = text.slice(0, 2000)
  while (PREAMBLE.test(rest)) rest = rest.replace(PREAMBLE, '')
  const line = (rest.trim() || text).split('\n')[0] ?? ''
  return line.replace(/^(?:"([^"]+)"|'([^']+)'|(\S+))/, (_, a, b, c) => base(a ?? b ?? c).replace(/\.(cmd|exe|ps1)$/i, ''))
}

/** A tool call as the kind of work it is and on what. */
export const stepOf = ({ name, input }: Use): Pick<Step, 'act' | 'what' | 'said'> => {
  const args = (input ?? {}) as Record<string, unknown>
  const arg = (key: string): string => (typeof args[key] === 'string' ? args[key] : '').trim()
  const say = (act: Act, what: string) => ({ act, what: what.replace(/\s+/g, ' ').slice(0, 80).trim() })
  switch (name) {
    case 'Read':
      return say('read', base(arg('file_path')))
    case 'Grep':
    case 'Glob':
      return say('search', arg('pattern'))
    case 'Edit':
    case 'Write':
    case 'NotebookEdit':
      return say('edit', base(arg('file_path') || arg('notebook_path')))
    case 'Bash':
    case 'PowerShell':
      return { ...say('run', commandOf(arg('command'))), ...(arg('description') && { said: arg('description').slice(0, 120) }) }
    case 'WebFetch':
      return say('web', host(arg('url')))
    case 'WebSearch':
      return say('web', arg('query'))
    case 'Agent':
      return say('agent', arg('description'))
    case 'Skill':
      return say('tool', arg('skill'))
    default:
      return say('tool', (name.split('__').pop() ?? name).replace(/_/g, ' '))
  }
}

const print = (uses: readonly Use[]): number => {
  let hash = 7
  for (const ch of JSON.stringify(uses)) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return hash
}

const LOG = 24
const close = (log: readonly Step[], at: number): Step[] => log.map(s => (s.endedAt === undefined ? { ...s, endedAt: at } : s))

export const newcomer = (id: string, at: number): Agent => ({
  id, type: '', title: '', task: '', model: '', status: 'running', startedAt: at, heardAt: at,
  tokens: 0, written: 0, log: [], acts: {}, call: 0, same: 0, files: [], plan: [],
})

/** It went back to its model: its tools are over, and any permission it asked for is settled. */
export const thinking = (a: Agent, at: number): Agent => {
  const { endedAt: _, askedAt: __, why: ___, ...rest } = a
  return { ...rest, status: 'running', heardAt: at, log: close(a.log, at) }
}

/** The model answered with these calls. */
export const working = (a: Agent, uses: readonly Use[], at: number): Agent => {
  const work = uses.filter(isWork)
  if (!work.length) return { ...a, heardAt: at }
  const acts = { ...a.acts }
  const steps = work.map((use): Step => {
    const step = { ...stepOf(use), at }
    acts[step.act] = (acts[step.act] ?? 0) + 1
    return step
  })
  const call = print(work)
  return { ...a, heardAt: at, log: [...a.log, ...steps].slice(-LOG), acts, call, same: call === a.call ? a.same + 1 : 1 }
}

/** A file it changed, once the edit went through. */
export const touched = (a: Agent, path: unknown): Agent =>
  typeof path === 'string' && path ? { ...a, files: [...new Set([...a.files, path.replace(/\\/g, '/')])].slice(-60) } : a

export const ended = (a: Agent, reason: 'answer' | Why, answer: string, at: number): Agent => {
  const { askedAt: _, why: __, ...rest } = a
  return { ...rest, ...(reason === 'answer' ? { status: 'done' } : { status: 'failed', why: reason }), endedAt: at, heardAt: at, log: close(a.log, at), answer: answer.slice(0, 600) }
}

/** What it is doing now: the call under way, or thinking between calls. */
export const doing = (step: Step | undefined): Pick<Step, 'act' | 'what' | 'said'> =>
  !step || step.endedAt !== undefined ? { act: 'think', what: '' } : step

export const tell = (step: Pick<Step, 'act' | 'what' | 'said'>, w: Words): string => step.said ?? `${w.acts[step.act]} ${step.what}`.trim()

// ---------------------------------------------------------------------------
// Progress, from what an agent itself says of its to-do list.

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const TASK_STATES = ['pending', 'in_progress', 'completed'] as const
const stateOf = (v: unknown): Task['status'] => TASK_STATES.find(s => s === v) ?? 'pending'
const textOf = (v: unknown): string => (typeof v === 'string' ? v.trim().slice(0, 120) : '')
const listOf = (v: unknown): Task[] =>
  Array.isArray(v) ? v.filter(isRecord).slice(0, 40).map(item => ({ text: textOf(item.content), status: stateOf(item.status) })) : []

/** The list after one call to a to-do tool; `result` is what the call answered. */
export const planOf = (plan: Task[], tool: string, input: unknown, result: unknown): Task[] => {
  const args = isRecord(input) ? input : {}
  switch (tool) {
    case 'TodoWrite':
      return listOf(args.todos)
    case 'TaskCreate': {
      const task = isRecord(result) && isRecord(result.task) ? result.task : {}
      // A finished list gives way to the next one.
      const kept = plan.every(t => t.status === 'completed') ? [] : plan
      return [...kept, { ...(typeof task.id === 'string' && { id: task.id }), text: textOf(args.subject), status: 'pending' as const }].slice(-40)
    }
    case 'TaskUpdate':
      return args.status === 'deleted'
        ? plan.filter(t => t.id !== args.taskId)
        : plan.map(t => (t.id !== undefined && t.id === args.taskId ? { ...t, text: textOf(args.subject) || t.text, status: args.status === undefined ? t.status : stateOf(args.status) } : t))
    case 'mcp__ccd_turn__update_plan': {
      if (Array.isArray(args.items)) return listOf(args.items)
      const done = new Set(Array.isArray(args.done) ? args.done : [])
      if (args.advance === true) done.add(plan.findIndex(t => t.status === 'in_progress') + 1)
      const next = plan.map((t, i): Task => (done.has(i + 1) ? { ...t, status: 'completed' } : t))
      const start = typeof args.start === 'number' ? args.start - 1 : args.advance === true ? next.findIndex(t => t.status === 'pending') : -1
      return next.map((t, i): Task => (i === start ? { ...t, status: 'in_progress' } : t))
    }
    default:
      return plan
  }
}

export const doneOf = (plan: readonly Task[]): number => plan.filter(t => t.status === 'completed').length

/** savvy-flow's plan and each worker's steps, as far as they have the shape this mod knows. */
export type Flow = { total: number; isFinished: boolean; tasks: { title: string; tier: string }[] }
export type Run = { agentId: string; done: number; total: number }

export const flowOf = (v: unknown): Flow | null => {
  if (!isRecord(v) || !Array.isArray(v.tasks)) return null
  const tasks = v.tasks.filter(isRecord).map(t => ({ title: textOf(t.title), tier: textOf(t.tier) })).filter(t => t.title)
  return { total: typeof v.total === 'number' ? v.total : tasks.length, isFinished: v.isFinished === true, tasks }
}
export const runsOf = (v: unknown): Run[] =>
  (Array.isArray(v) ? v : []).filter(isRecord).flatMap(r =>
    typeof r.agentId === 'string' && typeof r.stepTotal === 'number' && r.stepTotal > 0 ? [{ agentId: r.agentId, done: typeof r.stepDone === 'number' ? r.stepDone : 0, total: r.stepTotal }] : [],
  )

/** A report made with this mod's own tool; a total left out stays as it was. */
export const reported = (a: Agent, input: unknown): Agent => {
  const { done, total, note } = isRecord(input) ? input : {}
  const most = typeof total === 'number' && total > 0 ? total : (a.steps?.total ?? 0)
  return typeof done === 'number' && done >= 0 && most ? { ...a, steps: { done: Math.min(done, most), total: most, note: textOf(note) } } : a
}

/** How far along an agent says it is; nothing when it says nothing, never a guess. */
export const progressOf = (a: Agent, runs: readonly Run[]): { done: number; total: number } | undefined => {
  const run = runs.find(r => r.agentId === a.id)
  if (run) return { done: Math.min(run.done, run.total), total: run.total }
  if (a.steps) return a.steps
  return a.plan.length ? { done: doneOf(a.plan), total: a.plan.length } : undefined
}

/** How long agents of a type usually take: the median, once there are three to go by. */
export const usual = (pace: Record<string, number[]>, type: string): number | undefined => {
  const seen = [...(Object.hasOwn(pace, type) ? (pace[type] ?? []) : [])].sort((a, b) => a - b)
  return seen.length < 3 ? undefined : seen[Math.floor(seen.length / 2)]
}
export const paced = (pace: Record<string, number[]>, type: string, took: number): Record<string, number[]> => {
  const { [type]: past = [], ...rest } = pace
  return Object.fromEntries([...Object.entries(rest).slice(-39), [type, [...past, took].slice(-9)]])
}

// ---------------------------------------------------------------------------
// What deserves the person's attention.

export type Alert = { id: string; kind: AlertKind; about: string }
export const QUIET_MS = 240_000
export const LOOP = 4

/** Its call is the one before the person: asked about around when the session began to wait. A mode may settle others by itself. */
// shortcut: a call the mode settled within 15 s of someone else's prompt is marked too, until its agent's next step; needs an event for the answer.
export const isAsking = (askedAt: number | undefined, waitingAt: number | undefined): boolean =>
  askedAt !== undefined && waitingAt !== undefined && askedAt > waitingAt - 15_000

/** The most pressing thing about each running agent, if any; `time` words a duration. */
export const alertsOf = (agents: readonly Agent[], waitingAt: number | undefined, now: number, time: (ms: number) => string): Alert[] => {
  const running = agents.filter(a => a.status === 'running')
  const editors = new Map<string, number>()
  for (const a of running) for (const file of a.files) editors.set(file, (editors.get(file) ?? 0) + 1)
  const rank: AlertKind[] = ['asks', 'clash', 'loop', 'quiet']
  return running
    .flatMap((a): Alert[] => {
      if (isAsking(a.askedAt, waitingAt)) return [{ id: a.id, kind: 'asks', about: '' }]
      const shared = a.files.find(file => (editors.get(file) ?? 0) > 1)
      if (shared) return [{ id: a.id, kind: 'clash', about: base(shared) }]
      if (a.same >= LOOP) return [{ id: a.id, kind: 'loop', about: String(a.same) }]
      // One that waits for an agent of its own is not stuck.
      if (now - a.heardAt > QUIET_MS && !running.some(b => b.parent === a.id)) return [{ id: a.id, kind: 'quiet', about: time(now - a.heardAt) }]
      return []
    })
    .sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind))
}

/** How long the line above the prompt keeps the end of a job. */
export const NEWS_MS = 60_000
export const lastEnd = (agents: readonly Agent[]): number => Math.max(0, ...agents.map(a => a.endedAt ?? 0))
/** Whether that line has something to say that the person has not hidden. */
export const isNews = (agents: readonly Agent[], alerts: readonly Alert[], hushedAt: number, now: number): boolean => {
  const running = agents.filter(a => a.status === 'running')
  if (running.length) return running.some(a => a.startedAt > hushedAt) || alerts.some(a => a.kind === 'asks')
  return lastEnd(agents) > hushedAt && now - lastEnd(agents) < NEWS_MS
}

// ---------------------------------------------------------------------------
// The cast, the timeline and the recap.

const norm = (title: string): string => title.trim().toLowerCase()

/** Who is on stage: running agents first when there are too many, then the planned tasks nobody took yet. */
export const castOf = (agents: readonly Agent[], flow: Flow | null, runs: readonly Run[], alerts: readonly Alert[], w: Words, picks: Taste['costumes'] = {}): Actor[] => {
  const rank = (a: Agent): number => (a.status === 'running' ? Infinity : (a.endedAt ?? 0))
  const kept = new Set([...agents].sort((a, b) => (rank(b) > rank(a) ? 1 : -1)).slice(0, MAX_ISLANDS))
  const actors = agents
    .filter(a => kept.has(a))
    .map((a): Actor => {
      const alert = alerts.find(one => one.id === a.id)
      const now = doing(a.log[a.log.length - 1])
      const progress = progressOf(a, runs)
      return {
        id: a.id,
        costume: costumeOf(a.type, a.title, picks),
        title: a.title || w.agent,
        status: a.status,
        bornAt: a.startedAt,
        ...(a.endedAt !== undefined && { endedAt: a.endedAt }),
        ...(a.parent !== undefined && { parent: a.parent }),
        ...(a.status === 'running' && { chip: alert ? { icon: 'alert', text: w.alerts[alert.kind] } : { icon: now.act, text: tell(now, w) } }),
        ...(progress && { progress: progress.done / progress.total }),
      }
    })
  const taken = new Set(agents.map(a => norm(a.title)))
  const waiting = flow && !flow.isFinished ? flow.tasks.filter(task => !taken.has(norm(task.title))) : []
  return [
    ...actors,
    ...waiting.slice(0, MAX_ISLANDS - actors.length).map(
      (task): Actor => ({ id: `plan:${task.title}`, costume: costumeOf(`savvy-${task.tier}`, task.title, picks), title: task.title, status: 'planned', bornAt: 0 }),
    ),
  ]
}

const HELD = 40
/** The oldest who finished make room; one at work never does. */
export const held = (agents: readonly Agent[]): Agent[] => {
  let extra = agents.length - HELD
  return agents.filter(a => a.status === 'running' || extra-- <= 0)
}

/** Agents of an earlier job leave the stage when a new one starts two minutes or more after it. */
export const NEW_JOB_MS = 120_000
export const stillOnStage = (agents: readonly Agent[], now: number): Agent[] =>
  agents.every(a => a.status !== 'running' && now - (a.endedAt ?? 0) > NEW_JOB_MS) ? [] : [...agents]

/** Who the camera goes to when it follows the action: whoever needs the person, else each running agent in turn. */
export const TURN_MS = 9000
export const starOf = (agents: readonly Agent[], alerts: readonly Alert[], now: number): string | undefined => {
  const asking = alerts.find(a => a.kind === 'asks')
  if (asking) return asking.id
  const running = agents.filter(a => a.status === 'running').slice(-MAX_ISLANDS)
  return running.length < 2 ? undefined : running[Math.floor(now / TURN_MS) % running.length]?.id
}

export type Phase = 'look' | 'edit' | 'run' | 'other'
export const phaseOf = (act: Act): Phase => (act === 'edit' || act === 'run' ? act : act === 'read' || act === 'search' || act === 'web' ? 'look' : 'other')

export const countsOf = (acts: Agent['acts']): [Phase, number][] =>
  (['look', 'edit', 'run', 'other'] as const).map((phase): [Phase, number] => [
    phase,
    (Object.entries(acts) as [Act, number][]).reduce((sum, [act, n]) => sum + (phaseOf(act) === phase ? n : 0), 0),
  ]).filter(([, n]) => n > 0)

export type Bar = { phase: Phase | 'start'; from: number; to: number }
/** An agent's run in stretches: from one call until the next kind of call, thinking included. */
export const barsOf = (a: Agent, now: number): Bar[] => {
  const end = a.endedAt ?? now
  const bars: Bar[] = []
  let last: Bar = { phase: 'start', from: a.startedAt, to: end }
  for (const step of a.log) {
    const phase = phaseOf(step.act)
    if (phase === last.phase) continue
    last.to = step.at
    if (last.to > last.from) bars.push(last)
    last = { phase, from: step.at, to: end }
  }
  return last.to > last.from || !bars.length ? [...bars, last] : bars
}

export type Recap = { count: number; work: number; wall: number; written: number; usd: number; files: string[] }
/** The job in numbers: `wall` counts only the time in which someone was working. */
export const recapOf = (agents: readonly Agent[], now: number): Recap => {
  const runs = agents.map(a => [a.startedAt, a.endedAt ?? now] as const).sort((a, b) => a[0] - b[0])
  let wall = 0
  let until = 0
  for (const [from, to] of runs) {
    wall += Math.max(0, to - Math.max(from, until))
    until = Math.max(until, to)
  }
  return {
    count: agents.length,
    work: runs.reduce((sum, [from, to]) => sum + to - from, 0),
    wall,
    written: agents.reduce((sum, a) => sum + a.written, 0),
    usd: agents.reduce((sum, a) => sum + (a.usd ?? 0), 0),
    files: [...new Set(agents.flatMap(a => a.files))],
  }
}

/** The job in lines, for the recap card and for the clipboard. */
export const recapLines = (list: readonly Agent[], at: number, w: Words): { head: string; facts: string[]; files: string[] } => {
  const r = recapOf(list, at)
  return {
    head: w.recap(r.count, span(r.work, w), span(r.wall, w)),
    facts: [
      ...(r.wall && r.work / r.wall >= 1.2 ? [w.faster(times(r.work / r.wall, w))] : []),
      ...(r.written ? [w.written(kilo(r.written, w))] : []),
      ...(r.usd >= 0.005 ? [money(r.usd, w)] : []),
      ...(r.files.length ? [w.changed(r.files.length)] : []),
    ],
    files: r.files.map(file => file.split('/').pop() ?? file),
  }
}

/** How full its context is, in percent; nothing before its first answer. */
export const roomOf = (a: Agent): number | undefined => (a.tokens && a.window ? Math.min(100, Math.round((a.tokens / a.window) * 100)) : undefined)

// ---------------------------------------------------------------------------
// The history, on disk.

export const jobOf = (project: string, agents: readonly Agent[]): Job => ({
  project,
  startedAt: Math.min(...agents.map(a => a.startedAt)),
  agents: agents.map(({ task: _, answer: __, plan: ___, steps: ____, ...a }) => ({
    ...a,
    task: '',
    plan: [],
    log: a.log.map(({ act, at, endedAt }) => ({ act, what: '', at, ...(endedAt !== undefined && { endedAt }) })),
    files: a.files.map(base),
  })),
})

const isNumbers = (r: Record<string, unknown>, keys: readonly string[]): boolean => keys.every(key => typeof r[key] === 'number')
/** What the disk holds, less what this version cannot read. */
export const jobsOf = (v: unknown): Job[] =>
  (Array.isArray(v) ? v : []).filter(isRecord).flatMap((job): Job[] => {
    const agents = (Array.isArray(job.agents) ? job.agents : []).filter(isRecord).filter(
      a =>
        typeof a.id === 'string' && typeof a.title === 'string' && typeof a.type === 'string' && (a.status === 'done' || a.status === 'failed') &&
        isNumbers(a, ['startedAt', 'endedAt', 'written']) && Array.isArray(a.files) && a.files.every(file => typeof file === 'string') &&
        Array.isArray(a.log) && a.log.every(step => isRecord(step) && typeof step.act === 'string' && typeof step.at === 'number'),
    )
    return typeof job.project === 'string' && typeof job.startedAt === 'number' && agents.length
      ? [{ project: job.project, startedAt: job.startedAt, agents: agents.map((a): Agent => ({ ...newcomer(a.id as string, a.startedAt as number), ...a })) }]
      : []
  })

/** What the person chose, as the disk has it: a world or a costume of another version is left out. */
export const tasteOf = (v: unknown): Taste => {
  const kept = isRecord(v) ? v : {}
  const costumes = Object.entries(isRecord(kept.costumes) ? kept.costumes : {}).filter((entry): entry is [string, Costume] => WARDROBE.includes(entry[1] as Costume))
  return { world: kept.world === 'space' ? 'space' : 'studio', motion: kept.motion === 'always' ? 'always' : 'auto', costumes: Object.fromEntries(costumes) }
}

const JOBS = 12
/** The history with this job on top, in the place of what was kept of it when it seemed over. */
export const filed = (jobs: readonly Job[], job: Job): Job[] => {
  const ids = new Set(job.agents.map(a => a.id))
  const rest = jobs.filter(old => !old.agents.every(a => ids.has(a.id)))
  return [job, ...rest.filter(old => old.project === job.project).slice(0, JOBS - 1), ...rest.filter(old => old.project !== job.project).slice(0, JOBS * 4)]
}

export const modelName = (id: string): string => {
  const [, family = '', version = ''] = /(fable|opus|sonnet|haiku)-(\d+(?:-\d\b)?)/.exec(id) ?? []
  return family ? `${family[0]?.toUpperCase()}${family.slice(1)} ${version.replace('-', '.')}` : id
}

export const RESTING: Hub = { isBusy: false, plan: [] }

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Agent, Costume, Hub, Job, Step, Task, Taste, Touch, View, World } from '../types'
import { ACCENT, WARDROBE, costumeOf, kindOf } from './cast'
import type { Status } from './cast'
import {
  NEWS_MS, RESTING, alertsOf, barsOf, castOf, countsOf, doing, doneOf, ended, filed, flowOf, held, isAsking, isNews, jobOf, jobsOf, lastEnd,
  modelName, newcomer, paced, planOf, progressOf, recapLines, recapOf, reported, roomOf, runsOf, starOf, stillOnStage, tasteOf, tell, thinking, touched, usual, working,
} from './crew'
import type { Bar, Flow, Run } from './crew'
import { DEMO_MS, demo } from './demo'
import { HUB, MAX_ISLANDS, clear, closeUp, hits, kinOf, layout, portrait, posesAt, scene, treeOf } from './scene'
import type { Actor, Camera, Hit, Light, Motion, Sign, Spot } from './scene'
import { ORBIT_MS, YAW, yawAt } from './voxel'
import { REPORT, WORDS, kilo, langOf, money, span, when } from './words'
import type { Lang, Words } from './words'

const PANE = 'studio'
const TITLE = 'Agent Studio'

// ---------------------------------------------------------------------------
// Listening. Work is read off each model answer, so no tool call is held. The one
// thing said to an agent is REPORT, unless the person turned that off.

const agents = atom({ plugin: 'agent-studio', key: 'agents' } as const, [], { shape: 'agents-1' })
const hub = atom({ plugin: 'agent-studio', key: 'hub' } as const, RESTING, { shape: 'hub-1' })
const view = atom({ plugin: 'agent-studio', key: 'view' } as const, { wasOpened: false }, { shape: 'view-1' })
const touch = atom({ plugin: 'agent-studio', key: 'touch' } as const, {}, { shape: 'touch-1' })
const pace = atom({ plugin: 'agent-studio', key: 'pace' } as const, {}, { shape: 'pace-1' })
const jobs = atom({ plugin: 'agent-studio', key: 'jobs' } as const, [], { shape: 'jobs-1' })
const taste = atom({ plugin: 'agent-studio', key: 'taste' } as const, tasteOf(undefined), { shape: 'taste-1' })
const now = atom({ plugin: 'agent-studio', key: 'now' } as const, 0)

/** savvy-flow's plan and each worker's steps; nothing when that plugin is not installed. */
async function savvy($: EngineInterface): Promise<{ flow: Flow | null; runs: Run[] }> {
  try {
    const flow = await $.state.get({ plugin: 'savvy-progress', key: 'flow' })
    const runs = await $.state.get({ plugin: 'savvy-progress', key: 'agents' })
    return { flow: flowOf(flow.value), runs: runsOf(runs.value) }
  } catch {
    return { flow: null, runs: [] }
  }
}

/** The option, else Claude Code's language setting, else the system's. */
async function speak($: EngineInterface, option: unknown): Promise<Lang> {
  const picked = langOf(option)
  if (picked) return picked
  const set = await $.settings.read({ key: 'language' })
  if (typeof set === 'string' && set.trim()) return langOf(set) ?? 'en'
  const locale = (await $.env.get('LC_ALL')) || (await $.env.get('LC_MESSAGES')) || (await $.env.get('LANG'))
  return langOf(locale || Intl.DateTimeFormat().resolvedOptions().locale) ?? 'en'
}

/** Rewrites one agent; one first heard of by its work (a workflow's, or started before the mod) joins here. */
const change = ($: EngineInterface, id: string, at: number, fn: (a: Agent) => Agent) =>
  update($, agents, list => {
    const known = list.find(a => a.id === id)
    return known ? list.map(a => (a === known ? fn(a) : a)) : held([...list, fn(newcomer(id, at))])
  })

/** Rewrites the history on disk, which every project shares, and shows this one's part of it. */
// shortcut: two sessions that end a job in the same instant keep one of the two; `ifVersion` if that is ever missed.
async function file($: EngineInterface, fn: (all: Job[], project: string) => Job[]): Promise<void> {
  // A worktree's folder goes away; its repository stays.
  const project = (await $.session.repo())?.root ?? (await $.session.root())
  const all = jobsOf(await $.store.get('jobs'))
  const next = fn(all, project)
  if (next !== all) await $.store.set('jobs', next)
  await update($, jobs, () => next.filter(job => job.project === project))
}

/** Keeps a choice; read from the disk first, where another session may have left one of its own. */
async function choose($: EngineInterface, change: (t: Taste) => Taste): Promise<void> {
  const next = change(tasteOf(await $.store.get('taste')))
  await update($, taste, () => next)
  await $.store.set('taste', next)
}

let ticker: { cancel: () => void } | undefined
let wasPlaced = false
/** The stage moves for someone: it is drawn again every second until then. */
let lookedUntil = 0
let leaving: { cancel: () => void } | undefined
/**
 * What agents do is drawn as it happens; this is for the clocks. Once a second while the stage is
 * looked at, every 5 while it is only in sight, every 15 for the line above the prompt, which has none.
 */
function tick($: EngineInterface): void {
  ticker ??= $.clock.every(1000, () => {
    void (async () => {
      const at = await $.clock.now()
      const { demoAt } = await read($, view)
      const isDemoOver = demoAt !== undefined && at - demoAt > DEMO_MS
      if (isDemoOver) await update($, view, v => ({ wasOpened: v.wasOpened }))
      const list = await read($, agents)
      const isBusy = (await read($, hub)).isBusy || list.some(a => a.status === 'running') || at - lastEnd(list) < NEWS_MS
      const isLast = !isBusy && (demoAt === undefined || isDemoOver)
      const isPlaced = (await $.ui.panes()).some(pane => pane.isPlaced)
      // Once more after the studio closed, for the line to take over.
      const pause = demoAt !== undefined || at < lookedUntil ? 0 : isPlaced ? 5000 : 15_000
      if (isLast || at - (await read($, now)) >= pause || (wasPlaced && !isPlaced)) await update($, now, () => at)
      wasPlaced = isPlaced
      if (isLast) {
        ticker?.cancel()
        ticker = undefined
      }
    })()
  })
}

const follow: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({ name: 'studio', description: WORDS[await speak($, options.language)].command, argumentHint: '[demo]' })
    if (options.reports !== 'off') {
      await $.tool.register({
        name: 'progress',
        title: 'Agent Studio progress',
        description: 'For subagents: tell the person how far along your task is. It only moves a bar on their panel. Send it beside another tool call, never alone.',
        inputSchema: {
          type: 'object',
          properties: {
            done: { type: 'integer', minimum: 0, description: 'Steps finished so far' },
            total: { type: 'integer', minimum: 1, description: 'Steps planned' },
            note: { type: 'string', description: 'The step under way, a few words' },
          },
          required: ['done'],
        },
        isDeferred: false,
        isConcurrencySafe: true,
      })
    }
    // Left running by a session that ended; one that is in fact alive wakes at its next step.
    const alive = new Set((await $.agent.list()).filter(a => a.taskStatus === 'running').map(a => a.id))
    const at = await $.clock.now()
    await update($, agents, list => list.map((a): Agent => (a.status === 'running' && !alive.has(a.id) ? { ...a, status: 'failed', why: 'lost', endedAt: a.heardAt } : a)))
    await update($, hub, h => ({ ...RESTING, plan: h.plan }))
    const past = await $.store.get('pace')
    if (typeof past === 'object' && past !== null) {
      const sane = Object.entries(past).filter((entry): entry is [string, number[]] => Array.isArray(entry[1]) && entry[1].every(n => typeof n === 'number'))
      await update($, pace, () => Object.fromEntries(sane))
    }
    const chosen = tasteOf(await $.store.get('taste'))
    await update($, taste, () => chosen)
    await file($, all => all).catch(() => undefined)
    if (alive.size) {
      await update($, now, () => at)
      tick($)
    }
    return started
  })

  on('agent.spawn', async ($, e, next) => {
    // savvy-flow's workers report with a tool of their own; a fork or a resumed agent keeps its prompt.
    const isAsked = options.reports !== 'off' && !e.fork && !e.resume && !e.subagentType.startsWith('savvy-flow:')
    const started = await next(isAsked ? { ...e, prompt: `${e.prompt}\n\n${REPORT}` } : e)
    const id = started.agentId
    if (id === undefined) return started
    const at = await $.clock.now()
    await update($, agents, list => stillOnStage(list, at))
    await change($, id, at, ({ steps: _, ...a }) => ({
      ...thinking(a, at),
      // One called back starts a new run: its old steps would sit before its start.
      log: [],
      type: e.subagentType,
      title: e.description || a.title,
      task: e.prompt.slice(0, 600),
      model: started.model ?? a.model,
      startedAt: at,
      ...(e.parentAgentId !== undefined && { parent: e.parentAgentId }),
    }))
    await update($, now, () => at)
    tick($)
    if (options.notify === 'on') await $.ui.cancelNotify('over')
    const seen = await read($, view)
    if (seen.jobAt !== undefined) await update($, view, ({ jobAt: _, focus: __, tab: ___, ...v }) => v)
    if (!seen.wasOpened) {
      await update($, view, v => ({ ...v, wasOpened: true }))
      if (options.autoOpen !== 'off') void $.ui.open({ id: PANE, title: TITLE })
    }
    return started
  })

  on('turn.step', async function* ($, e, next) {
    const id = e.agentId
    const asked = await $.clock.now()
    if (id) await change($, id, asked, a => thinking(a, asked))
    else
      await update($, hub, ({ askedAt: _, ...h }) => ({ ...h, isBusy: true, ...(h.step && { step: { ...h.step, endedAt: h.step.endedAt ?? asked } }) }))
    tick($)

    const result = yield* next(e)

    const at = await $.clock.now()
    if (!id) {
      const { log } = working(newcomer('', at), result.toolUses, at)
      const step = log[log.length - 1]
      if (step) await update($, hub, h => ({ ...h, step }))
      return result
    }
    const usage = result.usage
    const info = (await $.agent.list()).find(a => a.id === id)
    await change($, id, at, a => ({
      ...working(a, result.toolUses, at),
      ...(usage && {
        tokens: usage.input_tokens + usage.output_tokens + (usage.cache_read_input_tokens || 0) + (usage.cache_creation_input_tokens || 0),
        written: a.written + usage.output_tokens,
        model: usage.model || a.model,
      }),
      ...(info?.contextWindowSize && { window: info.contextWindowSize }),
      ...(info?.cost && { usd: info.cost.usd }),
    }))
    return result
  })

  // Answered here, ahead of the permission check: a report asks nobody anything.
  on('tool.call', { tool: /^mcp__agent-studio__progress$/ }, async ($, e) => {
    try {
      if (e.agentId) await change($, e.agentId, await $.clock.now(), a => reported(a, e))
    } catch {
      // A bar that did not move is no error of the agent's.
    }
    return { result: 'ok' }
  })

  // To-do lists, and the edits that went through. No other tool is hooked: a hook on
  // a tool can cost it its live output or its move to the background.
  on('tool.call', { tool: /^(TodoWrite|TaskCreate|TaskUpdate|mcp__ccd_turn__update_plan|Edit|Write|NotebookEdit)$/ }, async ($, e, next) => {
    const result = await next(e)
    if (result.deny !== undefined || result.isError) return result
    const id = e.agentId
    const at = await $.clock.now()
    const { file_path, notebook_path } = e as { file_path?: unknown; notebook_path?: unknown }
    if (id) await change($, id, at, a => touched({ ...a, plan: planOf(a.plan, e.tool, e, result.result) }, file_path ?? notebook_path))
    else await update($, hub, h => ({ ...h, plan: planOf(h.plan, e.tool, e, result.result) }))
    return result
  })

  // Whose call has to be asked about is told here; that a prompt is up, by the session's state.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision !== 'ask' || !e.tool_use_id) return verdict
    const askedAt = await $.clock.now()
    if (e.agentId) await change($, e.agentId, askedAt, a => ({ ...a, askedAt }))
    else await update($, hub, h => ({ ...h, askedAt }))
    return verdict
  })
  on('session.state', async ($, e, next) => {
    const wasWaiting = (await read($, hub)).waitingAt !== undefined
    if (e.status === 'waiting' && !wasWaiting) {
      const waitingAt = await $.clock.now()
      await update($, hub, h => ({ ...h, waitingAt }))
    }
    if (e.status !== 'waiting' && wasWaiting) {
      await update($, hub, ({ waitingAt: _, askedAt: __, ...h }) => h)
      await update($, agents, list => list.map(({ askedAt: _, ...a }): Agent => a))
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const at = await $.clock.now()
    const id = e.agentId
    if (!id) {
      await update($, hub, ({ askedAt: _, step: __, ...h }) => ({ ...h, isBusy: false }))
      return next(e)
    }
    const usd = (await $.agent.list()).find(a => a.id === id)?.cost?.usd
    await change($, id, at, a => ({ ...ended(a, e.reason, e.answer, at), ...(usd !== undefined && { usd }) }))
    const list = await read($, agents)
    const one = list.find(a => a.id === id)
    if (one?.status === 'done' && one.type) {
      await update($, pace, p => paced(p, one.type, at - one.startedAt))
      await $.store.set('pace', await read($, pace))
    }
    // A history that could not be written costs the agent's answer nothing.
    if (list.every(a => a.status !== 'running')) await file($, (all, project) => filed(all, jobOf(project, list))).catch(() => undefined)
    if (options.notify === 'on' && list.every(a => a.status !== 'running')) {
      const w = WORDS[await speak($, options.language)]
      // Held a moment: a workflow's next agent may be about to start.
      await $.ui.notify(recapLines(list, at, w).head, { title: `${TITLE}: ${w.over}`, key: 'over', delayMs: 8000 })
    }
    return next(e)
  })
}

// ---------------------------------------------------------------------------
// Drawing.


const AMBER = '#F7B32B'
const GREEN = '#5FBF8F'
const RED = '#D9534A'
const PHASE: Record<Bar['phase'], string> = { start: 'promptBorder', look: '#4C9BEA', edit: GREEN, run: '#E3B02C', other: '#9A8CF2' }
const GLYPH: Record<Status, string> = { running: '●', done: '✓', failed: '✗', planned: '○' }
const TICK: Record<Task['status'], string> = { completed: '✓', in_progress: '●', pending: '○' }
// A Box takes whole percents only.
const percent = (part: number): string => `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%`
/** Neighbours' widths as whole percents that still add up: each edge is rounded, not each width. */
const slices = (parts: readonly number[]): string[] => {
  let edge = 0
  return parts.map(part => {
    const from = Math.round(edge * 100)
    edge = Math.min(1, edge + part)
    return `${Math.round(edge * 100) - from}%`
  })
}

// ---------------------------------------------------------------------------
// Pictures.

type Stage = { who: string; what: string; at: number; world: World; from: Camera; to: Camera; movedAt: number; spots: Map<string, Spot>; source: string; alt: string; light?: Light; chosen: string | undefined; openedAt: number; pickedAt: number; seenAt: number }
/**
 * The last picture of each size. The app keeps an unchanged one playing, so a new
 * one is drawn at once when someone comes, goes, needs the person or is looked at,
 * and every few seconds at most for what they are doing. Its words wait with it:
 * under other words the app takes it for another picture, and starts it over.
 */
const stages = new Map<number, Stage>()
const DOING_MS = 4000
// A stage in sight is drawn every 5 seconds; one that went undrawn this long was not.
const AWAY_MS = 8000

type Look = { world: World; isAlways: boolean; w: number; tall: number; actors: Actor[]; maestro: { chip?: Actor['chip']; ratio: number }; isLive: boolean; target: string | undefined; chosen: string | undefined; isCalm: boolean; at: number; alt: string; sign?: Sign & { id: string } }
/**
 * The picture, and where its camera is. Motion is dear, so it is for whoever looks: the camera goes
 * round once when the studio opens, changes worlds or starts a job, or without a rest for whoever
 * chose that, and everyone moves at the screen's own pace for as long after an island is picked or
 * pointed at. The rest of the time they move in 20 poses a second.
 */
const stage = ({ world, isAlways, w, tall, actors, maestro, isLive, target, chosen, isCalm, at, alt, sign }: Look): { source: string; alt: string; yaw: number } => {
  const last = stages.get(w)
  // Another job: islands, and none that was there before.
  const isNewJob = last && actors.length > 0 && !actors.some(a => last.spots.has(a.id))
  const isShown = last && at - last.seenAt < AWAY_MS && last.world === world
  // A round under way is never cut short.
  const isRoundDue = last && at - last.openedAt >= ORBIT_MS && (isAlways || isNewJob)
  const openedAt = isShown && !isRoundDue ? last.openedAt : at
  const light = last?.light?.id === sign?.id ? last?.light : { ...(sign && { id: sign.id }), at, from: posesAt(actors, last?.light, at) }
  const pickedAt = last?.chosen === chosen ? last?.pickedAt ?? at : at
  const isNear = at - Math.max(pickedAt, sign && light ? light.at : 0) < ORBIT_MS
  const motion: Motion = !isLive || isCalm ? 'still' : at - openedAt < ORBIT_MS ? 'tour' : isNear ? 'near' : 'far'
  if (motion === 'tour' || motion === 'near') lookedUntil = at + 2000
  // Drawn again every second, so half a second ahead is the middle of what this covers.
  const yaw = motion === 'tour' ? yawAt(at - openedAt + 500) : YAW.rest

  const isAlert = (chip: Actor['chip']): boolean => chip?.icon === 'alert'
  const who = JSON.stringify([world, tall, isLive, isCalm, motion, openedAt, target, sign, isAlert(maestro.chip), actors.map(a => [a.id, a.costume, a.title, a.status, isAlert(a.chip)])])
  const what = JSON.stringify([maestro, alt, actors.map(a => [a.chip, a.progress])])
  if (last?.who === who && (last.what === what || at - last.at < DOING_MS)) {
    last.seenAt = at
    return { source: last.source, alt: last.alt, yaw }
  }

  const { spots, overview } = layout(actors.length, w, tall)
  const placed = new Map([HUB, ...actors.map(a => a.id)].map((id, i) => [id, spots[i] as Spot]))
  const spot = target === undefined ? undefined : placed.get(target)
  const to = spot ? closeUp(spot, w, tall) : overview
  const isSame = last !== undefined && JSON.stringify(last.to) === JSON.stringify(to)
  const camera = isSame ? { from: last.from, to, movedAt: last.movedAt } : { from: last?.to ?? to, to, movedAt: at }
  const source = scene({ world, w, h: tall, at, actors, maestro, isLive, motion, openedAt, isCalm, camera, ...(last && !isSame && { was: last.spots }), ...(light && { light }), ...(sign && { sign }) })
  if (stages.size > 3) stages.clear()
  stages.set(w, { who, what, at, world, ...camera, spots: placed, source, alt, ...(light && { light }), chosen, openedAt, pickedAt, seenAt: at })
  return { source, alt, yaw }
}

const portraits = new Map<string, string>()
const face = (world: World, costume: Costume, status: Status): string => {
  const key = `${world} ${costume} ${status}`
  const source = portraits.get(key) ?? portrait(costume, status, 44, world)
  portraits.set(key, source)
  return source
}

const GLIMPSE = { w: 176, h: 120 }
const glimpses = new Map<World, string>()
/** A world in small, to choose it by. */
const glimpse = (world: World): string => {
  const actors = (['astronaut', 'explorer'] as const).map((costume): Actor => ({ id: costume, costume, title: '', status: 'running', bornAt: 0 }))
  const { overview } = layout(actors.length, GLIMPSE.w, GLIMPSE.h)
  const source = glimpses.get(world) ?? scene({ world, ...GLIMPSE, at: 0, actors, maestro: { ratio: 0.6 }, isLive: false, motion: 'still', openedAt: 0, isCalm: true, camera: { from: overview, to: overview, movedAt: 0 } })
  glimpses.set(world, source)
  return source
}

// ---------------------------------------------------------------------------

const recapText = (list: readonly Agent[], at: number, w: Words): string => {
  const { head, facts, files } = recapLines(list, at, w)
  return [
    head,
    facts.join(' · '),
    '',
    ...list.map(a => `${GLYPH[a.status]} ${a.title || w.agent} · ${span((a.endedAt ?? at) - a.startedAt, w)}${a.status === 'failed' ? ` · ${a.why ? w.stopped[a.why] : w.states.failed}` : ''}`),
    ...(files.length ? ['', `${w.files}: ${files.join(', ')}`] : []),
  ].join('\n')
}

const startDemo = async ($: EngineInterface): Promise<void> => {
  const at = await $.clock.now()
  await update($, view, v => ({ wasOpened: v.wasOpened, demoAt: at }))
  await update($, now, () => at)
  tick($)
}

export const register: Register = (on, options) => {
  follow(on, options)

  on('command.run', { command: 'studio' }, async ($, e) => {
    const w = WORDS[await speak($, options.language)]
    const isDemo = e.args.trim().toLowerCase() === 'demo'
    if (isDemo) await startDemo($)
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })
    return { text: !isPlaced ? w.noPane : isDemo ? w.demoOn : w.opened }
  })

  // What an island's sensor (touch.tsx) reports. The first word of any of them retires the plain buttons.
  on('ui.message', async ($, e, next) => {
    if (!e.element.startsWith('touch-')) return next(e)
    const id = e.element.slice('touch-'.length)
    const { isAlive, over } = await read($, touch)
    const set = (change: (t: Touch) => Touch) => update($, touch, change)
    const off = () => set(({ over: was, ...t }) => (was === undefined || was === id ? t : { ...t, over: was }))
    if (e.data === 'enter') {
      leaving?.cancel()
      await set(t => ({ ...t, isAlive: true, over: id }))
    } else if (e.data === 'leave') {
      // The gap between two islands is crossed in less: the lights stay down.
      if (over === id) {
        leaving?.cancel()
        leaving = $.clock.after(120, () => void off())
      }
    } else if (e.data === 'press') {
      await off()
      await update($, view, ({ isFollowing: _, ...v }) => ({ ...v, focus: id }))
    } else if (!isAlive || over === id) {
      // One just drawn has nobody over it: what was said before the studio closed is old.
      await set(({ over: was, ...t }) => ({ ...t, isAlive: true, ...(was !== undefined && was !== id && { over: was }) }))
    }
    return next(e)
  })

  // Without sensors the islands are plain buttons again.
  on('ui.fault', async ($, e, next) => {
    if (e.element.startsWith('touch-')) await update($, touch, () => ({ isBroken: true as const }))
    return next(e)
  })

  // The studio in one line, for when it is not in sight.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (options.band === 'off' || e.props.hasSurvey) return next(e)
    const list = await read($, agents)
    const { hushedAt = 0 } = await read($, view)
    const { waitingAt } = await read($, hub)
    const { world, costumes } = await read($, taste)
    const at = Math.max(await read($, now), await $.clock.now())
    const w = WORDS[await speak($, options.language)]
    const alerts = alertsOf(list, waitingAt, at, ms => span(ms, w))
    if (!isNews(list, alerts, hushedAt, at) || (await $.ui.panes()).some(pane => pane.id === PANE && pane.isPlaced && pane.isShown)) return next(e)

    const tally = (['running', 'done', 'failed'] as const).flatMap(s => {
      const n = list.filter(a => a.status === s).length
      return n ? [w.tally[s](n)] : []
    }).join(' · ')
    const isOver = list.every(a => a.status !== 'running')
    const alert = alerts[0]
    // Whoever needs the person first, then who is at work.
    const shown = list.filter(a => isOver || a.status === 'running').sort((a, b) => Number(b.id === alert?.id) - Number(a.id === alert?.id)).slice(0, 4)
    const { Box, Button, Text } = $.ui.resolve(e)
    const faces = async () => {
      if (e.surface !== 'desktop' && e.surface !== 'vscode') return undefined
      const { Svg } = $.ui.resolve(e)
      return <Box flexShrink={0} gap="xs">{shown.map(a => <Svg source={face(world, costumeOf(a.type, a.title, costumes), a.status)} alt={a.title || w.agent} width={24} height={24} />)}</Box>
    }
    return (
      <Box alignItems="center" gap="sm">
        {await faces()}
        {alert && <Box flexShrink={1} minWidth={0}><Text color={AMBER} wrap="truncate">{list.find(a => a.id === alert.id)?.title || w.agent} {w.why[alert.kind](alert.about)}</Text></Box>}
        {(!alert || e.props.bodyColumns >= 90) && <Box flexShrink={1} minWidth={0}><Text wrap="truncate">{isOver ? `${tally} · ${recapLines(list, at, w).head}` : tally}</Text></Box>}
        <Button
          key="band-open"
          label={w.openStudio}
          onPress={async () => {
            const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })
            if (!isPlaced) $.ui.toast(w.noPane)
          }}
        />
        <Button key="band-hide" label={w.hide} plain dimColor onPress={async () => { const hushedAt = await $.clock.now(); await update($, view, v => ({ ...v, hushedAt })) }} />
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const lang = await speak($, options.language)
    const w = WORDS[lang]
    const time = (ms: number): string => span(ms, w)
    const at = Math.max(await read($, now), await $.clock.now())
    const seen: View = await read($, view)
    const isDemo = seen.demoAt !== undefined
    const past = isDemo ? [] : await read($, jobs)
    const old = past.find(one => one.startedAt === seen.jobAt)
    const job = old ? { agents: old.agents, hub: RESTING, flow: null, runs: [] } : seen.demoAt === undefined ? { agents: await read($, agents), hub: await read($, hub), ...(await savvy($)) } : demo(seen.demoAt, at, lang)
    const { agents: list, flow, runs } = job
    const boss: Hub = job.hub
    const usualOf = await read($, pace)
    const { world, motion, costumes } = await read($, taste)
    const roles = w.roles[world]
    const costumeFor = (a: Agent): Costume => costumeOf(a.type, a.title, costumes)

    const alerts = alertsOf(list, boss.waitingAt, at, time)
    const actors = castOf(list, flow, runs, alerts, w, costumes)
    const agentOf = new Map(list.map(a => [a.id, a]))
    // Counted over everyone, on stage or not.
    const planned = actors.filter(a => a.status === 'planned')
    const tally = (status: Status): number => (status === 'planned' ? planned : list.filter(a => a.status === status)).length
    const headline = (['running', 'done', 'failed', 'planned'] as const).flatMap(s => (tally(s) ? [w.tally[s](tally(s))] : [])).join(' · ')
    const total = Math.max(list.length + planned.length, flow && !flow.isFinished ? flow.total : 0)
    const offStage = list.length - (actors.length - planned.length)
    const more = offStage > 0 ? w.offStage(offStage, MAX_ISLANDS) : ''
    const isOver = list.length > 0 && !tally('running') && !planned.length
    const recap = recapLines(list, at, w)
    const caption = [
      ...(list.length ? [w.progress(tally('done'), total), time(recapOf(list, at).wall)] : []),
      ...(boss.plan.length ? [w.plan(doneOf(boss.plan), boss.plan.length)] : []),
    ].join(' · ')

    const row = (a: Actor): { about: string; time: string; room?: number } => {
      const agent = agentOf.get(a.id)
      const role = roles[a.costume]
      if (!agent) return { about: `${role} · ${w.states[a.status]}`, time: '' }
      const steps = a.status === 'running' ? progressOf(agent, runs) : undefined
      const acts = Object.values(agent.acts).reduce((sum, n) => sum + n, 0)
      const often = a.status === 'running' && !steps ? usual(usualOf, agent.type) : undefined
      return {
        about: [role, a.chip?.text ?? (agent.why ? w.stopped[agent.why] : w.states[a.status]), ...(often ? [w.usual(time(often))] : [])].join(' · '),
        time: [...(steps ? [`${steps.done}/${steps.total}`] : a.status === 'running' && acts ? [w.actions(acts)] : []), time((agent.endedAt ?? at) - agent.startedAt)].join(' · '),
        ...(a.status === 'running' && { room: roomOf(agent) }),
      }
    }

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      const meter = (part: number): string => '▰'.repeat(Math.round(part * 8)).padEnd(8, '▱')
      return (
        <Box flexDirection="column">
          <Text bold>{headline || w.empty}</Text>
          <Text dimColor>{isDemo ? w.demoHint : caption || w.emptyHint}</Text>
          {alerts.map(one => (
            <Text color={AMBER} wrap="truncate">! {agentOf.get(one.id)?.title || w.agent} {w.why[one.kind](one.about)}</Text>
          ))}
          {treeOf(actors).map(({ actor: a, depth }) => (
            <Text color={ACCENT[a.costume]} dimColor={a.status === 'planned'} wrap="truncate">
              {depth ? `${'  '.repeat(depth - 1)}└ ` : ''}{GLYPH[a.status]} {a.status === 'running' && a.progress !== undefined ? `${meter(a.progress)} ` : ''}{a.title} · {row(a).about} {row(a).time}
            </Text>
          ))}
          {more && <Text dimColor>{more}</Text>}
          {isOver && <Text>{[recap.head, ...recap.facts].join(' · ')}</Text>}
        </Box>
      )
    }

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    // The app and the editor draw a picture in a browser that knows CSS 3D; phones get the same news without it.
    const hasStage = e.surface !== 'mobile'
    const isCalm = (await $.settings.read({ key: 'prefersReducedMotion' })) === true
    const focus = seen.focus === HUB || (seen.focus !== undefined && agentOf.has(seen.focus)) ? seen.focus : undefined
    // One alone for a moment shows its details unasked: there is room, and nobody else to pick.
    const lone = list.length === 1 && !planned.length && list[0] && at - list[0].startedAt >= 3000 ? list[0] : undefined
    const focused = focus === undefined ? lone : agentOf.get(focus)
    const star = seen.isFollowing ? starOf(list, alerts, at) : undefined
    const target = focus ?? star

    const look = (change: (v: View) => View) => () => update($, view, change)
    const lookAt = (id: string | undefined) =>
      look(({ focus: _, isFollowing: __, ...v }) => ({ ...v, ...(id !== undefined && { focus: id }) }))
    const talkTo = (id: string) => async () => {
      const { deny } = await $.ui.view({ agentId: id })
      if (deny) $.ui.toast(w.noTalk(deny))
    }

    const wide = Math.max(240, Math.min(900, (e.props.bodyColumns || 48) * 8 - 8))
    const tall = Math.round(Math.min(620, Math.max(280, wide * 0.95)))
    const share = actors.reduce((sum, a) => sum + (a.status === 'done' ? 1 : a.status === 'running' ? (a.progress ?? 0) : 0), 0)
    const chip = isAsking(boss.askedAt, boss.waitingAt) ? { icon: 'alert' as const, text: w.alerts.asks }
      : boss.isBusy ? { icon: doing(boss.step).act, text: tell(doing(boss.step), w) }
      : undefined
    const maestro = { ...(chip && { chip }), ratio: total ? share / total : boss.plan.length ? doneOf(boss.plan) / boss.plan.length : 0 }
    // Who the pointer is on, and the chain of calls that led there.
    const nameOf = new Map([[HUB, roles.maestro], ...actors.filter(a => a.status !== 'planned').map((a): [string, string] => [a.id, a.title])])
    const { over, isAlive, isBroken } = await read($, touch)
    const signOf = (id: string): Sign & { id: string } => {
      const { line, called } = kinOf(actors, id)
      const costume = (one: string): Costume => actors.find(a => a.id === one)?.costume ?? 'maestro'
      return {
        id,
        line: line.map(one => ({ name: nameOf.get(one) ?? w.agent, color: ACCENT[costume(one)] })),
        note: [...(id === HUB ? [] : [roles[costume(id)]]), ...(called.length ? [w.calls(called.length)] : []), w.closer].join(' · '),
      }
    }
    const sign = e.surface === 'desktop' && target === undefined && over !== undefined && nameOf.has(over) ? signOf(over) : undefined
    const isLive = boss.isBusy || actors.some(a => a.status === 'running')
    const alt = `${w.alt}: ${actors.map(a => `${a.title}, ${row(a).about}`).join('; ') || w.empty}`
    const shown = hasStage ? stage({ world, isAlways: motion === 'always', w: wide, tall, actors, maestro, isLive, target, chosen: focus, isCalm, at, alt, ...(sign && { sign }) }) : undefined
    const picture = shown && <Svg source={shown.source} alt={shown.alt} width={wide} height={tall} />
    if (e.props.placement === 'widget' && picture) return picture

    // Over each island lies a sensor that says when the pointer is on it and when it is pressed. Until
    // one has spoken, and where they fail, a button that holds a clear picture lies on top instead.
    // Only in the app, whose boxes take the picture's size; the list below does the same everywhere.
    const ghost = (name: string, across: number, down: number) => {
      const [width, height] = [Math.max(1, Math.round(across)), Math.max(1, Math.round(down))]
      return <Svg source={clear(width, height)} alt={name} width={width} height={height} />
    }
    const Client = e.surface === 'desktop' && !isBroken ? $.ui.resolve(e).Client : undefined
    const press = (hit: Hit, across: number, down: number) => {
      const { id, parts = [], isDown } = hit
      const name = id === undefined ? undefined : nameOf.get(id)
      if (id !== undefined) return name === undefined ? undefined : [
        Client && <Box position="absolute" top={0} left={0} width="100%" height="100%"><Client key={`touch-${id}`} module="./touch.tsx" width="100%" height="100%" /></Box>,
        !(Client && isAlive) && <Box position="absolute" top={0} left={0} width="100%" height="100%"><Button key={`isle-${id}`} plain label={name} onPress={lookAt(id)}>{ghost(name, across, down)}</Button></Box>,
      ]
      const sizes = slices(parts.map(part => part.size / 100))
      return parts.map((part, i) => (
        <Box flexShrink={0} width={isDown ? '100%' : (sizes[i] ?? '0%')} height={isDown ? (sizes[i] ?? '0%') : '100%'} {...(part.isDown && { flexDirection: 'column' as const })}>
          {press(part, isDown ? across : (across * part.size) / 100, isDown ? (down * part.size) / 100 : down)}
        </Box>
      ))
    }
    const cover = target === undefined && shown && hits([HUB, ...actors.map(a => a.id)], wide, tall, shown.yaw)
    // A sensor fills its box only under one whose height is a number of lines; the minimum makes that one the whole stage.
    const pressable = e.surface === 'desktop' && cover && (
      <Box position="absolute" top={0} left={0} width="100%" height={1} minHeight="100%" {...(cover.isDown && { flexDirection: 'column' as const })}>
        {press(cover, wide, tall)}
      </Box>
    )

    const kin = focused ? kinOf(list, focused.id) : { line: [], called: [] }
    const caller = kin.line[kin.line.length - 2] ?? HUB
    const kinship = (id: string) => <Button key={`kin-${id}`} label={agentOf.get(id)?.title || w.agent} onPress={lookAt(id)} />

    const checklist = (plan: Task[]) =>
      plan.map(t => (
        <Text size="footnote" dimColor={t.status === 'completed'} weight={t.status === 'in_progress' ? 'medium' : 'regular'} wrap="truncate">
          {TICK[t.status]} {t.text}
        </Text>
      ))

    const tint = (a: Actor): string => (a.status === 'done' ? GREEN : a.status === 'failed' ? RED : ACCENT[a.costume])
    const bar = (a: Actor, tallness: number) => {
      const filled = a.status === 'running' ? (a.progress ?? 0) : a.status === 'planned' ? 0 : 1
      return (
        <Box width="100%" height={tallness} backgroundColor={a.status === 'running' ? `${ACCENT[a.costume]}55` : 'promptBorder'}>
          <Box width={percent(filled)} height={tallness} backgroundColor={tint(a)} />
        </Box>
      )
    }

    // An empty stage shows what was there before.
    const isLook = hasStage && seen.tab === 'look'
    const tab = isLook ? 'look' : seen.tab === 'look' || (!past.length && seen.tab === 'history') ? undefined : list.length || !past.length ? seen.tab : 'history'
    const isTimeline = tab === 'timeline'
    const origin = Math.min(...list.map(a => a.startedAt))
    const horizon = Math.max(1, Math.max(...list.map(a => a.endedAt ?? at)) - origin)

    const dressing = (kind: string) => look(({ dressing: was, ...v }) => ({ ...v, ...(was !== kind && { dressing: kind }) }))
    /** What one type of agent can wear, whoever it is that wears it now. */
    const wardrobe = (kind: string, worn: Costume) => (
      <Box key="wardrobe" flexDirection="column" gap="xs">
        <Text size="caption" dimColor>{w.wears(kind)}</Text>
        <Box gap="xs" flexWrap="wrap" alignItems="center">
          {WARDROBE.map(costume => (
            <Button key={`wear-${costume}`} plain label={roles[costume]} onPress={() => choose($, t => ({ ...t, costumes: { ...t.costumes, [kind]: costume } }))}>
              <Box key={`hanger-${costume}`} borderStyle="round" borderColor={costume === worn ? ACCENT[costume] : 'promptBorder'} hover={{ backgroundColor: 'userMessageBackground' }}>
                <Svg source={face(world, costume, 'running')} alt={roles[costume]} width={44} height={44} />
              </Box>
            </Button>
          ))}
          {Object.hasOwn(costumes, kind) && <Button key="wear-auto" label={w.motions.auto} plain dimColor onPress={() => choose($, t => ({ ...t, costumes: Object.fromEntries(Object.entries(t.costumes).filter(([one]) => one !== kind)) }))} />}
        </Box>
      </Box>
    )
    const kinds = isLook ? [...new Set([...list.map(a => kindOf(a.type)), ...Object.keys(costumes), ...Object.keys(usualOf).map(kindOf)])].filter(Boolean).slice(0, 8) : []

    return (
      <Box flexDirection="column" gap="md">
        <Box justifyContent="space-between" alignItems="center" gap="sm">
          <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
            <Text size="heading" weight="semibold" wrap="truncate">{headline || w.empty}</Text>
            <Text size="caption" dimColor tabular wrap="truncate">{[...(isDemo ? [w.demoHint] : old ? [when(old.startedAt, lang)] : []), ...(caption ? [caption] : isDemo ? [] : [w.emptyHint])].join(' · ')}</Text>
          </Box>
          {focus !== undefined ? <Button key="all" label={w.showAll} onPress={lookAt(undefined)} />
          : old ? <Button key="back" label={w.back} onPress={look(({ jobAt: _, tab: __, ...v }) => v)} />
          : !list.length && !isDemo ? <Button key="demo" label={w.playDemo} onPress={() => startDemo($)} />
          : hasStage && tally('running') > 1 && (
            <Button key="follow" label={seen.isFollowing ? w.unfollow : w.follow} onPress={look(({ isFollowing, ...v }) => ({ ...v, ...(!isFollowing && { isFollowing: true as const }) }))} />
          )}
        </Box>

        {actors.length > 0 && (
          <Box key="progress" width="100%" gap="xs">
            {actors.map(a => (
              <Box width={percent(1 / actors.length)} flexGrow={1} flexShrink={1} minWidth={0}>
                {bar(a, 0.3)}
              </Box>
            ))}
          </Box>
        )}

        {alerts.filter((one, i) => one.kind !== 'clash' || alerts.findIndex(b => b.kind === 'clash' && b.about === one.about) === i).slice(0, 3).map(one => (
          <Box key={`alert-${one.id}`} alignItems="center" justifyContent="space-between" gap="sm" borderStyle="round" borderColor={AMBER} padding="sm">
            <Text wrap="wrap">
              <Text weight="semibold">{agentOf.get(one.id)?.title || w.agent}</Text> {w.why[one.kind](one.about)}
            </Text>
            {!isDemo && <Button key={`talk-${one.id}`} label={w.talk} onPress={talkTo(one.id)} />}
          </Box>
        ))}

        {picture && <Box key="stage" alignSelf="flex-start">{picture}{pressable}</Box>}

        {focus === HUB && (
          <Box key="detail" flexDirection="column" gap="xs" borderStyle="round" borderColor={ACCENT.maestro} padding="md">
            <Text weight="semibold">Claude · {roles.maestro}</Text>
            {boss.isBusy && <Text size="caption" dimColor wrap="truncate">{tell(doing(boss.step), w)}</Text>}
            {checklist(boss.plan)}
          </Box>
        )}
        {focused && (
          <Box key="detail" flexDirection="column" gap="sm" borderStyle="round" borderColor={ACCENT[costumeFor(focused)]} padding="md">
            <Box justifyContent="space-between" alignItems="center" gap="sm">
              <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                <Text weight="semibold" wrap="truncate">{focused.title || w.agent}</Text>
                <Text size="caption" dimColor wrap="truncate">
                  {[roles[costumeFor(focused)], focused.type, modelName(focused.model)].filter(Boolean).join(' · ')}
                </Text>
              </Box>
              {hasStage && focused.type && <Button key="dress" label={w.dress} plain dimColor onPress={dressing(kindOf(focused.type))} />}
              {!isDemo && !old && <Button key="talk" label={w.talk} onPress={talkTo(focused.id)} />}
            </Box>
            {hasStage && !isLook && seen.dressing === kindOf(focused.type) && wardrobe(kindOf(focused.type), costumeFor(focused))}
            <Text size="caption" dimColor tabular>
              {[
                ...countsOf(focused.acts).map(([phase, n]) => w.counts[phase](n)),
                ...(focused.tokens ? [w.context(kilo(focused.tokens, w), focused.window ? ` (${Math.round((focused.tokens / focused.window) * 100)}%)` : '')] : []),
                ...(focused.usd !== undefined && focused.usd >= 0.005 ? [money(focused.usd, w)] : []),
              ].join(' · ')}
            </Text>
            {(caller !== HUB || kin.called.length > 0) && (
              <Box key="kin" alignItems="center" gap="xs" flexWrap="wrap">
                {caller !== HUB && <Text size="caption" dimColor>{w.calledBy}</Text>}
                {caller !== HUB && kinship(caller)}
                {kin.called.length > 0 && <Text size="caption" dimColor>{w.called}</Text>}
                {kin.called.map(kinship)}
              </Box>
            )}
            {focused.steps && <Text size="caption">{w.steps(focused.steps.done, focused.steps.total)}{focused.steps.note && `: ${focused.steps.note}`}</Text>}
            {focused.task && <Text maxLines={3}>{focused.task}</Text>}
            {checklist(focused.plan)}
            {focused.why && (
              <Text size="caption" color={RED}>
                {[w.stopped[focused.why], ...(focused.log.length && !old ? [w.stoppedAt(tell(focused.log[focused.log.length - 1] as Step, w))] : [])].join(' · ')}
              </Text>
            )}
            {!old && focused.log.slice(-5).map(s => (
              <Box justifyContent="space-between" gap="sm">
                <Text size="footnote" wrap="truncate">{tell(s, w)}</Text>
                <Text size="footnote" dimColor tabular>{time((s.endedAt ?? focused.endedAt ?? at) - s.at)}</Text>
              </Box>
            ))}
            {focused.files.length > 0 && <Text size="footnote" dimColor maxLines={2}>{w.files}: {focused.files.map(file => file.split('/').pop()).join(', ')}</Text>}
            {focused.answer && <Text dimColor maxLines={5}>{focused.answer}</Text>}
          </Box>
        )}

        {isOver && (
          <Box key="recap" flexDirection="column" gap="xs" borderStyle="round" borderColor={GREEN} padding="md">
            <Box justifyContent="space-between" alignItems="center" gap="sm">
              <Text weight="semibold">{w.over}</Text>
              <Button
                key="copy"
                label={w.copy}
                onPress={async press => {
                  const { isCopied } = await $.ui.copy({ text: recapText(list, at, w), surface: press.surface })
                  $.ui.toast(isCopied ? w.copied : w.notCopied)
                }}
              />
            </Box>
            <Text>{recap.head}</Text>
            <Text size="caption" dimColor>{recap.facts.join(' · ')}</Text>
            {recap.files.length > 0 && <Text size="footnote" dimColor maxLines={3}>{recap.files.join(', ')}</Text>}
          </Box>
        )}

        {(hasStage || list.length > 0 || past.length > 0) && (
          <Box key="tabs" gap="sm">
            {list.length > 0 && <Button key="tab-crew" label={w.crew} plain dimColor={tab !== undefined} onPress={look(({ tab: _, ...v }) => v)} />}
            {list.length > 0 && <Button key="tab-timeline" label={w.timeline} plain dimColor={!isTimeline} onPress={look(v => ({ ...v, tab: 'timeline' }))} />}
            {past.length > 0 && <Button key="tab-history" label={w.history} plain dimColor={tab !== 'history'} onPress={look(v => ({ ...v, tab: 'history' }))} />}
            {hasStage && <Button key="tab-look" label={w.look} plain dimColor={!isLook} onPress={look(({ tab: was, ...v }) => ({ ...v, ...(was !== 'look' && { tab: 'look' as const }) }))} />}
          </Box>
        )}

        {isLook ? (
          <Box key="look" flexDirection="column" gap="md">
            <Box flexDirection="column" gap="xs">
              <Text weight="medium">{w.world}</Text>
              <Box gap="sm" flexWrap="wrap">
                {(['studio', 'space'] as const).map(one => (
                  <Button key={`world-${one}`} plain label={w.worlds[one]} onPress={() => choose($, t => ({ ...t, world: one }))}>
                    <Box key={`window-${one}`} flexDirection="column" gap="xs" padding="xs" borderStyle="round" borderColor={one === world ? ACCENT.maestro : 'promptBorder'} hover={{ backgroundColor: 'userMessageBackground' }}>
                      <Svg source={glimpse(one)} alt={w.worlds[one]} width={GLIMPSE.w} height={GLIMPSE.h} />
                      <Text size="caption" weight={one === world ? 'semibold' : 'regular'}>{one === world ? '● ' : '○ '}{w.worlds[one]}</Text>
                    </Box>
                  </Button>
                ))}
              </Box>
            </Box>
            {!isCalm && (
              <Box flexDirection="column" gap="xs">
                <Text weight="medium">{w.motion}</Text>
                <Box gap="sm">
                  {(['auto', 'always'] as const).map(one => <Button key={`motion-${one}`} plain dimColor={one !== motion} label={`${one === motion ? '● ' : '○ '}${w.motions[one]}`} onPress={() => choose($, t => ({ ...t, motion: one }))} />)}
                </Box>
                <Text size="caption" dimColor>{w.motionHint[motion]}</Text>
              </Box>
            )}
            {kinds.length > 0 && (
              <Box flexDirection="column" gap="xs">
                <Text weight="medium">{w.wardrobe}</Text>
                {kinds.map(kind => {
                  const worn = costumeOf(kind, list.find(a => kindOf(a.type) === kind)?.title ?? '', costumes)
                  return (
                    <Box key={`kind-${kind}`} flexDirection="column" gap="xs">
                      <Button key={`dress-${kind}`} plain label={`${kind}: ${roles[worn]}`} onPress={dressing(kind)}>
                        <Box key={`peg-${kind}`} alignItems="center" gap="sm" padding="xs" hover={{ backgroundColor: 'userMessageBackground' }}>
                          <Svg source={face(world, worn, 'running')} alt={roles[worn]} width={44} height={44} />
                          <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                            <Text weight="medium" wrap="truncate">{kind}</Text>
                            <Text size="caption" dimColor wrap="truncate">{Object.hasOwn(costumes, kind) ? roles[worn] : `${roles[worn]} · ${w.motions.auto}`}</Text>
                          </Box>
                        </Box>
                      </Button>
                      {seen.dressing === kind && wardrobe(kind, worn)}
                    </Box>
                  )
                })}
              </Box>
            )}
          </Box>
        ) : tab === 'history' ? (
          <Box key="history" flexDirection="column" gap="xs">
            {past.map(one => {
              const { head } = recapLines(one.agents, one.startedAt, w)
              const titles = one.agents.map(a => a.title || w.agent).join(', ')
              const lost = one.agents.filter(a => a.status === 'failed').length
              return (
                <Button key={`job-${one.startedAt}`} plain label={`${when(one.startedAt, lang)}: ${titles}`} onPress={look(({ focus: _, tab: __, isFollowing: ___, ...v }) => ({ ...v, jobAt: one.startedAt }))}>
                  <Box key={`past-${one.startedAt}`} alignItems="center" gap="sm" padding="xs" hover={{ backgroundColor: 'userMessageBackground' }}>
                    <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                      <Text weight="medium" wrap="truncate">{titles}</Text>
                      <Text size="caption" dimColor wrap="truncate">{head}</Text>
                      {lost > 0 && <Text size="caption" color={RED} wrap="truncate">{w.tally.failed(lost)}</Text>}
                    </Box>
                    <Text size="caption" dimColor tabular>{when(one.startedAt, lang)}</Text>
                  </Box>
                </Button>
              )
            })}
            <Button key="clear-history" label={w.clearHistory} plain dimColor onPress={async () => {
              await update($, view, ({ jobAt: _, tab: __, ...v }) => v)
              await file($, (all, project) => all.filter(one => one.project !== project))
            }} />
          </Box>
        ) : isTimeline && list.length > 0 ? (
          <Box key="timeline" flexDirection="column" gap="xs">
            <Box gap="md" flexWrap="wrap">
              {(['look', 'edit', 'run', 'other'] as const).map(phase => (
                <Text size="footnote" dimColor><Text color={PHASE[phase]}>■</Text> {w.phases[phase]}</Text>
              ))}
            </Box>
            {list.map(a => {
              const bars = barsOf(a, at)
              const [lead = '0%', ...widths] = slices([a.startedAt - origin, ...bars.map(one => one.to - one.from)].map(ms => ms / horizon))
              return (
              <Button key={`line-${a.id}`} plain label={`${a.title || w.agent}: ${time((a.endedAt ?? at) - a.startedAt)}`} onPress={lookAt(a.id === focus ? undefined : a.id)}>
                <Box key={`track-${a.id}`} flexDirection="column" gap="xs" padding="xs" hover={{ backgroundColor: 'userMessageBackground' }}>
                  <Box justifyContent="space-between" gap="sm">
                    <Text size="caption" wrap="truncate">{a.title || w.agent}</Text>
                    <Text size="caption" dimColor tabular>{GLYPH[a.status]} {time((a.endedAt ?? at) - a.startedAt)}</Text>
                  </Box>
                  <Box width="100%" height={0.4}>
                    <Box width={lead} height={0.4} flexShrink={0} />
                    {bars.map((one, k) => <Box width={widths[k] ?? '0%'} height={0.4} flexShrink={0} backgroundColor={PHASE[one.phase]} />)}
                  </Box>
                </Box>
              </Button>
              )
            })}
            <Box justifyContent="space-between">
              <Text size="footnote" dimColor tabular>0s</Text>
              <Text size="footnote" dimColor tabular>{time(horizon)}</Text>
            </Box>
          </Box>
        ) : (
          <Box flexDirection="column" gap="xs">
            {treeOf(actors).map(({ actor: a, depth }) => {
              const { about, time: clock, room } = row(a)
              const card = (
                <Box key={`card-${a.id}`} alignItems="center" gap="sm" padding="xs" hover={{ backgroundColor: 'userMessageBackground' }} {...(a.id === focus && { backgroundColor: 'userMessageBackground' })}>
                  {hasStage && <Svg source={face(world, a.costume, a.status)} alt={roles[a.costume]} width={44} height={44} />}
                  <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                    <Text weight="medium" wrap="truncate" dimColor={a.status === 'planned'}>{a.title}</Text>
                    <Text size="caption" dimColor wrap="truncate">{about}</Text>
                    {a.status === 'running' && a.progress !== undefined && <Box width="100%" marginTop="xs">{bar(a, 0.3)}</Box>}
                  </Box>
                  <Box flexDirection="column" alignItems="flex-end" flexShrink={0}>
                    <Text size="caption" dimColor tabular>{clock}</Text>
                    {room !== undefined && <Text size="footnote" tabular {...(room >= 80 ? { color: AMBER } : { dimColor: true })}>{w.room(room)}</Text>}
                  </Box>
                </Box>
              )
              const line = a.status === 'planned' ? card : (
                <Button key={`agent-${a.id}`} plain label={`${a.title}: ${about}`} onPress={lookAt(a.id === focus ? undefined : a.id)}>
                  {card}
                </Button>
              )
              return !depth ? line : (
                <Box key={`under-${a.id}`} alignItems="center">
                  <Box width={Math.min(depth, 3) * 3} flexShrink={0} justifyContent="flex-end"><Text dimColor>└</Text></Box>
                  <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>{line}</Box>
                </Box>
              )
            })}
            {more && <Text size="caption" dimColor>{more}</Text>}
          </Box>
        )}
      </Box>
    )
  })
}

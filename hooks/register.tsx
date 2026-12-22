import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Agent, Hub, Task, View } from '../types'
import { ACCENT, costumeOf } from './cast'
import type { Costume, Status } from './cast'
import {
  RESTING, alertsOf, barsOf, castOf, countsOf, doing, doneOf, ended, flowOf, held, isAsking, modelName, newcomer, paced, planOf,
  progressOf, recapLines, recapOf, reported, runsOf, starOf, stillOnStage, tell, thinking, touched, usual, working,
} from './crew'
import type { Bar, Flow, Run } from './crew'
import { DEMO_MS, demo } from './demo'
import { MAX_ISLANDS, clear, closeUp, hits, layout, portrait, scene, sweep } from './scene'
import type { Actor, Camera, Spot } from './scene'
import { REPORT, WORDS, kilo, langOf, money, span } from './words'
import type { Lang, Words } from './words'

const PANE = 'studio'
const TITLE = 'Agent Studio'

// ---------------------------------------------------------------------------
// Listening. Work is read off each model answer, so no tool call is held. The one
// thing said to an agent is REPORT, unless the person turned that off.

const agents = atom({ plugin: 'agent-studio', key: 'agents' } as const, [], { shape: 'agents-1' })
const hub = atom({ plugin: 'agent-studio', key: 'hub' } as const, RESTING, { shape: 'hub-1' })
const view = atom({ plugin: 'agent-studio', key: 'view' } as const, { wasOpened: false }, { shape: 'view-1' })
const pace = atom({ plugin: 'agent-studio', key: 'pace' } as const, {}, { shape: 'pace-1' })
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

let ticker: { cancel: () => void } | undefined
/** Once a second while something moves: the clocks on screen. */
function tick($: EngineInterface): void {
  ticker ??= $.clock.every(1000, () => {
    void (async () => {
      const at = await $.clock.now()
      const { demoAt } = await read($, view)
      const isDemoOver = demoAt !== undefined && at - demoAt > DEMO_MS
      if (isDemoOver) await update($, view, v => ({ wasOpened: v.wasOpened }))
      if ((await $.ui.panes()).some(pane => pane.isPlaced)) await update($, now, () => at)
      const isBusy = (await read($, hub)).isBusy || (await read($, agents)).some(a => a.status === 'running')
      if (!isBusy && (demoAt === undefined || isDemoOver)) {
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
    await update($, agents, list => list.map((a): Agent => (a.status === 'running' && !alive.has(a.id) ? { ...a, status: 'failed', endedAt: a.heardAt } : a)))
    await update($, hub, h => ({ ...RESTING, plan: h.plan }))
    const past = await $.store.get('pace')
    if (typeof past === 'object' && past !== null) {
      const sane = Object.entries(past).filter((entry): entry is [string, number[]] => Array.isArray(entry[1]) && entry[1].every(n => typeof n === 'number'))
      await update($, pace, () => Object.fromEntries(sane))
    }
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
    if (!(await read($, view)).wasOpened) {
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
    await change($, id, at, a => ({ ...ended(a, e.reason === 'answer', e.answer, at), ...(usd !== undefined && { usd }) }))
    const list = await read($, agents)
    const one = list.find(a => a.id === id)
    if (one?.status === 'done' && one.type) {
      await update($, pace, p => paced(p, one.type, at - one.startedAt))
      await $.store.set('pace', await read($, pace))
    }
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

const HUB = 'hub'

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

type Stage = { who: string; what: string; at: number; from: Camera; to: Camera; movedAt: number; spots: Map<string, Spot>; source: string }
/**
 * The last picture of each size. The app keeps an unchanged one playing, so a new
 * one is drawn at once when someone comes, goes, needs the person or is looked at,
 * and every few seconds at most for what they are doing.
 */
const stages = new Map<number, Stage>()
const DOING_MS = 4000

const stage = (w: number, tall: number, actors: Actor[], maestro: { chip?: Actor['chip']; ratio: number }, isBusy: boolean, focus: string | undefined, isCalm: boolean, at: number): string => {
  const isLive = isBusy || actors.some(a => a.status === 'running')
  const isAlert = (chip: Actor['chip']): boolean => chip?.icon === 'alert'
  const who = JSON.stringify([tall, isLive, isCalm, focus, isAlert(maestro.chip), actors.map(a => [a.id, a.title, a.status, isAlert(a.chip)])])
  const what = JSON.stringify([maestro, actors.map(a => [a.chip, a.progress])])
  const last = stages.get(w)
  if (last?.who === who && (last.what === what || at - last.at < DOING_MS)) return last.source

  const { spots, overview } = layout(actors.length, w, tall)
  const placed = new Map([HUB, ...actors.map(a => a.id)].map((id, i) => [id, spots[i] as Spot]))
  const target = focus === undefined ? undefined : placed.get(focus)
  const to = target ? closeUp(target, w, tall) : overview
  const isSame = last !== undefined && JSON.stringify(last.to) === JSON.stringify(to)
  const camera = isSame ? { from: last.from, to, movedAt: last.movedAt } : { from: last?.to ?? to, to, movedAt: at }
  const source = scene({ w, h: tall, at, actors, maestro, isLive, isCalm, camera, ...(last && !isSame && { was: last.spots }) })
  if (stages.size > 3) stages.clear()
  stages.set(w, { who, what, at, ...camera, spots: placed, source })
  return source
}

const portraits = new Map<string, string>()
const face = (costume: Costume, status: Status, isCalm: boolean): string => {
  const key = `${costume} ${status} ${isCalm}`
  const source = portraits.get(key) ?? portrait(costume, status, 44, isCalm)
  portraits.set(key, source)
  return source
}

// ---------------------------------------------------------------------------

const recapText = (list: readonly Agent[], at: number, w: Words): string => {
  const { head, facts, files } = recapLines(list, at, w)
  return [
    head,
    facts.join(' · '),
    '',
    ...list.map(a => `${GLYPH[a.status]} ${a.title || w.agent} · ${span((a.endedAt ?? at) - a.startedAt, w)}${a.status === 'failed' ? ` · ${w.states.failed}` : ''}`),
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

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const lang = await speak($, options.language)
    const w = WORDS[lang]
    const time = (ms: number): string => span(ms, w)
    const at = Math.max(await read($, now), await $.clock.now())
    const seen: View = await read($, view)
    const isDemo = seen.demoAt !== undefined
    const job = seen.demoAt === undefined ? { agents: await read($, agents), hub: await read($, hub), ...(await savvy($)) } : demo(seen.demoAt, at, lang)
    const { agents: list, flow, runs } = job
    const boss: Hub = job.hub
    const usualOf = await read($, pace)

    const alerts = alertsOf(list, boss.waitingAt, at, time)
    const actors = castOf(list, flow, runs, alerts, w)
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

    const row = (a: Actor): { about: string; time: string } => {
      const agent = agentOf.get(a.id)
      const role = w.roles[a.costume]
      if (!agent) return { about: `${role} · ${w.states[a.status]}`, time: '' }
      const steps = a.status === 'running' ? progressOf(agent, runs) : undefined
      const acts = Object.values(agent.acts).reduce((sum, n) => sum + n, 0)
      const often = a.status === 'running' && !steps ? usual(usualOf, agent.type) : undefined
      return {
        about: [role, a.chip?.text ?? w.states[a.status], ...(often ? [w.usual(time(often))] : [])].join(' · '),
        time: [...(steps ? [`${steps.done}/${steps.total}`] : a.status === 'running' && acts ? [w.actions(acts)] : []), time((agent.endedAt ?? at) - agent.startedAt)].join(' · '),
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
          {actors.map(a => (
            <Text color={ACCENT[a.costume]} dimColor={a.status === 'planned'} wrap="truncate">
              {GLYPH[a.status]} {a.status === 'running' && a.progress !== undefined ? `${meter(a.progress)} ` : ''}{a.title} · {row(a).about} {row(a).time}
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
    const focused = focus === undefined ? undefined : agentOf.get(focus)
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
    const picture = () => (
      <Svg
        source={stage(wide, tall, actors, maestro, boss.isBusy, target, isCalm, at)}
        alt={`${w.alt}: ${actors.map(a => `${a.title}, ${row(a).about}`).join('; ') || w.empty}`}
        width={wide}
        height={tall}
      />
    )
    if (e.props.placement === 'widget' && hasStage) return picture()

    // Buttons that hold a clear picture, laid over the islands: a press on one goes to it.
    // Only in the app, whose boxes take the picture's size; the list below does the same everywhere.
    const nameOf = new Map([[HUB, w.roles.maestro], ...actors.filter(a => a.status !== 'planned').map((a): [string, string] => [a.id, a.title])])
    const cover = target !== undefined ? [{ height: 100, cells: [{ id: '', width: 100 }] }] : hits([HUB, ...actors.map(a => a.id)], wide, tall)
    const heights = slices(cover.map(line => line.height / 100))
    const ghost = (name: string, across: number, down: number) => {
      const [width, height] = [Math.max(1, Math.round(across)), Math.max(1, Math.round(down))]
      return <Svg source={clear(width, height)} alt={name} width={width} height={height} />
    }
    const pressable = e.surface === 'desktop' && (
      <Box position="absolute" top={0} left={0} width="100%" height="100%" flexDirection="column">
        {cover.map((line, i) => {
          const widths = slices(line.cells.map(cell => cell.width / 100))
          return (
            <Box width="100%" height={heights[i] ?? '0%'} flexShrink={0}>
              {line.cells.map(({ id, width }, k) =>
                id === undefined || (id && !nameOf.has(id)) ? <Box width={widths[k] ?? '0%'} flexShrink={0} /> : (
                  <Box width={widths[k] ?? '0%'} height="100%" flexShrink={0}>
                    <Button key={`isle-${id || 'all'}`} plain label={nameOf.get(id) ?? w.showAll} onPress={lookAt(id || undefined)}>
                      {ghost(nameOf.get(id) ?? w.showAll, (wide * width) / 100, (tall * line.height) / 100)}
                    </Button>
                  </Box>
                ),
              )}
            </Box>
          )
        })}
      </Box>
    )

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

    const segment = Math.max(8, Math.floor(wide / Math.max(1, actors.length)) - 4)

    const isTimeline = seen.tab === 'timeline'
    const origin = Math.min(...list.map(a => a.startedAt))
    const horizon = Math.max(1, Math.max(...list.map(a => a.endedAt ?? at)) - origin)

    return (
      <Box flexDirection="column" gap="md">
        <Box justifyContent="space-between" alignItems="center" gap="sm">
          <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
            <Text size="heading" weight="semibold" wrap="truncate">{headline || w.empty}</Text>
            <Text size="caption" dimColor tabular wrap="truncate">{[...(isDemo ? [w.demoHint] : []), ...(caption ? [caption] : isDemo ? [] : [w.emptyHint])].join(' · ')}</Text>
          </Box>
          {focus !== undefined ? <Button key="all" label={w.showAll} onPress={lookAt(undefined)} />
          : !list.length && !isDemo ? <Button key="demo" label={w.playDemo} onPress={() => startDemo($)} />
          : hasStage && tally('running') > 1 && (
            <Button key="follow" label={seen.isFollowing ? w.unfollow : w.follow} onPress={look(({ isFollowing, ...v }) => ({ ...v, ...(!isFollowing && { isFollowing: true as const }) }))} />
          )}
        </Box>

        {actors.length > 0 && (
          <Box key="progress" width="100%" gap="xs">
            {actors.map(a => (
              <Box width={percent(1 / actors.length)} flexGrow={1} flexShrink={1} minWidth={0}>
                {hasStage && a.status === 'running' && a.progress === undefined
                  ? <Svg source={sweep(ACCENT[a.costume], segment, 6, isCalm)} alt={row(a).about} width={segment} height={6} />
                  : bar(a, 0.3)}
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

        {hasStage && <Box key="stage" alignSelf="flex-start">{picture()}{pressable}</Box>}

        {focus === HUB && (
          <Box key="detail" flexDirection="column" gap="xs" borderStyle="round" borderColor={ACCENT.maestro} padding="md">
            <Text weight="semibold">Claude · {w.roles.maestro}</Text>
            {boss.isBusy && <Text size="caption" dimColor wrap="truncate">{tell(doing(boss.step), w)}</Text>}
            {checklist(boss.plan)}
          </Box>
        )}
        {focused && (
          <Box key="detail" flexDirection="column" gap="sm" borderStyle="round" borderColor={ACCENT[costumeOf(focused.type, focused.title)]} padding="md">
            <Box justifyContent="space-between" alignItems="center" gap="sm">
              <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                <Text weight="semibold" wrap="truncate">{focused.title || w.agent}</Text>
                <Text size="caption" dimColor wrap="truncate">
                  {[w.roles[costumeOf(focused.type, focused.title)], focused.type, modelName(focused.model)].filter(Boolean).join(' · ')}
                </Text>
              </Box>
              {!isDemo && <Button key="talk" label={w.talk} onPress={talkTo(focused.id)} />}
            </Box>
            <Text size="caption" dimColor tabular>
              {[
                ...countsOf(focused.acts).map(([phase, n]) => w.counts[phase](n)),
                ...(focused.tokens ? [w.context(kilo(focused.tokens, w), focused.window ? ` (${Math.round((focused.tokens / focused.window) * 100)}%)` : '')] : []),
                ...(focused.usd !== undefined && focused.usd >= 0.005 ? [money(focused.usd, w)] : []),
              ].join(' · ')}
            </Text>
            {focused.steps && <Text size="caption">{w.steps(focused.steps.done, focused.steps.total)}{focused.steps.note && `: ${focused.steps.note}`}</Text>}
            {focused.task && <Text maxLines={3}>{focused.task}</Text>}
            {checklist(focused.plan)}
            {focused.log.slice(-5).map(s => (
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

        {list.length > 0 && (
          <Box key="tabs" gap="sm">
            <Button key="tab-crew" label={w.crew} plain dimColor={isTimeline} onPress={look(({ tab: _, ...v }) => v)} />
            <Button key="tab-timeline" label={w.timeline} plain dimColor={!isTimeline} onPress={look(v => ({ ...v, tab: 'timeline' }))} />
          </Box>
        )}

        {isTimeline && list.length > 0 ? (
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
            {actors.map(a => {
              const { about, time: clock } = row(a)
              const card = (
                <Box key={`card-${a.id}`} alignItems="center" gap="sm" padding="xs" hover={{ backgroundColor: 'userMessageBackground' }} {...(a.id === focus && { backgroundColor: 'userMessageBackground' })}>
                  {hasStage && <Svg source={face(a.costume, a.status, isCalm)} alt={w.roles[a.costume]} width={44} height={44} />}
                  <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                    <Text weight="medium" wrap="truncate" dimColor={a.status === 'planned'}>{a.title}</Text>
                    <Text size="caption" dimColor wrap="truncate">{about}</Text>
                    {a.status === 'running' && a.progress !== undefined && <Box width="100%" marginTop="xs">{bar(a, 0.3)}</Box>}
                  </Box>
                  <Text size="caption" dimColor tabular>{clock}</Text>
                </Box>
              )
              return a.status === 'planned' ? card : (
                <Button key={`agent-${a.id}`} plain label={`${a.title}: ${about}`} onPress={lookAt(a.id === focus ? undefined : a.id)}>
                  {card}
                </Button>
              )
            })}
            {more && <Text size="caption" dimColor>{more}</Text>}
          </Box>
        )}
      </Box>
    )
  })
}

import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Agent, Task } from '../types'
import { STUDIO, costumeOf } from './cast'
import type { Costume } from './cast'
import { LOOP, QUIET_MS, alertsOf, barsOf, castOf, filed, flowOf, jobOf, jobsOf, newcomer, paced, planOf, recapOf, runsOf, starOf, stepOf, tasteOf, tell, touched, usual, working } from './crew'
import { DEMO_MS, demo } from './demo'
import { closeUp, hits, islandOf, kinOf, layout, LIGHT_MS, MAX_ISLANDS, MIDDLE, posesAt, scene, treeOf } from './scene'
import type { Hit } from './scene'
import { ORBIT_MS, YAW, flatten, group, project, solid, yawAt } from './voxel'
import type { Actor, Motion } from './scene'
import { WORDS, langOf, span } from './words'
import type { Lang } from './words'

const en = WORDS.en
type Surface = 'terminal' | 'desktop' | 'vscode' | 'mobile'
const pane = (surface: Surface, bodyColumns = 60) =>
  ({
    plugin: 'agent-studio',
    surface,
    component: 'Pane',
    requestId: 'studio',
    props: { title: '', isFocused: false, bodyColumns, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
  }) as const

const band = (surface: Surface = 'desktop', hasSurvey = false, bodyColumns = 90) =>
  ({
    plugin: 'agent-studio',
    surface,
    component: 'AbovePrompt',
    requestId: 'above',
    props: { hasSurvey, isCollapsed: false, isWorking: true, maxRows: 10, bodyColumns, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  }) as const

const T0 = Date.parse('2026-12-21T20:00:00Z')
type Call = { name: string; input: unknown }

/** The engine beneath the mod: agents get ids a1, a2…, and a model answers what `$.say` was given. */
const engine = (on: On, { settings = {}, store = {} }: { settings?: Record<string, unknown>; store?: Record<string, unknown> } = {}) => {
  const seen = { isPlaced: true, root: '/work/shop', repo: null as string | null, opened: [] as string[], notes: [] as string[], prompts: [] as string[], cancelled: 0, copied: '' }
  const kept: Record<string, unknown> = { ...store }
  let spawned = 0
  let answer: { toolUses: Call[]; output: number } = { toolUses: [], output: 0 }
  on('ui.open', (_, e) => (seen.opened.push(e.id), { value: { isPlaced: true } }))
  on('ui.notify', (_, e) => (seen.notes.push((e as { text: string }).text), { value: { isSent: true, channel: 'client' } }) as never)
  on('ui.cancelNotify', () => (seen.cancelled++, { value: undefined }) as never)
  on('ui.copy', (_, e) => ((seen.copied = (e as { text: string }).text), { value: { isCopied: true } }) as never)
  on('settings.read', () => ({ value: settings }) as never)
  on('env.get', () => ({ value: 'en_US.UTF-8' }) as never)
  on('store.get', (_, e) => ({ value: kept[(e as { key: string }).key] }) as never)
  on('store.set', (_, e) => ((kept[(e as { key: string }).key] = (e as { value: unknown }).value), { value: undefined }) as never)
  on('ui.panes', () => ({ value: [{ id: 'studio', title: '', isShown: true, isFocused: false, isPlaced: seen.isPlaced }] }))
  on('command.register', () => ({ value: { command: 'studio' } }))
  on('session.root', () => ({ value: seen.root }) as never)
  on('session.repo', () => ({ value: seen.repo && { root: seen.repo, remote: null, internal: false, name: null } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('tool.check', (_, e) => ({ decision: e.tool === 'Bash' ? 'ask' : 'allow' }))
  on('tool.register', () => ({ value: { tool: 'mcp__agent-studio__progress' } }) as never)
  on('agent.list', () => ({ value: [{ id: 'a1', contextWindowSize: 200_000, cost: { usd: 0.42 }, taskStatus: 'completed' }] }) as never)
  on('agent.spawn', (_, e) => (seen.prompts.push(e.prompt), { model: 'claude-opus-5-6', agentId: (e as { description: string }).description ? `a${++spawned}` : 'a1' }))
  on('tool.call', (_, e) => ({ result: e.tool === 'TaskCreate' ? { task: { id: String((e as { subject?: string }).subject).slice(-1), subject: '' } } : {} }) as never)
  on('turn.step', async function* (_, e) {
    return { turnId: e.turnId, index: e.index, answer: '', stopReason: 'tool_use', toolUses: answer.toolUses, usage: { input_tokens: 9000, output_tokens: answer.output, model: '' } } as never
  })
  on('turn.complete', () => ({ text: '' }) as never)
  const step = async ($: Engine, agentId: string | undefined, toolUses: Call[] = [], output = 0) => {
    answer = { toolUses, output }
    // Read to its end, as the engine does.
    const stream = $.turn.step({ turnId: 't', index: 0, model: 'claude-opus-5-6', ...(agentId && { agentId }) } as never) as unknown as AsyncIterable<unknown>
    if (typeof stream === 'object' && Symbol.asyncIterator in stream) for await (const _ of stream);
    else await stream
  }
  return { seen, kept, step, clock: mock.clock(on, { now: T0 }) }
}
const spawn = ($: Engine, description: string, subagentType = 'Explore', parentAgentId?: string) =>
  $.agent.spawn({ tool_use_id: description, prompt: 'Do it', description, subagentType, provider: 'engine', parentModel: 'm', background: false, fork: false, ...(parentAgentId && { parentAgentId }) } as never)
const finish = ($: Engine, agentId: string | undefined, reason = 'answer') =>
  $.turn.complete({ ...(agentId && { agentId }), reason, answer: 'Found three files.', durationMs: 1, isAborted: false, turnId: 't' } as never)
const edit = (file_path: string): Call => ({ name: 'Edit', input: { file_path } })

/** The stage's picture, told from the small ones around it. */
const stageOf = async (ui: { findAll: (what: { type: 'Svg' }) => Promise<{ props: Record<string, unknown> }[]> }): Promise<string> =>
  (await ui.findAll({ type: 'Svg' })).map(svg => String(svg.props.source)).find(svg => svg.includes('id="sky"')) ?? 'no stage'

/** The pointer comes over an island, or presses it, as its sensor tells it. */
const point = (ui: object, type: 'enter' | 'leave' | 'down' | 'up', id: string, x = 0) =>
  (ui as { pointer: (event: unknown) => Promise<void> }).pointer({ type, x, y: 0, in: `touch-${id}`, ...((type === 'down' || type === 'up') && { button: 'left' }) })

test('an agent is followed from its start to its answer', async ($, on) => {
  const { seen, step, clock } = engine(on)
  await spawn($, 'Map payments')
  await spawn($, 'Review the diff', 'reviewer')
  expect(seen.opened).toEqual(['studio'])
  const ui = await $.ui.mount(pane('desktop'))
  const label = async (id: string) => (await ui.find({ key: `agent-${id}` }))?.props.label

  await step($, 'a1', [{ name: 'Read', input: { file_path: 'C:\\repo\\checkout.ts' } }], 500)
  expect(await label('a1')).toBe('Map payments: Explorer · reading checkout.ts')
  expect(await ui.find({ type: 'Text', text: /2 working/ })).toBeDefined()
  // Its tool answered and it is back at its model.
  await step($, 'a1', [])
  expect(await label('a1')).toBe('Map payments: Explorer · thinking')

  await clock.advance(6000)
  await finish($, 'a1')
  await finish($, 'a2', 'aborted')
  expect(await label('a1')).toBe('Map payments: Explorer · done')
  expect(await label('a2')).toBe('Review the diff: Detective · interrupted')

  // A press on its row, or on its island, brings it close with its answer and its numbers.
  await ui.press({ key: 'agent-a1' })
  expect(await ui.find({ type: 'Text', text: /Found three files/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /1 lookup · 9\.0k tokens in context \(5%\) · \$0\.42/ })).toBeDefined()
  await ui.press({ key: 'all' })
  expect(await ui.find({ key: 'detail' })).toBeUndefined()
  await point(ui, 'up', 'a2')
  expect(await ui.find({ key: 'detail' })).toBeDefined()
  await ui.press({ key: 'all' })

  // The job is over: its numbers, ready to paste.
  await ui.press({ key: 'copy' })
  expect(seen.copied).toContain('2 agents did 12s of work in 6s\n2.0x faster than one at a time · 500 tokens written · $0.42')
  expect(seen.copied).toContain('✗ Review the diff · 6s · interrupted')

  // A job started long after the last one ended gets a clean stage.
  await clock.advance(200_000)
  await spawn($, 'Another job')
  expect(await label('a1')).toBeUndefined()
  expect(await label('a3')).toBeDefined()
  expect(seen.opened).toEqual(['studio'])
  await ui.unmount()
})

test('progress is what the agent says of its own list, and nothing when it says nothing', async ($, on) => {
  const { step } = engine(on)
  await spawn($, 'Build the screen', 'general-purpose')
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('desktop'))
  const call = (tool: string, input: object, agentId?: string) => $.tool.call({ tool, tool_use_id: 'x', ...(agentId && { agentId }), ...input } as never)
  await call('TaskCreate', { subject: 'Step 1', description: '' }, 'a1')
  await call('TaskCreate', { subject: 'Step 2', description: '' }, 'a1')
  await call('TaskUpdate', { taskId: '1', status: 'completed' }, 'a1')
  await step($, 'a1', [{ name: 'TaskUpdate', input: {} }])
  expect(await ui.find({ type: 'Text', text: /^1\/2 · 0s$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^0s$/ })).toBeDefined()
  // Ticking a list is not work to show.
  expect((await ui.find({ key: 'agent-a1' }))?.props.label).toContain('thinking')
  // The main conversation's own list belongs to the maestro.
  await call('TodoWrite', { todos: [{ content: 'Split the work', status: 'completed', activeForm: '' }, { content: 'Review', status: 'in_progress', activeForm: '' }] })
  expect(await ui.find({ type: 'Text', text: /Claude's plan: 1 of 2/ })).toBeDefined()
  await point(ui, 'up', 'hub')
  expect(await ui.find({ type: 'Text', text: /● Review/ })).toBeDefined()
  await ui.unmount()
})

test('an agent asked to report moves its own bar, and nothing is asked when that is off', async ($, on) => {
  const { seen, step } = engine(on)
  await spawn($, 'Map payments')
  await spawn($, 'Fix it', 'savvy-flow:savvy-light')
  expect(seen.prompts.map(p => p.includes('mcp__agent-studio__progress'))).toEqual([true, false])
  const ui = await $.ui.mount(pane('desktop'))
  const report = (input: object) => $.tool.call({ tool: 'mcp__agent-studio__progress', tool_use_id: 'p', agentId: 'a1', ...input } as never)
  await report({ done: 0, total: 4, note: 'Reading' })
  await report({ done: 3, note: 'Writing it up' })
  await step($, 'a1', [{ name: 'mcp__agent-studio__progress', input: {} }])
  expect(await ui.find({ type: 'Text', text: /^3\/4 · 0s$/ })).toBeDefined()
  await ui.press({ key: 'agent-a1' })
  expect(await ui.find({ type: 'Text', text: /step 3 of 4: Writing it up/ })).toBeDefined()
  // The task shown is the one it was given, without our line.
  expect(await ui.find({ type: 'Text', text: /^Do it$/ })).toBeDefined()
  // Nonsense moves nothing, and nobody is past the end.
  await report({ done: 'x', total: -3 })
  expect(await ui.find({ type: 'Text', text: /^3\/4 · 0s$/ })).toBeDefined()
  await report({ done: 99 })
  expect(await ui.find({ type: 'Text', text: /^4\/4 · 0s$/ })).toBeDefined()
  await ui.unmount()
})

test('a file counts as changed once its edit went through', async ($, on) => {
  let isRefused = true
  on('tool.call', { tool: 'Write' }, () => (isRefused ? { deny: 'no' } : { result: {} }) as never)
  engine(on)
  await spawn($, 'Write it up')
  const write = () => $.tool.call({ tool: 'Write', file_path: 'C:\\r\\notes.md', content: '', tool_use_id: 'w', agentId: 'a1' } as never)
  await write()
  const ui = await $.ui.mount(pane('desktop'))
  await ui.press({ key: 'agent-a1' })
  expect(await ui.find({ type: 'Text', text: /Files changed/ })).toBeUndefined()
  isRefused = false
  await write()
  expect(await ui.find({ type: 'Text', text: /Files changed: notes.md/ })).toBeDefined()
  await ui.unmount()
})

test('a permission prompt raises a hand while it is up, and only then', async ($, on) => {
  const { step } = engine(on)
  await spawn($, 'Fix the deploy', 'general-purpose')
  const ui = await $.ui.mount(pane('desktop'))
  const label = async () => (await ui.find({ key: 'agent-a1' }))?.props.label
  await step($, 'a1', [{ name: 'Bash', input: { command: 'docker compose up' } }])
  const ask = (agentId?: string) => $.tool.check({ tool: 'Bash', input: { command: 'docker compose up' }, tool_use_id: 'x', ...(agentId && { agentId }) } as never)
  await ask('a1')
  // Settled with nobody asked, as auto mode does.
  expect(await label()).toContain('running docker compose up')
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(await label()).toBe('Fix the deploy: Dev · needs your OK')
  expect(await ui.find({ key: 'alert-a1' })).toBeDefined()
  expect(await stageOf(ui)).toContain('class="chip hot"')
  await $.session.state({ status: 'busy' })
  expect(await label()).toContain('running docker compose up')
  expect(await ui.find({ key: 'alert-a1' })).toBeUndefined()
  // A later prompt of the main conversation is not this agent's.
  await ask()
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(await ui.find({ key: 'alert-a1' })).toBeUndefined()
  // Another agent's joins the queue behind it: the session waits on until both are answered.
  await spawn($, 'Run the tests', 'general-purpose')
  await ask('a2')
  expect(await ui.find({ key: 'alert-a2' })).toBeDefined()
  await $.session.state({ status: 'busy' })
  expect(await ui.find({ key: 'alert-a2' })).toBeUndefined()
  await ui.unmount()
})

test('a report is answered even when it could not be noted', async ($, on) => {
  on('tool.check', () => ({ decision: 'allow' }))
  on('clock.now', () => {
    throw new Error('no clock')
  })
  const answer = await $.tool.call({ tool: 'mcp__agent-studio__progress', done: 1, total: 2, tool_use_id: 'p', agentId: 'a1' } as never)
  expect((answer as { result?: unknown }).result).toBe('ok')
})

test('a crowd pushes out those who finished, never one at work', async ($, on) => {
  engine(on)
  await spawn($, 'First')
  await finish($, 'a1')
  for (let i = 0; i < 45; i++) await spawn($, `Job ${i}`)
  const ui = await $.ui.mount(pane('desktop'))
  expect(await ui.find({ type: 'Text', text: /^45 working$/ })).toBeDefined()
  await ui.unmount()
})

test('an agent called back starts a new run and keeps what it changed', async ($, on) => {
  const { step, clock } = engine(on)
  await spawn($, 'Map payments')
  await $.tool.call({ tool: 'Write', file_path: 'C:/r/notes.md', content: '', tool_use_id: 'w', agentId: 'a1' } as never)
  await step($, 'a1', [{ name: 'Read', input: { file_path: 'old.ts' } }])
  await finish($, 'a1')
  await clock.advance(60_000)
  await $.agent.spawn({ tool_use_id: 'r', prompt: 'Go on', description: '', subagentType: 'Explore', provider: 'engine', parentModel: 'm', background: false, fork: false, resume: { agentId: 'a1' } } as never)
  const ui = await $.ui.mount(pane('desktop'))
  await ui.press({ key: 'agent-a1' })
  const said = (await ui.findAll({ type: 'Text' })).map(t => t.text)
  expect(said).toContain('Files changed: notes.md')
  expect(said).toContain('Map payments')
  expect(said.filter(t => /old\.ts/.test(t))).toEqual([])
  await ui.unmount()
})

test('the demo does not count as the panel having opened for an agent', async ($, on) => {
  const { seen } = engine(on)
  await $.command.run({ command: 'studio', args: 'demo' } as never)
  const before = seen.opened.length
  await spawn($, 'Map payments')
  expect(seen.opened.length).toBe(before + 1)
})

test('a sensor covers each island, under a box whose height the app can measure', async ($, on) => {
  engine(on)
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('desktop'))
  const found = (node: unknown, path: { height?: unknown }[] = []): { height?: unknown }[][] => {
    if (typeof node !== 'object' || node === null) return []
    const { type, props = {}, children = [] } = node as { type?: string; props?: { height?: unknown }; children?: unknown[] }
    return type === 'Client' ? [[...path, props]] : children.flatMap(child => found(child, [...path, props]))
  }
  const sensors = found(await ui.drawn())
  expect(sensors.length).toBe(2)
  // The app gives a sensor one line of text unless every height down to it is known, from a number of lines on.
  for (const path of sensors) {
    const from = path.findLastIndex(({ height }) => typeof height === 'number')
    expect(from).toBeGreaterThan(-1)
    expect(path.slice(from + 1).every(({ height }) => typeof height === 'string')).toBe(true)
  }
  // Close up, nothing lies over the stage.
  await ui.press({ key: 'agent-a1' })
  expect(found(await ui.drawn())).toEqual([])
  await ui.unmount()
})

test('a command is told in the words it came with, else without its preamble', async ($, on) => {
  const run = (command: string, description?: string) => stepOf({ name: 'Bash', input: { command, ...(description && { description }) } })
  expect(tell(run('pnpm.cmd exec vitest', 'Runs the report tests'), en)).toBe('Runs the report tests')
  expect(tell(run('pnpm.cmd exec vitest'), en)).toBe('running pnpm exec vitest')
  expect(run('WT="C:/a b/c"\ncd "$WT" && pnpm.cmd exec tsc --noEmit').what).toBe('pnpm exec tsc --noEmit')
  expect(run("export A=1; B='x y' node a.js").what).toBe('node a.js')
  expect(run('$r = "C:\\x"; Get-ChildItem $r').what).toBe('Get-ChildItem $r')
  expect(run('$env:CI = "1"; pnpm test').what).toBe('pnpm test')
  expect(run('"C:/Program Files/node/node.exe" a.js').what).toBe('node a.js')
  expect(run('timeout 60 npm test').what).toBe('npm test')
  // Nothing but a preamble is still something.
  expect(run('A=1').what).toBe('A=1')
  const { step } = engine(on)
  await spawn($, 'Map payments')
  await step($, 'a1', [{ name: 'Bash', input: { command: 'x', description: 'Runs the report tests' } }])
  const ui = await $.ui.mount(pane('desktop'))
  expect((await ui.find({ key: 'agent-a1' }))?.props.label).toBe('Map payments: Explorer · Runs the report tests')
  await ui.unmount()
})

test('one that reports no steps shows how much it did, and a bar that claims nothing', async ($, on) => {
  const { step } = engine(on)
  await spawn($, 'Map payments')
  await step($, 'a1', [{ name: 'Read', input: { file_path: 'a.ts' } }, { name: 'Read', input: { file_path: 'b.ts' } }])
  const ui = await $.ui.mount(pane('desktop'))
  expect(await ui.find({ type: 'Text', text: /^2 actions · 0s$/ })).toBeDefined()
  const bar = async () => JSON.stringify((await ui.find({ key: 'progress' }))?.children ?? [])
  expect(await bar()).not.toContain('"width":"50%"')
  await $.tool.call({ tool: 'mcp__agent-studio__progress', done: 1, total: 2, tool_use_id: 'p', agentId: 'a1' } as never)
  expect(await bar()).toContain('"width":"50%"')
  await ui.unmount()
})

test('stuck, looping and colliding agents are told apart from busy ones', () => {
  const at = T0 + QUIET_MS + 60_000
  const one = (id: string, over: Partial<Agent> = {}): Agent => ({ ...newcomer(id, T0), heardAt: at, ...over })
  const kinds = (list: Agent[]) => alertsOf(list, undefined, at, ms => span(ms, en)).map(a => `${a.id} ${a.kind} ${a.about}`)
  expect(kinds([one('a'), one('b', { status: 'done', heardAt: T0 })])).toEqual([])
  expect(kinds([one('a', { heardAt: T0 })])).toEqual(['a quiet 5m 0s'])
  // Waiting for an agent of its own is not being stuck.
  expect(kinds([one('a', { heardAt: T0 }), one('b', { parent: 'a' })])).toEqual([])
  const same = [{ name: 'Bash', input: { command: 'npm test' } }]
  let a = one('a')
  for (let i = 1; i < LOOP; i++) a = working(a, same, at)
  expect(kinds([a])).toEqual([])
  a = working(a, same, at)
  expect(kinds([a])).toEqual([`a loop ${LOOP}`])
  expect(kinds([working(a, [{ name: 'Bash', input: { command: 'npm run lint' } }], at)])).toEqual([])
  const b = touched(one('b'), 'C:\\repo\\x.ts')
  const c = touched(one('c'), 'C:/repo/x.ts')
  expect(kinds([b, c])).toEqual(['b clash x.ts', 'c clash x.ts'])
  expect(kinds([b, { ...c, status: 'done' }])).toEqual([])
})

test('every way of keeping a to-do list ends in the same plan', () => {
  const states = (plan: Task[]) => plan.map(t => `${t.text}:${t.status}`).join(' ')
  let plan = planOf([], 'mcp__ccd_turn__update_plan', { items: [{ content: 'a', status: 'in_progress' }, { content: 'b', status: 'pending' }, { content: 'c', status: 'pending' }] }, {})
  plan = planOf(plan, 'mcp__ccd_turn__update_plan', { advance: true }, {})
  expect(states(plan)).toBe('a:completed b:in_progress c:pending')
  expect(states(planOf(plan, 'mcp__ccd_turn__update_plan', { done: [2], start: 3 }, {}))).toBe('a:completed b:completed c:in_progress')
  let tasks = planOf([], 'TaskCreate', { subject: 'x' }, { task: { id: '7' } })
  tasks = planOf(tasks, 'TaskCreate', { subject: 'y' }, { task: { id: '8' } })
  expect(states(planOf(tasks, 'TaskUpdate', { taskId: '8', status: 'in_progress' }, {}))).toBe('x:pending y:in_progress')
  expect(states(planOf(tasks, 'TaskUpdate', { taskId: '7', status: 'deleted' }, {}))).toBe('y:pending')
  // A finished list gives way to the next one.
  expect(states(planOf([{ text: 'x', status: 'completed' }], 'TaskCreate', { subject: 'z' }, undefined))).toBe('z:pending')
  expect(planOf([], 'TodoWrite', { todos: 'nonsense' }, null)).toEqual([])
})

test('the timeline and the recap count the time someone was working', async ($, on) => {
  const at = (s: number) => T0 + s * 1000
  const run = (id: string, from: number, to: number, over: Partial<Agent> = {}): Agent => ({ ...newcomer(id, at(from)), status: 'done', endedAt: at(to), ...over })
  // Two side by side, a gap, then one alone.
  const r = recapOf([run('a', 0, 10, { files: ['x', 'y'] }), run('b', 5, 20, { files: ['y'] }), run('c', 50, 60)], at(99))
  expect([r.work, r.wall, r.files.length]).toEqual([35_000, 30_000, 2])
  const log = [{ act: 'read', what: '', at: at(2) }, { act: 'search', what: '', at: at(3) }, { act: 'edit', what: '', at: at(6) }] as const
  expect(barsOf(run('a', 0, 10, { log: [...log] }), at(99)).map(b => `${b.phase} ${(b.to - b.from) / 1000}`)).toEqual(['start 2', 'look 4', 'edit 4'])
  expect(barsOf(run('a', 0, 10), at(99)).length).toBe(1)

  const { step } = engine(on)
  await spawn($, 'Map payments')
  await step($, 'a1', [edit('x.ts')])
  const ui = await $.ui.mount(pane('desktop'))
  await ui.press({ key: 'tab-timeline' })
  expect(await ui.find({ key: 'agent-a1' })).toBeUndefined()
  await ui.press({ key: 'line-a1' })
  expect(await ui.find({ key: 'detail' })).toBeDefined()
  await ui.press({ key: 'tab-crew' })
  expect(await ui.find({ key: 'agent-a1' })).toBeDefined()
  await ui.unmount()
})

test('how long an agent usually takes is learned, and kept for the next session', async ($, on) => {
  const { kept, clock } = engine(on, { store: { pace: { Explore: [60_000, 90_000], broken: 'x' } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Map payments')
  await clock.advance(70_000)
  await finish($, 'a1')
  expect(kept.pace).toEqual({ Explore: [60_000, 90_000, 70_000] })
  await spawn($, 'Map refunds')
  const ui = await $.ui.mount(pane('desktop'))
  expect((await ui.find({ key: 'agent-a2' }))?.props.label).toBe('Map refunds: Explorer · thinking · usually 1m 10s')
  await ui.unmount()
  expect(usual({ x: [1, 2] }, 'x')).toBeUndefined()
  expect(usual({}, 'constructor')).toBeUndefined()
  expect(paced({ x: Array.from({ length: 9 }, () => 1) }, 'x', 5).x).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 5])
})

test('an agent the session left running is not shown as working for ever', async ($, on) => {
  const { step } = engine(on)
  await spawn($, 'Map payments')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(pane('desktop'))
  expect((await ui.find({ key: 'agent-a1' }))?.props.label).toContain('the session closed first')
  // Its next step proves it alive.
  await step($, 'a1', [{ name: 'Grep', input: { pattern: 'x' } }])
  expect((await ui.find({ key: 'agent-a1' }))?.props.label).toContain('searching x')
  await ui.unmount()
})

test('the maestro alone goes from its tool to thinking, then rests', async ($, on) => {
  const { step, clock } = engine(on)
  await step($, undefined, [{ name: 'Bash', input: { command: 'npm test' } }])
  const ui = await $.ui.mount(pane('desktop'))
  const picture = async () => await stageOf(ui)
  expect(await picture()).toContain('running npm test')
  await step($, undefined)
  await clock.advance(6000)
  expect(await picture()).toContain('>thinking<')
  await finish($, undefined)
  expect(await picture()).toContain('class="still"')
  await ui.unmount()
})

test('less motion asked for: the pictures stand still', async ($, on) => {
  engine(on, { settings: { prefersReducedMotion: true } })
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('desktop'))
  const moving = (await ui.findAll({ type: 'Svg' })).map(svg => String(svg.props.source)).filter(svg => svg.includes('@keyframes'))
  expect(moving.length).toBeGreaterThan(0)
  for (const svg of moving) expect(svg).toContain('*{animation:none!important}')
  await ui.unmount()
})

test('the options: language, opening by itself, one notification a job', { options: { language: 'pt', autoOpen: 'off', notify: 'on', reports: 'off' } }, async ($, on) => {
  const { seen } = engine(on)
  await spawn($, 'Mapear pagamentos')
  await spawn($, 'Revisar')
  expect(seen.opened).toEqual([])
  expect(seen.prompts).toEqual(['Do it', 'Do it'])
  const ui = await $.ui.mount(pane('desktop'))
  expect(await ui.find({ type: 'Text', text: /2 trabalhando/ })).toBeDefined()
  await finish($, 'a1')
  expect(seen.notes).toEqual([])
  await finish($, 'a2')
  expect(seen.notes).toEqual(['2 agentes fizeram 0s de trabalho em 0s'])
  await ui.unmount()
})

test('the language follows the settings when the option is left on auto', async ($, on) => {
  engine(on, { settings: { language: 'Español' } })
  const ui = await $.ui.mount(pane('desktop'))
  expect(await ui.find({ type: 'Text', text: /Escenario libre/ })).toBeDefined()
  await ui.unmount()
  expect(['pt-BR', 'pt_BR.UTF-8', 'Português', 'brazilian portuguese', 'english', 'es-MX', 'French', 'auto', '', undefined, 'esperanto', 'end'].map(langOf)).toEqual(['pt', 'pt', 'pt', 'pt', 'en', 'es', undefined, undefined, undefined, undefined, undefined, undefined])
})

test('the command opens the pane, and with "demo" fills it to an empty stage again', async ($, on) => {
  const { seen, clock } = engine(on)
  const ui = await $.ui.mount(pane('desktop'))
  await $.command.run({ command: 'studio', args: '' } as never)
  expect(await ui.find({ key: 'demo' })).toBeDefined()
  await $.command.run({ command: 'studio', args: ' demo ' } as never)
  expect(seen.opened).toEqual(['studio', 'studio'])
  await clock.advance(20_000)
  expect(await ui.find({ key: 'agent-demo-5' })).toBeDefined()
  expect(await ui.find({ key: 'agent-demo-6' })).toBeUndefined()
  // The pilot raises its hand, and following the action goes to it.
  await clock.advance(3000)
  expect(await ui.find({ key: 'alert-demo-5' })).toBeDefined()
  await ui.press({ key: 'follow' })
  expect(await ui.find({ key: 'touch-demo-5' })).toBeUndefined()
  await ui.press({ key: 'follow' })
  expect(await ui.find({ key: 'touch-demo-5' })).toBeDefined()
  await ui.press({ key: 'agent-demo-1' })
  expect(await ui.find({ key: 'talk' })).toBeUndefined()
  await clock.advance(DEMO_MS)
  expect(await ui.find({ key: 'demo' })).toBeDefined()
  await ui.unmount()
})

// Whatever has no end, or is 3D, has the app paint the whole picture for every frame of the screen. Steps of a class do not.
const isCheap = (svg: string): boolean => !/foreignObject|infinite|perspective|preserve-3d|<mask|<animate(?! attributeName="class" calcMode="discrete")/.test(svg)

test('the stage moves for whoever looks, and goes in poses the rest of the time', async ($, on) => {
  const { clock } = engine(on)
  await spawn($, 'Map payments')
  await spawn($, 'Map refunds')
  const ui = await $.ui.mount(pane('desktop'))
  const pictures = async (seconds: number) => {
    const seen = new Set<string>()
    for (let s = 0; s < seconds; s++) {
      seen.add(await stageOf(ui))
      await clock.advance(1000)
    }
    return [...seen]
  }
  // The camera goes round once as the studio opens.
  const [tour = '', ...others] = await pictures(ORBIT_MS / 1000)
  expect(others).toEqual([])
  expect(tour).toContain('foreignObject')
  // From then on one picture in poses, however long it is left open.
  const rest = await pictures(40)
  expect(rest.map(isCheap)).toEqual([true])
  expect(rest[0]).toContain('<animate ')
  // An island pointed at moves, for a while: a pointer left lying there watches nothing.
  await point(ui, 'enter', 'a1')
  expect(await stageOf(ui)).toContain('class="live"')
  expect(await stageOf(ui)).not.toContain('foreignObject')
  await clock.advance(ORBIT_MS + 1000)
  expect(isCheap(await stageOf(ui))).toBe(true)
  expect(await stageOf(ui)).toContain('class="sign"')
  await point(ui, 'leave', 'a1')
  await clock.advance(6000)
  // And so does one that is picked.
  await ui.press({ key: 'agent-a2' })
  expect(await stageOf(ui)).toContain('class="live"')
  await clock.advance(ORBIT_MS + 1000)
  expect(isCheap(await stageOf(ui))).toBe(true)
  // Nobody at work: nothing moves at all.
  await finish($, 'a1')
  await finish($, 'a2')
  await clock.advance(6000)
  expect(isCheap(await stageOf(ui))).toBe(true)
  expect(await stageOf(ui)).not.toContain('<animate ')
  // The small ones stand still whatever happens.
  const small = (await ui.findAll({ type: 'Svg' })).map(svg => String(svg.props.source)).filter(svg => !svg.includes('id="sky"'))
  expect(small.length).toBeGreaterThan(0)
  for (const svg of small) expect(/animation|<animate|foreignObject/.test(svg)).toBe(false)
  await ui.unmount()
})

test('left open, the pane is drawn every 5 seconds, and at once for news', async ($, on) => {
  const { clock, step } = engine(on)
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('desktop'))
  const time = async () => String((await ui.find({ key: 'agent-a1' }))?.props.label) + JSON.stringify((await ui.findAll({ type: 'Text' })).map(text => text.children))
  await clock.advance(20_000)
  const seen = new Set<string>()
  for (let s = 0; s < 20; s++) {
    await clock.advance(1000)
    seen.add(await time())
  }
  expect(seen.size).toBeGreaterThan(2)
  expect(seen.size).toBeLessThan(6)
  await step($, 'a1', [{ name: 'Grep', input: { pattern: 'x' } }])
  expect(await time()).toContain('searching x')
  await ui.unmount()
})

test('the app takes a picture with other words for another one, and starts it over: both change together', async ($, on) => {
  const { clock, step } = engine(on)
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('desktop'))
  const words = new Map<string, Set<unknown>>()
  for (let s = 0; s < 30; s++) {
    await step($, 'a1', [{ name: 'Grep', input: { pattern: `x${s}` } }])
    const { source, alt } = (await ui.findAll({ type: 'Svg' })).find(svg => String(svg.props.source).includes('id="sky"'))?.props ?? {}
    words.set(String(source), (words.get(String(source)) ?? new Set()).add(alt))
    await clock.advance(1000)
  }
  expect([...words.values()].map(alts => alts.size)).toEqual([...words].map(() => 1))
  // Neither falls behind what the agent does by more than a few seconds.
  expect(words.size).toBeGreaterThan(5)
  await ui.unmount()
})

test('an island is built once, however many pictures it is in', () => {
  const { set } = STUDIO
  let built = 0
  STUDIO.set = (costume, accent) => (built++, set(costume, accent))
  try {
    const { overview } = layout(1, 400, 380)
    const draw = (at: number, motion: Motion) =>
      scene({ world: 'studio', w: 400, h: 380, at, actors: [{ id: 'a', costume: 'pilot', title: 'Fly', status: 'running', bornAt: 0 }], maestro: { ratio: 0 }, isLive: true, motion, openedAt: 0, isCalm: false, camera: { from: overview, to: overview, movedAt: 0 } })
    for (const motion of ['tour', 'near', 'far'] as const) draw(1000, motion)
    const first = built
    for (const motion of ['tour', 'near', 'far', 'still'] as const) draw(2000, motion)
    expect(built).toBe(first)
  } finally {
    STUDIO.set = set
  }
  // Kept flat, an island is flattened once more with the rest of the picture, which must leave it alone.
  for (const world of ['studio', 'space'] as const) {
    for (const costume of ['maestro', 'astronaut', 'explorer', 'dev', 'engineer', 'detective', 'cook', 'pilot', 'ghost'] as const) {
      for (const form of ['flat', 'posed'] as const) expect(flatten(islandOf(world, costume, form))).toBe(islandOf(world, costume, form))
    }
  }
})

test('without 3D every face lands where the camera at rest sees it', () => {
  const flat = flatten(group(10, 4, -6, solid([[1, 2, 3, 4, 5, 6, '#D97757']])))
  const [, gx = 0, gy = 0] = (/translate\(([-\d.]+) ([-\d.]+)\)/.exec(flat) ?? []).map(Number)
  const drawn = [...flat.matchAll(/M([-\d.]+) ([-\d.]+)l([-\d. ]+)z/g)].map(([, x, y, steps = '']) => {
    const d = steps.split(' ').map(Number)
    let [px, py] = [Number(x) + gx, Number(y) + gy]
    return [[px, py], ...[0, 2, 4].map(i => [(px += d[i] ?? 0), (py += d[i + 1] ?? 0)])]
  })
  const at = (x: number, y: number, z: number) => project(10 + x, 4 + y, -6 + z, YAW.rest)
  const faces = [
    [at(1, 7, 9), at(5, 7, 9), at(5, 2, 9), at(1, 2, 9)],
    [at(5, 7, 9), at(5, 7, 3), at(5, 2, 3), at(5, 2, 9)],
    [at(1, 7, 3), at(5, 7, 3), at(5, 7, 9), at(1, 7, 9)],
  ]
  expect(drawn.length).toBe(3)
  faces.flat(2).forEach((v, i) => expect(Math.abs((drawn.flat(2)[i] ?? NaN) - v)).toBeLessThan(0.05))
})

test('without 3D an island still waiting is a dashed outline, however many wait and however much moves', () => {
  for (const waiting of [1, 3]) {
    const actors = Array.from({ length: waiting }, (_, i): Actor => ({ id: `${i}`, costume: 'cook', title: 'Later', status: 'planned', bornAt: 0 }))
    const { overview } = layout(waiting, 900, 620)
    const drawn = (motion: Motion) => scene({ world: 'studio', w: 900, h: 620, at: T0, actors, maestro: { ratio: 0 }, isLive: true, motion, openedAt: T0, isCalm: false, camera: { from: overview, to: overview, movedAt: T0 } })
    // In 3D the outline is another rule, and that picture has no room for one it does not use.
    expect(drawn('tour')).not.toContain('.ghost{')
    for (const motion of ['near', 'far', 'still'] as const) {
      const svg = drawn(motion)
      const ghosts = svg.match(/<g class="ghost">.*?<\/g>/g) ?? []
      expect(ghosts.length).toBe(waiting)
      // The outline comes down from the group: a color of its own, or a shape kept elsewhere, would not take it.
      expect(ghosts.filter(ghost => !ghost.includes('<path') || /<use|fill="#/.test(ghost))).toEqual([])
      expect(/\.ghost\{[^}]*stroke-dasharray/.test(svg)).toBe(true)
    }
  }
})

test('more agents than islands are still counted', async ($, on) => {
  engine(on)
  for (let i = 0; i < 15; i++) await spawn($, `Task ${i}`)
  for (const surface of ['desktop', 'mobile', 'terminal'] as const) {
    const ui = await $.ui.mount(pane(surface))
    expect(await ui.find({ type: 'Text', text: /15 working/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /3 more off stage/ })).toBeDefined()
    await ui.unmount()
  }
})

for (const surface of ['terminal', 'vscode', 'mobile'] as const) {
  test(`${surface}: the same news, with what it can draw`, async ($, on) => {
    engine(on)
    await spawn($, 'Map payments')
    const ui = await $.ui.mount(pane(surface))
    expect(await ui.find({ type: 'Text', text: surface === 'terminal' ? /Map payments · Explorer · thinking/ : /Explorer · thinking/ })).toBeDefined()
    expect((await ui.find({ type: 'Svg' } as never)) !== undefined).toBe(surface === 'vscode')
    expect(await ui.find({ key: 'touch-a1' })).toBeUndefined()
    await ui.unmount()
  })
}

test("another plugin's state is read only as far as it has the shape known here", () => {
  expect(flowOf({ total: 'x', tasks: [null, 3, { title: 'A', tier: 'heavy' }, { tier: 'light' }] })).toEqual({ total: 1, isFinished: false, tasks: [{ title: 'A', tier: 'heavy' }] })
  expect([flowOf(null), flowOf({}), flowOf('x')]).toEqual([null, null, null])
  expect(runsOf([{ agentId: 'a', stepDone: 2, stepTotal: 5 }, { agentId: 'b' }, null])).toEqual([{ agentId: 'a', done: 2, total: 5 }])
  expect(runsOf({})).toEqual([])
})

test('away from the pointer everything that moves still does, 20 times a second', () => {
  const costumes: Costume[] = ['explorer', 'cook', 'detective', 'engineer', 'astronaut', 'pilot', 'dev']
  const actors = costumes.map((costume, i): Actor => ({ id: `${i}`, costume, title: costume, status: 'running', bornAt: 0, chip: { icon: i ? 'think' : 'alert', text: 'x' } }))
  const { overview } = layout(actors.length, 900, 620)
  for (const world of ['studio', 'space'] as const) {
    const shot = { world, w: 900, h: 620, at: T0, actors, maestro: { ratio: 0.5 }, isLive: true, openedAt: 0, isCalm: false, camera: { from: overview, to: overview, movedAt: 0 }, light: { id: '1', at: T0, from: new Map() } }
    const [near, far] = [scene({ ...shot, motion: 'near' }), scene({ ...shot, motion: 'far' })]
    const drawn = new Set([...far.matchAll(/class="([^"]+)"/g)].flatMap(found => (found[1] ?? '').split(' ')))
    // `deep` only goes with the camera, and `sway` and `ripple` have their poses by turn.
    const loops = [...near.matchAll(/([^{}]+)\{[^{}]*infinite/g)].flatMap(found => (found[1] ?? '').split(',')).map(who => who.trim().split('.').pop() ?? '')
      .filter(who => drawn.has(who)).map(who => ({ sway: 'w1', ripple: 'r1', type: 'y1', step: 's1', steam: 'm1' })[who] ?? who)
    expect(loops.length).toBeGreaterThan(20)
    expect(loops.filter(who => !new RegExp(`\\.${who}\\{(translate|scale|rotate|transform|opacity|stroke)`).test(far) && !new RegExp(`\\.${who}[,{]`).test(far.slice(far.indexOf('.q0'))))).toEqual([])
    // A pose does not reach into a copy made by <use>: what moves is written in place.
    expect(far.slice(far.indexOf('<defs>'), far.indexOf('</defs>'))).not.toMatch(/class="(?!shade|ring)/)
    const clocks = [...far.matchAll(/values="([^"]+)" dur="(\d+)ms"/g)].map(([, names = '', ms]) => Number(ms) / names.split(';').length)
    expect(clocks.sort((a, b) => a - b)).toEqual([50, 100, 200])
  }
})

for (const world of ['studio', 'space'] as const) test(`the fullest stage of the ${world} world fits the image limit`, () => {
  const costumes: Costume[] = ['explorer', 'cook', 'detective', 'engineer', 'astronaut', 'pilot', 'dev']
  const crew = (isDone: (i: number) => boolean) => Array.from({ length: MAX_ISLANDS }, (_, i): Actor => ({
    id: `${i}`,
    // The mix is the person's to choose; the explorer's island is the heaviest.
    costume: costumes[i] ?? 'explorer',
    title: '<Review & adjust "all">'.repeat(3),
    status: isDone(i) ? 'done' : 'running',
    chip: { icon: i % 2 ? 'web' : 'alert', text: 'running "a" "b" "c" "d" "e" "f"' },
    progress: 0.5,
    // Each called by the one before: the light runs along every cable to the last.
    parent: `${i - 1}`,
    bornAt: T0 - 500,
    ...(isDone(i) && { endedAt: T0 - 500 }),
  }))
  const actors = crew(i => i % 7 === 5)
  // Everybody done at once, each under its confetti.
  const party = crew(() => true)
  const { overview, spots } = layout(12, 900, 620)
  const was = new Map(actors.map((a, i) => [a.id, spots[(i + 5) % 12] ?? { x: 0, z: 0 }]))
  const shot = { world, w: 900, h: 620, at: T0, actors, maestro: { chip: { icon: 'agent' as const, text: 'delegating' }, ratio: 0.5 }, isLive: true, motion: 'tour' as Motion, openedAt: T0, isCalm: false, camera: { from: overview, to: overview, movedAt: T0 }, was }
  const light = { id: '11', at: T0, from: posesAt(actors, { id: '5', at: 0, from: new Map() }, T0) }
  const sign = { line: Array.from({ length: 6 }, () => ({ name: '<Review & adjust "all">'.repeat(3), color: '#E8A33D' })), note: 'Detective' }
  for (const [motion, svg] of (['tour', 'near', 'far', 'still'] as const).flatMap(motion => [actors, party].flatMap(actors => [[motion, scene({ ...shot, actors, motion })], [motion, scene({ ...shot, actors, motion, light, sign })]] as const))) {
    if (motion === 'far' || motion === 'still') expect(isCheap(svg)).toBe(true)
    expect(svg.length).toBeLessThan(131_072)
    // The picture is XML: one stray bracket in its style and the whole stage is gone.
    expect(svg.slice(svg.indexOf('<style>') + 7, svg.indexOf('</style>'))).not.toContain('<')
    // A world's own motion that took a name already in use would replace it.
    const moves = [...svg.matchAll(/@keyframes ([\w-]+)/g)].map(found => found[1])
    expect(moves).toEqual([...new Set(moves)])
    expect(/NaN|undefined|\[object/.test(svg)).toBe(false)
    // Tags close in the order they open, in 3D and flattened.
    const open: string[] = []
    for (const [, end, tag = '', alone] of svg.matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) if (end) expect(open.pop()).toBe(tag); else if (!alone) open.push(tag)
    expect(open).toEqual([])
  }
  // While the camera moves closer the labels are scaled against it all the way, so they never shrink or swell.
  const near = closeUp(spots[1] ?? { x: 0, z: 0 }, 900, 620)
  const flight = scene({ ...shot, camera: { from: overview, to: near, movedAt: T0 } })
  const scales = [...flight.matchAll(/even\{(?:from\{)?transform:scale\(([\d.]+)\)/g)].map(found => Number(found[1]))
  expect(scales).toEqual([near, overview].map(({ zoom }) => Math.round(1e4 / zoom) / 1e4))
  expect(flight).toContain('<g class="even"><g class="chip')
  // A narrow panel keeps the end of the chain, in names one can read.
  const long = ['Maestro', 'Check the report', 'Read the gateway', 'Write its tests', 'Run its tests'].map(name => ({ name, color: '#E8A33D' }))
  const said = (w: number) => [...(scene({ ...shot, w, light, sign: { line: long, note: '' } }).split('class="sign"')[1] ?? '').matchAll(/<text[^>]*>([^<]+)</g)].map(found => found[1])
  expect(said(900)).toEqual(long.map(one => one.name))
  expect(said(320)).toEqual(['…', 'Write its tests', 'Run its tests'])
})

test('a world and a costume are chosen in the pane, seen at once, and kept for every session', async ($, on) => {
  const { kept, clock } = engine(on)
  // There to be chosen before the first agent ever comes, and only where there is a stage to see it on.
  const early = await $.ui.mount(pane('desktop'))
  await early.press({ key: 'tab-look' })
  expect(await early.find({ key: 'world-space' })).toBeDefined()
  const phone = await $.ui.mount(pane('mobile'))
  expect([await phone.find({ key: 'world-space' }), await phone.find({ key: 'tab-look' })]).toEqual([undefined, undefined])
  await phone.unmount()
  await early.press({ key: 'tab-look' })
  await early.unmount()
  await spawn($, 'Map payments', 'shop:Explore')
  await spawn($, 'Map refunds')
  await spawn($, 'Review the diff', 'reviewer')
  const ui = await $.ui.mount(pane('desktop'))
  const shown = async () => {
    const { source, alt } = (await ui.findAll({ type: 'Svg' })).find(svg => String(svg.props.source).includes('id="sky"'))?.props ?? {}
    return { isSpace: String(source).includes('id="giant"'), alt: String(alt) }
  }
  // Nobody at work, so nothing else would have it drawn again.
  for (const id of ['a1', 'a2', 'a3']) await finish($, id)
  await clock.advance(200_000)
  expect(await shown()).toMatchObject({ isSpace: false })
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'world-space' })
  expect(await shown()).toEqual({ isSpace: true, alt: '3D stage: Map payments, Mars explorer · done; Map refunds, Mars explorer · done; Review the diff, Astronomer · done' })
  // One pick dresses every agent of the type, whichever plugin it comes from.
  await ui.press({ key: 'dress-explore' })
  await ui.press({ key: 'wear-astronaut' })
  expect((await shown()).alt).toBe('3D stage: Map payments, Astronaut · done; Map refunds, Astronaut · done; Review the diff, Astronomer · done')
  expect(kept.taste).toEqual({ world: 'space', motion: 'auto', costumes: { explore: 'astronaut' } })
  // The same from an agent's details, and back to the studio's own choice.
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'agent-a2' })
  await ui.press({ key: 'wear-auto' })
  expect((await shown()).alt).toContain('Map refunds, Mars explorer')
  expect(kept.taste).toEqual({ world: 'space', motion: 'auto', costumes: {} })
  await ui.unmount()
})

test('what was chosen in another session is there from the start, except what makes no sense here', async ($, on) => {
  engine(on, { store: { taste: { world: 'space', motion: 'always', costumes: { explore: 'pilot', plan: 'maestro', review: 'wizard', x: 3 } } } })
  await $.session.start({ cwd: '/work/shop', source: 'startup' } as never)
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('terminal'))
  expect(await ui.find({ type: 'Text', text: /Map payments · Rocket pilot/ })).toBeDefined()
  await ui.unmount()
  expect(tasteOf({ world: 'space', motion: 'always', costumes: { explore: 'pilot', plan: 'maestro', review: 'wizard', x: 3 } })).toEqual({ world: 'space', motion: 'always', costumes: { explore: 'pilot' } })
  for (const junk of [undefined, null, 'space', { world: 'moon', motion: 1, costumes: [] }]) expect(tasteOf(junk)).toEqual({ world: 'studio', motion: 'auto', costumes: {} })
  expect(costumeOf('constructor', '', {})).toBe('dev')
})

test('the camera goes round again for each new job, and without a rest for who wants it so', async ($, on) => {
  const { clock } = engine(on)
  const is3D = async () => (await stageOf(ui)).includes('foreignObject')
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(pane('desktop'))
  await clock.advance(ORBIT_MS + 1000)
  expect(await is3D()).toBe(false)
  // One more of the same job is no new job.
  await spawn($, 'Map refunds')
  expect(await is3D()).toBe(false)
  await finish($, 'a1')
  await finish($, 'a2')
  // Nor is one called right after the others ended: agents called one by one would have it spin all day.
  await clock.advance(6000)
  await spawn($, 'Fix the tests')
  expect(await is3D()).toBe(false)
  await finish($, 'a3')
  await clock.advance(200_000)
  await spawn($, 'Write the docs')
  expect(await is3D()).toBe(true)
  await clock.advance(ORBIT_MS + 1000)
  expect(await is3D()).toBe(false)
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'motion-always' })
  for (let s = 0; s < 40; s++) {
    expect(await is3D()).toBe(true)
    await clock.advance(1000)
  }
  await ui.press({ key: 'motion-auto' })
  await clock.advance(ORBIT_MS + 1000)
  expect(await is3D()).toBe(false)
  await ui.unmount()
})

test('everyone running is on stage before anyone finished, and the plan fills what is left', () => {
  const agent = (id: number, status: 'running' | 'done'): Agent => ({ ...newcomer(`${id}`, id), type: 'Explore', title: `T${id}`, status, ...(status === 'done' && { endedAt: id }) })
  const many = Array.from({ length: 20 }, (_, i) => agent(i, i < 3 ? 'running' : 'done'))
  const flow = { total: 2, isFinished: false, tasks: [{ title: 't1', tier: 'light' }, { title: 'New', tier: 'heavy' }] }
  expect(castOf(many, flow, [], [], en).map(a => a.id)).toEqual(['0', '1', '2', '11', '12', '13', '14', '15', '16', '17', '18', '19'])
  // "t1" is already under way, whatever its case.
  expect(castOf(many.slice(0, 3), flow, [], [], en).map(a => [a.id, a.costume])).toEqual([['0', 'explorer'], ['1', 'explorer'], ['2', 'explorer'], ['plan:New', 'detective']])
  expect(starOf(many.slice(0, 1), [], 0)).toBeUndefined()
  expect(new Set([0, 1, 2, 3].map(i => starOf(many, [], i * 9000))).size).toBe(3)
})

test('who wears what, and how a call is told', () => {
  expect(['savvy-flow:savvy-fable', 'savvy-flow:savvy-light', 'Explore', 'verificador', 'savvy-constructor', 'claude'].map(type => costumeOf(type, ''))).toEqual(['astronaut', 'pilot', 'explorer', 'detective', 'dev', 'dev'])
  expect(stepOf({ name: 'Bash', input: { command: 'cd "C:/a b" && rtk npm test\nls' } })).toEqual({ act: 'run', what: 'npm test' })
  expect(stepOf({ name: 'WebFetch', input: { url: 'https://docs.rs/x?y' } })).toEqual({ act: 'web', what: 'docs.rs' })
  expect(stepOf({ name: 'mcp__github__get_file', input: null })).toEqual({ act: 'tool', what: 'get file' })
  expect(stepOf({ name: 'Read', input: { file_path: 3 } })).toEqual({ act: 'read', what: '' })
})

test('the demo never draws a broken frame, in any language', () => {
  for (const lang of ['en', 'pt', 'es'] as Lang[]) {
    for (let ms = 0; ms <= DEMO_MS; ms += 1700) {
      const { agents, flow, runs } = demo(T0, T0 + ms, lang)
      const actors = castOf(agents, flow, runs, [], WORDS[lang])
      expect(actors.length).toBe(7)
      expect(actors.every(a => a.progress === undefined || (a.progress >= 0 && a.progress <= 1))).toBe(true)
    }
  }
})

test('with the studio out of sight, a line above the prompt tells how it goes', async ($, on) => {
  const { seen, step, clock } = engine(on)
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }) as never)
  const ui = await $.ui.mount(band())
  const says = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
  // Nobody at work: nothing to say.
  seen.isPlaced = false
  expect(await ui.find({ key: 'band-open' })).toBeUndefined()

  await spawn($, 'Map payments')
  await spawn($, 'Fix the deploy', 'general-purpose')
  expect(await says(/^2 working/)).toBe(true)
  await finish($, 'a1')
  expect(await says(/^1 working · 1 done/)).toBe(true)

  // Whoever needs the person comes first.
  await step($, 'a2', [{ name: 'Bash', input: { command: 'npm run deploy' } }])
  await $.tool.check({ tool: 'Bash', input: {}, tool_use_id: 'b', agentId: 'a2' } as never)
  await $.session.state({ status: 'waiting' } as never)
  expect(await says(/Fix the deploy is waiting for your permission/)).toBe(true)
  await $.session.state({ status: 'busy' } as never)
  expect(await says(/waiting for your permission/)).toBe(false)

  await ui.press({ key: 'band-open' })
  expect(seen.opened).toEqual(['studio', 'studio'])

  // Hidden, it stays so until there is news: the end of the job.
  await clock.advance(1000)
  await ui.press({ key: 'band-hide' })
  expect(await ui.find({ key: 'band-open' })).toBeUndefined()
  await clock.advance(5000)
  await finish($, 'a2', 'error')
  expect(await says(/2 agents did 6s of work/)).toBe(true)
  // And it does not stay for ever.
  await clock.advance(90_000)
  expect(await ui.find({ key: 'band-open' })).toBeUndefined()
  await ui.unmount()
})

test('the line gives way to the studio, to a survey and to the option', async ($, on) => {
  const { seen } = engine(on)
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }) as never)
  await spawn($, 'Map payments')
  const isDrawn = async (site: ReturnType<typeof band>) => {
    const ui = await $.ui.mount(site)
    const open = await ui.find({ key: 'band-open' })
    await ui.unmount()
    return open !== undefined
  }
  expect(await isDrawn(band())).toBe(false)
  seen.isPlaced = false
  for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) expect(await isDrawn(band(surface))).toBe(true)
  // Where no face is drawn, none leaves its gap.
  const ui = await $.ui.mount(band('terminal'))
  expect(JSON.stringify(await ui.drawn())).not.toContain('"gap":"xs"')
  await ui.unmount()
  expect(await isDrawn(band('desktop', true))).toBe(false)
})

test('the line can be turned off', { options: { band: 'off' } }, async ($, on) => {
  const { seen } = engine(on)
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }) as never)
  seen.isPlaced = false
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(band())
  expect(await ui.find({ key: 'band-open' })).toBeUndefined()
  await ui.unmount()
})

test('a finished job can be looked at again, in its own project only', async ($, on) => {
  const old = { project: '/work/other', startedAt: 5, agents: [{ id: 'z', title: 'Secret plan', type: 'Explore', status: 'done', startedAt: 5, endedAt: 9, written: 0, files: [], log: [] }] }
  // What another version, or a hand, left there is passed over.
  const { seen, kept, step, clock } = engine(on, { store: { jobs: [old, null, { project: 3 }, { project: '/work/shop', startedAt: 1, agents: [{ id: 'q' }] }] } })
  // A worktree has a folder of its own and shares its repository's history.
  seen.root = '/work/shop/.claude/worktrees/one'
  seen.repo = '/work/shop'
  await $.session.start({ cwd: seen.root } as never)
  const ui = await $.ui.mount(pane('desktop'))
  expect(await ui.find({ key: 'tab-history' })).toBeUndefined()

  await spawn($, 'Map payments')
  await step($, 'a1', [{ name: 'Bash', input: { command: 'deploy --token abc' } }, edit('C:/work/shop/pay.ts')])
  await $.tool.call({ tool: 'Edit', file_path: 'C:/work/shop/pay.ts', tool_use_id: 'e', agentId: 'a1' } as never)
  await clock.advance(6000)
  await finish($, 'a1')
  // The job was not over after all: it stays one job.
  await spawn($, 'Fix refunds')
  await clock.advance(2000)
  await finish($, 'a2', 'error')
  const saved = kept.jobs as { project: string; agents: unknown[] }[]
  expect(saved.map(j => [j.project, j.agents.length])).toEqual([['/work/shop', 2], ['/work/other', 1]])
  // No command, prompt, answer or folder goes to the disk.
  expect(JSON.stringify(saved)).not.toMatch(/abc|Do it|Found three|C:/)

  await clock.advance(400_000)
  await spawn($, 'Another job')
  await ui.press({ key: 'tab-history' })
  expect(JSON.stringify(await ui.drawn())).not.toContain('Secret plan')
  await ui.press({ key: `job-${T0}` })
  expect(await ui.find({ key: 'agent-a1' })).toBeDefined()
  expect((await ui.find({ key: 'agent-a2' }))?.props.label).toBe('Fix refunds: Explorer · API error or context limit')
  expect(await ui.find({ type: 'Text', text: /2 agents did 8s of work in 8s/ })).toBeDefined()
  await ui.press({ key: 'agent-a1' })
  expect(await ui.find({ key: 'talk' })).toBeUndefined()
  await ui.press({ key: 'all' })
  await ui.press({ key: 'back' })
  expect(await ui.find({ key: 'agent-a1' })).toBeUndefined()
  expect(await ui.find({ key: 'agent-a3' })).toBeDefined()

  // A new agent brings the present back.
  await ui.press({ key: 'tab-history' })
  await ui.press({ key: `job-${T0}` })
  await spawn($, 'One more')
  expect(await ui.find({ key: 'agent-a4' })).toBeDefined()

  await ui.press({ key: 'tab-history' })
  await ui.press({ key: 'clear-history' })
  expect(await ui.find({ key: 'tab-history' })).toBeUndefined()
  expect((kept.jobs as { project: string }[]).map(j => j.project)).toEqual(['/work/other'])
  await ui.unmount()
})

test('the history keeps the last jobs of each project', () => {
  const job = (project: string, n: number) => jobOf(project, [{ ...newcomer(`${project}${n}`, n), status: 'done', endedAt: n + 1 }])
  let all = [job('b', 0)]
  for (let n = 1; n <= 30; n++) all = filed(all, job('a', n))
  expect(all.filter(j => j.project === 'a').length).toBe(12)
  expect(all[0]?.startedAt).toBe(30)
  expect(all.filter(j => j.project === 'b').length).toBe(1)
  expect(jobsOf(JSON.parse(JSON.stringify(all))).length).toBe(13)
  expect(jobsOf('nonsense')).toEqual([])
})

test('a history that cannot be written does not cost the agent its end', async ($, on) => {
  engine(on)
  on('store.set', { key: 'jobs' } as never, () => { throw new Error('full') })
  await spawn($, 'Map payments')
  await finish($, 'a1')
  const ui = await $.ui.mount(pane('desktop'))
  expect((await ui.find({ key: 'agent-a1' }))?.props.label).toContain('done')
  await ui.unmount()
})

test('one that stopped says why and where, and a full context stands out', async ($, on) => {
  const { step, clock } = engine(on)
  await spawn($, 'Map payments')
  await spawn($, 'Review the diff', 'reviewer')
  await step($, 'a1', [{ name: 'Read', input: { file_path: 'pay.ts' } }])
  const ui = await $.ui.mount(pane('desktop'))
  expect((await ui.find({ type: 'Text', text: /^5% of context$/ }))?.props.dimColor).toBe(true)
  await step($, 'a1', [{ name: 'Read', input: { file_path: 'pay.ts' } }], 160_000)
  expect((await ui.find({ type: 'Text', text: /^85% of context$/ }))?.props.dimColor).toBeUndefined()
  await finish($, 'a1', 'error')
  await ui.press({ key: 'agent-a1' })
  expect(await ui.find({ type: 'Text', text: /^API error or context limit · Last step: reading pay\.ts$/ })).toBeDefined()
  await finish($, 'a2')
  await ui.unmount()

  // Alone for a moment, an agent shows its details unasked; the camera stays where it was.
  await clock.advance(400_000)
  await spawn($, 'Alone')
  const next = await $.ui.mount(pane('desktop'))
  expect(await next.find({ key: 'detail' })).toBeUndefined()
  await clock.advance(4000)
  expect(await next.find({ key: 'detail' })).toBeDefined()
  expect(await next.find({ key: 'touch-a3' })).toBeDefined()
  await spawn($, 'Company')
  expect(await next.find({ key: 'detail' })).toBeUndefined()
  await next.unmount()
})

test('the line takes over a moment after the studio closes', async ($, on) => {
  const { seen, clock } = engine(on)
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }) as never)
  await spawn($, 'Map payments')
  const ui = await $.ui.mount(band())
  await clock.advance(2000)
  expect(await ui.find({ key: 'band-open' })).toBeUndefined()
  seen.isPlaced = false
  await clock.advance(1000)
  expect(await ui.find({ key: 'band-open' })).toBeDefined()
  await ui.unmount()
})

test('in a narrow window the line keeps who needs the person, not the count', async ($, on) => {
  const { seen } = engine(on)
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Box', children: [] }) as never)
  seen.isPlaced = false
  await spawn($, 'Map payments')
  await $.tool.check({ tool: 'Bash', input: {}, tool_use_id: 'b', agentId: 'a1' } as never)
  await $.session.state({ status: 'waiting' } as never)
  for (const [columns, isCounted] of [[60, false], [120, true]] as const) {
    const ui = await $.ui.mount(band('desktop', false, columns))
    expect(await ui.find({ type: 'Text', text: /Map payments/ })).toBeDefined()
    expect((await ui.find({ type: 'Text', text: /1 working/ })) !== undefined).toBe(isCounted)
    await ui.unmount()
  }
})

type Area = { id: string; x: number; y: number; w: number; h: number }
/** Where each press lands, in pixels. */
const areas = (hit: Hit, x: number, y: number, w: number, h: number): Area[] => {
  if (hit.id !== undefined) return [{ id: hit.id, x, y, w, h }]
  let edge = 0
  return (hit.parts ?? []).flatMap(part => {
    const from = edge
    edge += part.size
    return hit.isDown ? areas(part, x, y + (h * from) / 100, w, (h * part.size) / 100) : areas(part, x + (w * from) / 100, y, (w * part.size) / 100, h)
  })
}

test('what lights up under the pointer is centred on the island, wherever the camera has swung', () => {
  for (let n = 1; n <= MAX_ISLANDS + 1; n++) {
    for (const [w, h] of [[240, 280], [472, 448], [745, 620], [900, 620]] as const) {
      for (const yaw of [YAW.min, 40, YAW.rest, 50, YAW.max]) {
        const ids = Array.from({ length: n }, (_, i) => `${i}`)
        const { spots, overview: c } = layout(n - 1, w, h)
        const found = areas(hits(ids, w, h, yaw), 0, 0, w, h)
        expect(found.map(a => a.id).sort()).toEqual([...ids].sort())
        for (const a of found) {
          const spot = spots[Number(a.id)] ?? { x: 0, z: 0 }
          const [sx, sy] = project(spot.x - c.x, a.id === '0' ? MIDDLE.maestro : MIDDLE.agent, spot.z - c.z, yaw)
          expect(Math.abs(a.x + a.w / 2 - (w / 2 + sx * c.zoom))).toBeLessThan(1)
          expect(Math.abs(a.y + a.h / 2 - (h / 2 + (sy + c.lift) * c.zoom))).toBeLessThan(1)
          // Never a sliver: a third of the island's 60 units, or more.
          expect(Math.min(a.w, a.h) / c.zoom).toBeGreaterThan(20)
          expect(a.x > -1 && a.y > -1 && a.x + a.w < w + 1 && a.y + a.h < h + 1).toBe(true)
        }
        const isApart = (a: Area, b: Area): boolean => a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01
        expect(found.every((a, i) => found.slice(i + 1).every(b => isApart(a, b)))).toBe(true)
      }
    }
  }
})

test('the presses follow the camera while it swings, and rest with it', async ($, on) => {
  expect([0, 0.25, 0.5, 0.75, 1, 9].map(part => Math.round(yawAt(part * ORBIT_MS)))).toEqual([YAW.rest, YAW.max, YAW.rest, YAW.min, YAW.rest, YAW.rest])
  const { clock } = engine(on)
  for (let n = 1; n <= MAX_ISLANDS; n++) await spawn($, `Task ${n}`)
  const ui = await $.ui.mount(pane('desktop'))
  // Where the presses are, without the handles each drawing gives them.
  const cover = async () => {
    const [, over] = (await ui.find({ key: 'stage' }))?.children ?? []
    return JSON.stringify(over, (key, value) => (key === 'press' ? undefined : value))
  }
  const first = await cover()
  expect(first).toContain('touch-a12')
  await clock.advance(6000)
  expect(await cover()).not.toBe(first)
  for (let n = 1; n <= MAX_ISLANDS; n++) await finish($, `a${n}`)
  const still = await cover()
  await clock.advance(6000)
  expect(await cover()).toBe(still)
  await ui.unmount()
})

test('everyone stands under whoever called them, whatever is missing', () => {
  const crew = (pairs: [string, string?][]) => pairs.map(([id, parent]) => ({ id, status: 'running' as const, ...(parent && { parent }) }))
  const actors = crew([['a'], ['b'], ['c', 'a'], ['d', 'c'], ['e', 'gone']])
  expect(kinOf(actors, 'd')).toEqual({ line: ['hub', 'a', 'c', 'd'], called: [] })
  expect(kinOf(actors, 'a')).toEqual({ line: ['hub', 'a'], called: ['c'] })
  expect(kinOf(actors, 'hub')).toEqual({ line: ['hub'], called: ['a', 'b', 'e'] })
  expect(treeOf(actors).map(({ actor, depth }) => `${actor.id}${depth}`)).toEqual(['a0', 'c1', 'd2', 'b0', 'e0'])
  // A circle is nobody's idea of a crew, yet no one in it may be lost, nor the search go on for ever.
  const circle = crew([['a', 'b'], ['b', 'a']])
  expect(kinOf(circle, 'a').line[0]).toBe('hub')
  expect(treeOf(circle)).toHaveLength(2)
})

test('a light that moves on early starts from where it was', () => {
  const actors = ['a', 'b'].map(id => ({ id, status: 'running', costume: 'dev', title: id, bornAt: 0 }) as Actor)
  const first = { id: 'a', at: 0, from: posesAt(actors, undefined, 0) }
  const half = posesAt(actors, first, LIGHT_MS / 2)
  expect(half.get('a')?.up).toBe(0.875)
  const second = { id: 'b', at: LIGHT_MS / 2, from: half }
  expect(posesAt(actors, second, LIGHT_MS / 2)).toEqual(half)
  expect(posesAt(actors, second, LIGHT_MS * 2).get('a')).toEqual({ dim: 1, up: 0 })
  expect(posesAt(actors, second, LIGHT_MS * 2).get('b')).toEqual({ dim: 0, up: 1 })
})

test('the light goes to the island under the pointer, and says who called it', async ($, on) => {
  const { clock } = engine(on)
  await spawn($, 'Map payments')
  await spawn($, 'Read the gateway', 'Explore', 'a1')
  await spawn($, 'Fix the deploy', 'general-purpose')
  const ui = await $.ui.mount(pane('desktop'))
  expect(await stageOf(ui)).not.toContain('class="lamp')

  await point(ui, 'enter', 'a2')
  const lit = await stageOf(ui)
  const names = [...lit.slice(lit.indexOf('class="sign"')).matchAll(/<text[^>]*>([^<]+)</g)].map(found => found[1])
  expect(names).toEqual(['Maestro', 'Map payments', 'Read the gateway', 'Explorer · click for a close-up'])
  // Across the gap to the next island the lights stay down.
  await point(ui, 'leave', 'a2')
  await clock.advance(60)
  expect(await stageOf(ui)).toContain('class="sign"')
  await point(ui, 'enter', 'a3')
  await clock.advance(500)
  expect(await stageOf(ui)).toContain('>Fix the deploy</text>')
  expect(await stageOf(ui)).toContain('class="sign"')
  // Off the stage they come back.
  await point(ui, 'leave', 'a3')
  await clock.advance(200)
  expect(await stageOf(ui)).not.toContain('class="sign"')

  // A press that slid off is taken back; one that did not goes close, and its caller is one press away.
  await point(ui, 'up', 'a2', -3)
  expect(await ui.find({ key: 'detail' })).toBeUndefined()
  // The size a sensor is told is rounded down: its last part of a cell is still the island.
  await point(ui, 'up', 'a2', 0.5)
  expect(await ui.find({ key: 'kin' })).toBeDefined()
  await ui.press({ key: 'kin-a1' })
  expect(await ui.find({ key: 'kin-a2' })).toBeDefined()
  await ui.unmount()
})

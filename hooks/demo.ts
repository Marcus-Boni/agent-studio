// The demo: a made-up job, drawn from the time since it started.

import type { Act, Agent, Hub, Step, Task } from '../types'
import type { Flow, Run } from './crew'
import type { Lang } from './words'

export const DEMO_MS = 52_000

type Part = { type: string; title: Record<Lang, string>; model: string; from: number; to: number; fails?: true; parent?: number; asks?: [number, number]; steps: [Act, string][]; files?: string[] }
const PARTS: Part[] = [
  { type: 'Explore', title: { en: 'Map the payments module', pt: 'Mapear o módulo de pagamentos', es: 'Mapear el módulo de pagos' }, model: 'claude-haiku-5-5', from: 2, to: 17, steps: [['search', 'checkout'], ['read', 'checkout.ts'], ['read', 'gateway.ts'], ['search', 'refund']] },
  { type: 'savvy-heavy', title: { en: 'Investigate the E2E failure', pt: 'Investigar a falha no E2E', es: 'Investigar el fallo E2E' }, model: 'claude-opus-5-6', from: 4, to: 33, steps: [['run', 'npx playwright test'], ['read', 'login.spec.ts'], ['search', 'timeout'], ['edit', 'login.spec.ts']], files: ['login.spec.ts'] },
  { type: 'savvy-medium', title: { en: 'Build the screen', pt: 'Implementar a tela', es: 'Implementar la pantalla' }, model: 'claude-opus-5-6', from: 8, to: 38, steps: [['read', 'Panel.tsx'], ['edit', 'Panel.tsx'], ['edit', 'panel.css'], ['run', 'npm test']], files: ['Panel.tsx', 'panel.css'] },
  { type: 'savvy-fable', title: { en: 'Design the 3D scene', pt: 'Desenhar a cena 3D', es: 'Diseñar la escena 3D' }, model: 'claude-fable-5-2', from: 11, to: 44, steps: [['web', 'developer.mozilla.org'], ['edit', 'scene.ts'], ['run', 'npm run build']], files: ['scene.ts'] },
  { type: 'savvy-careful', title: { en: 'Refactor the login', pt: 'Refatorar o login', es: 'Refactorizar el login' }, model: 'claude-opus-5-6', from: 14, to: 40, steps: [['read', 'session.ts'], ['edit', 'session.ts'], ['run', 'tsc --noEmit']], files: ['session.ts'] },
  { type: 'savvy-light', title: { en: 'Rename variables', pt: 'Renomear variáveis', es: 'Renombrar variables' }, model: 'claude-opus-5-6', from: 18, to: 31, asks: [22, 27], steps: [['edit', 'utils.ts'], ['run', 'npx eslint src']], files: ['utils.ts'] },
  { type: 'general-purpose', title: { en: 'Fix the deploy', pt: 'Ajustar o deploy', es: 'Ajustar el despliegue' }, model: 'claude-sonnet-5-6', from: 21, to: 32, fails: true, parent: 4, steps: [['read', 'deploy.yml'], ['run', 'docker compose up']] },
]
const PLAN: Record<Lang, string[]> = {
  en: ['Understand the code', 'Split the work', 'Review what came back'],
  pt: ['Entender o código', 'Dividir o trabalho', 'Revisar as entregas'],
  es: ['Entender el código', 'Repartir el trabajo', 'Revisar las entregas'],
}
const MADE_UP: Record<Lang, string> = {
  en: 'A made-up agent, here only to show the studio at work.',
  pt: 'Agente de mentira: serve só para mostrar o estúdio funcionando.',
  es: 'Un agente ficticio: solo muestra cómo funciona el estudio.',
}
const BEAT = 3400
const STEPS = 6

export const demo = (startedAt: number, now: number, lang: Lang): { agents: Agent[]; hub: Hub; flow: Flow; runs: Run[] } => {
  const clock = (now - startedAt) / 1000
  const runs: Run[] = []
  const agents = PARTS.flatMap((part, i): Agent[] => {
    const born = startedAt + part.from * 1000
    const end = startedAt + part.to * 1000
    if (now < born) return []
    const until = Math.min(now, end)
    const beats = Math.floor((until - born) / BEAT) + 1
    const acts: Agent['acts'] = {}
    const log = Array.from({ length: beats }, (_, n): Step => {
      const [act, what] = part.steps[n % part.steps.length] ?? ['think', '']
      acts[act] = (acts[act] ?? 0) + 1
      return { act, what, at: born + n * BEAT, ...((n < beats - 1 || now >= end) && { endedAt: born + (n + 1) * BEAT - 300 }) }
    })
    // One that says nothing of its progress, as many do.
    if (i !== 0) runs.push({ agentId: `demo-${i}`, done: Math.floor(((until - born) / (end - born)) * STEPS), total: STEPS })
    return [{
      id: `demo-${i}`, type: part.type, title: part.title[lang], model: part.model, task: MADE_UP[lang], log, acts, call: 0, same: 1, plan: [],
      ...(part.parent !== undefined && { parent: `demo-${part.parent}` }),
      ...(part.asks && clock >= part.asks[0] && clock < part.asks[1] && { askedAt: startedAt + part.asks[0] * 1000 }),
      status: now < end ? 'running' : part.fails ? 'failed' : 'done',
      startedAt: born, heardAt: until, ...(now >= end && { endedAt: end }),
      tokens: 9000 + Math.round((until - born) * 2.3), window: 200_000, written: Math.round((until - born) * 0.21), usd: ((until - born) / 1000) * 0.012,
      files: acts.edit ? (part.files ?? []) : [],
    }]
  })
  const isOver = agents.length === PARTS.length && agents.every(a => a.status !== 'running')
  const stage = clock < 4 ? 0 : isOver ? 2 : 1
  return {
    agents,
    hub: {
      isBusy: true,
      waitingAt: startedAt + 22_000,
      step: { act: stage === 2 ? 'read' : 'agent', what: stage === 2 ? 'git diff' : (agents[agents.length - 1]?.title ?? ''), at: now },
      plan: PLAN[lang].map((text, n): Task => ({ text, status: n < stage ? 'completed' : n === stage ? 'in_progress' : 'pending' })),
    },
    flow: { total: PARTS.length, isFinished: false, tasks: PARTS.map(part => ({ title: part.title[lang], tier: part.type.replace('savvy-', '') })) },
    runs,
  }
}

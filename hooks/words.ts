// Everything the mod says, in each language it speaks.

import type { Act, AlertKind, Why } from '../types'
import type { Costume, Status } from './cast'

export type Lang = 'en' | 'pt' | 'es'
const LANGS: readonly Lang[] = ['en', 'pt', 'es']

/** From an option, a setting ("Português", "pt-BR") or a locale ("pt_BR.UTF-8"); undefined when it names none of ours. */
export const langOf = (said: unknown): Lang | undefined => {
  if (typeof said !== 'string') return undefined
  const s = said.trim().toLowerCase()
  if (/^(portugu|brazil|brasil)/.test(s)) return 'pt'
  if (/^(espa|spanish|castell)/.test(s)) return 'es'
  return LANGS.find(lang => s === lang || s.startsWith(`${lang}-`) || s.startsWith(`${lang}_`) || (lang === 'en' && s.startsWith('english')))
}

const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`

const en = {
  command: 'Opens Agent Studio, the 3D stage of your agents; "/studio demo" plays a demo',
  opened: 'Agent Studio is open.',
  demoOn: 'Demo on for about 50 seconds, with made-up agents.',
  noPane: 'This surface has no room for a panel.',
  roles: { maestro: 'Maestro', astronaut: 'Astronaut', detective: 'Detective', engineer: 'Engineer', cook: 'Cook', pilot: 'Pilot', explorer: 'Explorer', dev: 'Dev' } as Record<Costume, string>,
  acts: { read: 'reading', search: 'searching', edit: 'editing', run: 'running', web: 'on the web:', agent: 'delegating', tool: 'using', think: 'thinking' } as Record<Act, string>,
  states: { running: 'working', done: 'done', failed: 'stopped early', planned: 'up next' } as Record<Status, string>,
  tally: {
    running: (n: number) => `${n} working`,
    done: (n: number) => `${n} done`,
    failed: (n: number) => `${n} stopped early`,
    planned: (n: number) => `${n} up next`,
  } as Record<Status, (n: number) => string>,
  alerts: { asks: 'needs your OK', quiet: 'gone quiet', loop: 'repeating itself', clash: 'same file as another' } as Record<AlertKind, string>,
  why: {
    asks: () => 'is waiting for your permission',
    quiet: (about: string) => `has not moved for ${about}`,
    loop: (about: string) => `made the same call ${about} times in a row`,
    clash: (about: string) => `is editing ${about}, and so is another agent`,
  } as Record<AlertKind, (about: string) => string>,
  agent: 'Agent',
  coordinating: 'coordinating',
  empty: 'The stage is free',
  emptyHint: 'When Claude calls an agent, it shows up here.',
  demoHint: 'Demo',
  offStage: (n: number, max: number) => `And ${n} more off stage, which holds ${max}.`,
  progress: (done: number, total: number) => `${done} of ${total} done`,
  plan: (done: number, total: number) => `Claude's plan: ${done} of ${total}`,
  steps: (done: number, total: number) => `step ${done} of ${total}`,
  usual: (time: string) => `usually ${time}`,
  openStudio: 'Open studio',
  hide: 'Hide',
  showAll: 'Show all',
  playDemo: 'Play demo',
  follow: 'Follow the action',
  unfollow: 'Stop following',
  talk: 'Open chat',
  noTalk: (why: string) => `Could not open the chat: ${why}`,
  calledBy: 'Called by',
  called: 'Called',
  calls: (n: number) => `called ${many(n, 'agent', 'agents')}`,
  closer: 'click for a close-up',
  crew: 'Crew',
  timeline: 'Timeline',
  history: 'History',
  back: 'Back to now',
  clearHistory: "Clear this project's history",
  stopped: { aborted: 'interrupted', refusal: 'the model refused the task', error: 'API error or context limit', lost: 'the session closed first' } as Record<Why, string>,
  stoppedAt: (step: string) => `Last step: ${step}`,
  room: (percent: number) => `${percent}% of context`,
  phases: { look: 'looking', edit: 'editing', run: 'running', other: 'other' },
  context: (size: string, share: string) => `${size} tokens in context${share}`,
  actions: (n: number) => many(n, 'action', 'actions'),
  counts: { look: (n: number) => many(n, 'lookup', 'lookups'), edit: (n: number) => many(n, 'edit', 'edits'), run: (n: number) => many(n, 'command', 'commands'), other: (n: number) => many(n, 'other call', 'other calls') },
  files: 'Files changed',
  over: 'Job finished',
  recap: (agents: number, work: string, wall: string) => `${many(agents, 'agent', 'agents')} did ${work} of work in ${wall}`,
  faster: (times: string) => `${times}x faster than one at a time`,
  written: (size: string) => `${size} tokens written`,
  changed: (n: number) => many(n, 'file changed', 'files changed'),
  copy: 'Copy summary',
  copied: 'Summary copied.',
  notCopied: 'Could not copy the summary.',
  alt: '3D stage',
  min: 'm',
  thousand: 'k',
  point: '.',
  dollar: '$',
}
export type Words = typeof en

/** What each agent is told, whatever the person's language. */
export const REPORT = `Progress: a person follows this task on a panel. If you have the tool mcp__agent-studio__progress and the task takes more than a couple of tool calls, call it with your plan in 3-8 steps (total, done: 0) and again as each step ends. Always send it in the same message as your next tool call, so it costs no extra turn, and leave it out of your answer.`

const pt: Words = {
  command: 'Abre o Agent Studio, o palco 3D dos seus agentes; "/studio demo" mostra uma demonstração',
  opened: 'Agent Studio aberto.',
  demoOn: 'Demonstração no ar por uns 50 segundos, com agentes de mentira.',
  noPane: 'Aqui não há espaço para um painel.',
  roles: { maestro: 'Maestro', astronaut: 'Astronauta', detective: 'Detetive', engineer: 'Engenheiro', cook: 'Cozinheiro', pilot: 'Piloto', explorer: 'Explorador', dev: 'Dev' },
  acts: { read: 'lendo', search: 'procurando', edit: 'editando', run: 'rodando', web: 'na web:', agent: 'delegando', tool: 'usando', think: 'pensando' },
  states: { running: 'trabalhando', done: 'pronto', failed: 'parou antes do fim', planned: 'na fila' },
  tally: {
    running: n => `${n} trabalhando`,
    done: n => many(n, 'pronto', 'prontos'),
    failed: n => many(n, 'parou antes do fim', 'pararam antes do fim'),
    planned: n => `${n} na fila`,
  },
  alerts: { asks: 'precisa do seu OK', quiet: 'sem novidades', loop: 'se repetindo', clash: 'mesmo arquivo que outro' },
  why: {
    asks: () => 'espera a sua permissão',
    quiet: about => `está sem novidades há ${about}`,
    loop: about => `fez a mesma chamada ${about} vezes seguidas`,
    clash: about => `edita ${about} ao mesmo tempo que outro agente`,
  },
  agent: 'Agente',
  coordinating: 'coordenando',
  empty: 'Palco livre',
  emptyHint: 'Quando o Claude chamar um agente, ele aparece aqui.',
  demoHint: 'Demonstração',
  offStage: (n, max) => `E mais ${n} fora do palco, onde cabem ${max}.`,
  progress: (done, total) => `${done} de ${total} prontos`,
  plan: (done, total) => `Plano do Claude: ${done} de ${total}`,
  steps: (done, total) => `etapa ${done} de ${total}`,
  usual: time => `costuma levar ${time}`,
  openStudio: 'Abrir estúdio',
  hide: 'Ocultar',
  showAll: 'Ver todos',
  playDemo: 'Ver demonstração',
  follow: 'Seguir a ação',
  unfollow: 'Parar de seguir',
  talk: 'Ver conversa',
  noTalk: why => `Não deu para abrir a conversa: ${why}`,
  calledBy: 'Chamado por',
  called: 'Chamou',
  calls: n => `chamou ${many(n, 'agente', 'agentes')}`,
  closer: 'clique para ver de perto',
  crew: 'Equipe',
  timeline: 'Linha do tempo',
  history: 'Histórico',
  back: 'Voltar ao agora',
  clearHistory: 'Limpar o histórico deste projeto',
  stopped: { aborted: 'interrompido', refusal: 'o modelo recusou a tarefa', error: 'erro na API ou limite de contexto', lost: 'a sessão fechou antes' },
  stoppedAt: step => `Última etapa: ${step}`,
  room: percent => `${percent}% do contexto`,
  phases: { look: 'olhando', edit: 'editando', run: 'rodando', other: 'outros' },
  context: (size, share) => `${size} tokens no contexto${share}`,
  actions: n => many(n, 'ação', 'ações'),
  counts: { look: n => many(n, 'consulta', 'consultas'), edit: n => many(n, 'edição', 'edições'), run: n => many(n, 'comando', 'comandos'), other: n => many(n, 'outra chamada', 'outras chamadas') },
  files: 'Arquivos alterados',
  over: 'Trabalho concluído',
  recap: (agents, work, wall) => `${many(agents, 'agente fez', 'agentes fizeram')} ${work} de trabalho em ${wall}`,
  faster: times => `${times}x mais rápido que um por vez`,
  written: size => `${size} tokens escritos`,
  changed: n => many(n, 'arquivo alterado', 'arquivos alterados'),
  copy: 'Copiar resumo',
  copied: 'Resumo copiado.',
  notCopied: 'Não deu para copiar o resumo.',
  alt: 'Palco 3D',
  min: 'min',
  thousand: ' mil',
  point: ',',
  dollar: 'US$ ',
}

const es: Words = {
  command: 'Abre Agent Studio, el escenario 3D de tus agentes; "/studio demo" muestra una demostración',
  opened: 'Agent Studio está abierto.',
  demoOn: 'Demostración durante unos 50 segundos, con agentes ficticios.',
  noPane: 'Aquí no hay espacio para un panel.',
  roles: { maestro: 'Maestro', astronaut: 'Astronauta', detective: 'Detective', engineer: 'Ingeniero', cook: 'Cocinero', pilot: 'Piloto', explorer: 'Explorador', dev: 'Dev' },
  acts: { read: 'leyendo', search: 'buscando', edit: 'editando', run: 'ejecutando', web: 'en la web:', agent: 'delegando', tool: 'usando', think: 'pensando' },
  states: { running: 'trabajando', done: 'listo', failed: 'se detuvo antes', planned: 'en cola' },
  tally: {
    running: n => `${n} trabajando`,
    done: n => many(n, 'listo', 'listos'),
    failed: n => many(n, 'se detuvo antes', 'se detuvieron antes'),
    planned: n => `${n} en cola`,
  },
  alerts: { asks: 'necesita tu OK', quiet: 'sin novedades', loop: 'se repite', clash: 'mismo archivo que otro' },
  why: {
    asks: () => 'espera tu permiso',
    quiet: about => `lleva ${about} sin novedades`,
    loop: about => `hizo la misma llamada ${about} veces seguidas`,
    clash: about => `edita ${about} al mismo tiempo que otro agente`,
  },
  agent: 'Agente',
  coordinating: 'coordinando',
  empty: 'Escenario libre',
  emptyHint: 'Cuando Claude llame a un agente, aparecerá aquí.',
  demoHint: 'Demostración',
  offStage: (n, max) => `Y ${n} más fuera del escenario, donde caben ${max}.`,
  progress: (done, total) => `${done} de ${total} listos`,
  plan: (done, total) => `Plan de Claude: ${done} de ${total}`,
  steps: (done, total) => `paso ${done} de ${total}`,
  usual: time => `suele tardar ${time}`,
  openStudio: 'Abrir estudio',
  hide: 'Ocultar',
  showAll: 'Ver todos',
  playDemo: 'Ver demostración',
  follow: 'Seguir la acción',
  unfollow: 'Dejar de seguir',
  talk: 'Ver conversación',
  noTalk: why => `No se pudo abrir la conversación: ${why}`,
  calledBy: 'Llamado por',
  called: 'Llamó a',
  calls: n => `llamó a ${many(n, 'agente', 'agentes')}`,
  closer: 'haz clic para verlo de cerca',
  crew: 'Equipo',
  timeline: 'Línea de tiempo',
  history: 'Historial',
  back: 'Volver a ahora',
  clearHistory: 'Borrar el historial de este proyecto',
  stopped: { aborted: 'interrumpido', refusal: 'el modelo rechazó la tarea', error: 'error de la API o límite de contexto', lost: 'la sesión se cerró antes' },
  stoppedAt: step => `Último paso: ${step}`,
  room: percent => `${percent}% del contexto`,
  phases: { look: 'mirando', edit: 'editando', run: 'ejecutando', other: 'otros' },
  context: (size, share) => `${size} tokens en contexto${share}`,
  actions: n => many(n, 'acción', 'acciones'),
  counts: { look: n => many(n, 'consulta', 'consultas'), edit: n => many(n, 'edición', 'ediciones'), run: n => many(n, 'comando', 'comandos'), other: n => many(n, 'otra llamada', 'otras llamadas') },
  files: 'Archivos modificados',
  over: 'Trabajo terminado',
  recap: (agents, work, wall) => `${many(agents, 'agente hizo', 'agentes hicieron')} ${work} de trabajo en ${wall}`,
  faster: times => `${times}x más rápido que uno a la vez`,
  written: size => `${size} tokens escritos`,
  changed: n => many(n, 'archivo modificado', 'archivos modificados'),
  copy: 'Copiar resumen',
  copied: 'Resumen copiado.',
  notCopied: 'No se pudo copiar el resumen.',
  alt: 'Escenario 3D',
  min: 'min',
  thousand: ' mil',
  point: ',',
  dollar: 'US$ ',
}

export const WORDS: Record<Lang, Words> = { en, pt, es }

export const span = (ms: number, w: Words): string => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}${w.min}` : m ? `${m}${w.min} ${s % 60}s` : `${s}s`
}

const decimal = (n: number, digits: number, w: Words): string => n.toFixed(digits).replace('.', w.point)
export const kilo = (n: number, w: Words): string => (n < 1000 ? String(n) : `${decimal(n / 1000, n < 10_000 ? 1 : 0, w)}${w.thousand}`)
export const times = (n: number, w: Words): string => decimal(n, 1, w)
export const money = (usd: number, w: Words): string => `${w.dollar}${decimal(usd, 2, w)}`
/** The day and time of a past job. */
export const when = (at: number, lang: Lang): string => new Intl.DateTimeFormat(lang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(at)

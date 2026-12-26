// The cast: savvy-flow's pixel crabs rebuilt in 3D, each on a set of its own.
// A role is what an agent does; what it wears and where it stands is up to the
// Art of each world. The studio's is here, the others have a file each.
// Same grid as the originals: a 16-wide body, 4x4 claws, 2-wide legs.

import type { Costume } from '../types'
import { board, disc, gem, group, plane, plate, shade, solid } from './voxel'
import type { Box } from './voxel'

export type { Costume }
export type Status = 'running' | 'done' | 'failed' | 'planned'

/** What one role wears. Under a `suit` only the face shows its `skin`; `gait` names whose steps it walks in. */
export type Wear = { hat: Box[]; face?: string; held?: string; isDomed?: boolean; suit?: string; gloves?: string; skin?: string; gait?: Costume }
/** Where it stands: what is drawn behind it, what before it, and how high it floats. */
export type Stand = { back: string; front?: string; lift?: number }
export type Art = { wear: (costume: Costume) => Wear; set: (costume: Costume, accent: string) => Stand }

export const ACCENT: Record<Costume, string> = {
  maestro: '#E8A33D',
  astronaut: '#9A8CF2',
  detective: '#E8693A',
  engineer: '#E3B02C',
  cook: '#4C9BEA',
  pilot: '#2FBF8A',
  explorer: '#35B5C4',
  dev: '#D97757',
}
/** What an agent can be given to wear; the maestro's is the maestro's. */
export const WARDROBE: readonly Costume[] = (Object.keys(ACCENT) as Costume[]).filter(costume => costume !== 'maestro')

const TIERS = new Map<string, Costume>([
  ['savvy-fable', 'astronaut'],
  ['savvy-heavy', 'detective'],
  ['savvy-careful', 'engineer'],
  ['savvy-medium', 'cook'],
  ['savvy-light', 'pilot'],
])

// Savvy tiers keep the costume savvy-flow gives them; any other agent is dressed
// by what its type says it does, then by its task when the type is generic.
const BY_WORD: [RegExp, Costume][] = [
  [/explor|search|busca|pesquis|research|fetch|guide|scout|mape|buscar/, 'explorer'],
  [/review|revis|verif|refut|audit|secur|segur|scan|leitor|investig|debug|diagn/, 'detective'],
  [/plan|archit|arquitet|design|migra|refator|refactor/, 'engineer'],
  [/test|e2e|build|rapid|quick|light/, 'pilot'],
  [/implement|cria|crear|escrib|escrev|write|feature|tela|page|pantalla/, 'cook'],
]

/** An agent's type without its plugin's name: what the person dresses. */
export const kindOf = (type: string): string => type.replace(/^.*:/, '').toLowerCase()

export const costumeOf = (type: string, task: string, picks: Readonly<Record<string, Costume>> = {}): Costume => {
  const bare = kindOf(type)
  const picked = Object.hasOwn(picks, bare) ? picks[bare] : undefined
  if (picked) return picked
  const tier = TIERS.get(bare)
  if (tier) return tier
  for (const words of [bare, task.toLowerCase()]) {
    const found = BY_WORD.find(([re]) => re.test(words))
    if (found) return found[1]
  }
  return 'dev'
}

export const CLAY = '#D97757'
export const INK = '#1F1E1D'
export const STEEL = '#C9CCD2'
const WOOD = '#8A5A34'
export const GOLD = '#F5C542'
export const PAPER = '#F4EFE2'

export const px = (x: number, y: number, w: number, h: number, fill: string, cls = ''): string =>
  `<rect${cls ? ` class="${cls}"` : ''} x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
export const line = (d: string, stroke: string, w = 0.8, cls = ''): string =>
  `<path${cls ? ` class="${cls}"` : ''} d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`

// ---------------------------------------------------------------------------
// The crab.

const HATS: Record<Costume, Box[]> = {
  maestro: [[-5, 16, -4, 10, 1.4, 8, GOLD], [-5, 17.4, 2, 2, 2.6, 2, GOLD], [3, 17.4, 2, 2, 2.6, 2, GOLD], [-1, 17.4, 2, 2, 3.8, 2, GOLD], [3, 17.4, -4, 2, 2.6, 2, GOLD], [-5, 17.4, -4, 2, 2.6, 2, GOLD]],
  astronaut: [[-0.6, 19, -0.6, 1.2, 3, 1.2, STEEL], [-1.2, 22, -1.2, 2.4, 2.2, 2.4, '#9A8CF2']],
  detective: [[-7, 16, 3, 14, 1, 5, '#5A3519'], [-7, 16, -8, 14, 1, 5, '#5A3519'], [-8.6, 16, -3, 17.2, 1.3, 6, '#E8693A'], [-7.6, 17.3, -4.4, 15.2, 2.7, 8.8, '#8A5630'], [-5.4, 20, -3.2, 10.8, 2, 6.4, '#8A5630'], [-1, 22, -1, 2, 1, 2, '#5A3519']],
  engineer: [[-9, 16, -6, 18, 1, 13, '#C99A1E'], [-7, 17, -4.8, 14, 3, 9.8, GOLD], [-5, 20, -3.4, 10, 1.5, 7, GOLD], [-1.4, 21.5, -3.2, 2.8, 0.9, 6.6, '#FBE08A']],
  cook: [[-7, 16, -4.6, 14, 2.2, 9.2, '#4C9BEA'], [-8.6, 18.2, -6, 17.2, 5, 12, PAPER], [-6, 23.2, -4, 12, 1.8, 8, '#FBF8EF']],
  pilot: [[-8.8, 15, -5.8, 17.6, 4.6, 11.6, '#2FBF8A'], [-7, 19.6, -4.4, 5, 1.8, 8.8, '#2FBF8A'], [-2, 19.6, -4.4, 4, 2.2, 8.8, PAPER], [2, 19.6, -4.4, 5, 1.8, 8.8, '#2FBF8A']],
  explorer: [[-10, 16, -3.4, 20, 1, 6.8, GOLD], [-9, 17, -2.4, 18, 3.4, 4.8, '#3B3733'], [-11.4, 17, -1.6, 2.4, 5, 3.2, '#3B3733'], [9, 17, -1.6, 2.4, 5, 3.2, '#3B3733'], [-5.6, 20.4, -1.8, 11.2, 2.2, 3.6, '#3B3733']],
  dev: [[-9.4, 16, -1.2, 18.8, 1.5, 2.4, '#3B3F4C'], [-10, 11.6, -2.4, 2, 4.4, 4.8, '#3B3F4C'], [8, 11.6, -2.4, 2, 4.4, 4.8, '#3B3F4C']],
}

// All three moods are drawn; the island's state (STATE) says which one shows.
const EYES =
  plane('l', 0, 14.4, 5, `<g style="opacity:var(--on)"><g class="wink"><path d="M-6 0h2v3h-2zM4 0h2v3h-2z" fill="${INK}"/><path d="M-6 0h.8v.8h-.8zM4 0h.8v.8h-.8z" fill="#ffffff"/></g></g>`) +
  plane('l', 0, 14, 5, `<g style="opacity:var(--ok)">${line('M-6.4 1.9l1.4-1.7 1.4 1.7M3.6 1.9l1.4-1.7 1.4 1.7', INK, 1)}</g><g style="opacity:var(--bad)">${line('M-6 0l2 2.2M-4 0l-2 2.2M4 0l2 2.2M6 0l-2 2.2', INK, 1)}</g>`)

/** What an agent's state means to its model: `on` runs the motion, the rest pick the face. */
export const STATE: Record<Status, string> = {
  running: '--on:1;--ok:0;--bad:0',
  done: '--on:0;--ok:1;--bad:0',
  failed: '--on:0;--ok:0;--bad:1',
  planned: '--on:0;--ok:0;--bad:0',
}

// Marks painted on the front of the body or the hat, over the eyes.
const FACE: Partial<Record<Costume, string>> = {
  maestro: plane('l', 0, 7.6, 5, `<path d="M0 1l-3.2-1.6v3.2zM0 1l3.2-1.6v3.2z" fill="#B23A3A"/>${px(-0.7, 0.3, 1.4, 1.4, '#8E2B2B')}`),
  astronaut: plane('l', 0, 8.4, 5, px(-3, 0, 6, 2.6, '#E6E8EE') + px(-2.2, 0.8, 1.2, 1, '#E8693A', 'blink') + px(0.2, 0.8, 2, 1, '#9A8CF2')),
  engineer: plane('l', 0, 19.4, 5, px(-1.6, 0, 3.2, 1.8, '#E8693A')),
  pilot: plane('l', 0, 19.6, 5.8, px(-2, 0, 4, 4.6, PAPER)),
  explorer:
    plane('l', 0, 15.4, 5, `${line('M-8 .5L8 2', INK, 0.8)}<path d="M2.6 .6h5v3.4l-2.5 1.2-2.5-1.2z" fill="${INK}"/>`) +
    plane('l', 0, 19.8, 2.4, `<path d="M-2 0h4v1.6h-1v.9h-2v-.9h-1z" fill="${PAPER}"/>${px(-1.2, 0.5, 0.8, 0.7, INK)}${px(0.4, 0.5, 0.8, 0.7, INK)}`),
}

const DOME =
  plane('l', -9.4, 19, 6.6, `<rect width="18.8" height="15.4" rx="2" fill="#A9D6F5" fill-opacity=".2" stroke="#E6F3FF" stroke-width=".5" stroke-opacity=".7"/><path d="M2 2.4h4M2 2.4v5" stroke="#fff" stroke-width="1" stroke-linecap="round" fill="none"/>`) +
  plane('r', 9.4, 19, 6.6, '<rect width="13.2" height="15.4" rx="2" fill="#7FB6DE" fill-opacity=".2" stroke="#E6F3FF" stroke-width=".5" stroke-opacity=".5"/>') +
  plane('t', -9.4, 19, -6.6, '<rect width="18.8" height="13.2" rx="2" fill="#E6F3FF" fill-opacity=".26" stroke="#E6F3FF" stroke-width=".5" stroke-opacity=".7"/>')

// What the right claw holds; it moves with the claw.
const HELD: Partial<Record<Costume, string>> = {
  maestro: plate(10, 11, 1, line('M0 0L7-11', '#F7F2E4', 0.9) + '<circle r="1" fill="#8A5A34"/>', 'baton', 0.5),
  detective: plate(15, 19, 2.4, `<circle r="4.2" fill="#A9D6F5" fill-opacity=".34"/><circle r="4.2" fill="none" stroke="#4A4A50" stroke-width="1.5"/>${line('M-2.9 3L-6 7', WOOD, 1.8)}${line('M-1.8-2q1-1 2.2-.8', '#FFFFFF', 0.8, 'blink')}`, 'sweep', 1.2),
  cook: solid([[12, 8.6, -1, 3, 1, 2, '#3A3A3C'], [15, 8.4, -4.5, 9, 1.6, 9, '#3A3A3C']]) + plane('t', 19.5, 10.05, 0, '<circle r="3.6" fill="#55555A"/>') + `<i class="toss">${plane('t', 19.5, 10.6, 0, '<g class="turn"><path d="M-3 .4q-.6-2.8 1.8-3 2-.8 3.4.6 1.6 1.4.4 3.2-1.4 2-3.4 1.4-2 0-2.2-2.2z" fill="#FFFDF4"/><circle r="1.3" cx=".2" fill="#F5B731"/></g>')}</i>`,
  pilot: solid([[10, 10, -0.5, 1, 15, 1, STEEL]]) + plane('l', 11, 25, 0.5, `<g class="wave">${[0, 1, 2, 3, 4].flatMap(c => [0, 1, 2, 3].map(r => px(c * 2, r * 1.8, 2, 1.8, (c + r) % 2 ? INK : PAPER))).join('')}</g>`),
  explorer: plate(12, 13, 1.4, `<path d="M-.9 0L-.9-10Q0-13.4 2.2-14.4 1.4-10 .9 0z" fill="#DDE2E8"/>${px(-2.6, -0.4, 5.2, 1.2, '#D9A92C')}${px(-0.7, 0.8, 1.4, 2.8, '#6B4322')}`, 'fence', 0.8),
}

/** One crab standing at the origin. */
export const crab = (costume: Costume, art: Art): string => {
  const { hat, face = '', held = '', isDomed, suit, skin = CLAY, gloves = skin, gait = costume } = art.wear(costume)
  const legs = (z: number, xs: number[]): string => solid(xs.map((x): Box => [x, 0, z, 2, 4, 3, suit ?? skin]), 'lr')
  const claw = (x: number): string => solid([[x, 7, -2, 4, 4, 4, gloves]])
  const body: Box[] = suit ? [[-8, 4, -5, 16, 7, 10, suit], [-8, 11, -5, 16, 5, 10, skin]] : [[-8, 4, -5, 16, 12, 10, skin]]
  const reach = isDomed ? 9.6 : 8
  return (
    `<i class="c-${gait}"><i class="la">${legs(-4, [-8, 2])}</i><i class="lb">${legs(-4, [-4, 6])}</i><i class="la">${legs(1, [-8, 2])}</i><i class="lb">${legs(1, [-4, 6])}</i>` +
    `<i class="bd"><i class="al">${claw(-reach - 4)}</i>${solid([...body, ...hat])}${EYES}${face}${isDomed ? DOME : ''}` +
    `<i class="ar">${claw(reach)}${held}</i></i></i>`
  )
}

// ---------------------------------------------------------------------------
// The sets: a floating island 44 units wide, its top at y = 0.

const HALF = 22
const island = (color: string, accent: string): string =>
  solid([[-12, -16, -12, 24, 4, 24, shade(color, -0.45)], [-17, -12, -17, 34, 4, 34, shade(color, -0.32)]], 'lr') +
  solid([[-HALF, -8, -HALF, 44, 8, 44, color]]) +
  plane('l', -HALF, 0, HALF, '<rect y="1.3" width="44" height="6.7" fill="#17151a" fill-opacity=".62"/>') +
  plane('r', HALF, 0, HALF, `<rect width="44" height="1.3" fill="${shade(accent, -0.25)}"/>`)

export const floor = (art: string): string => plane('t', 0, 0.02, 0, art)
// A backdrop panel standing at the rear of the island; `art` is drawn inside 36 x 24.
export const wall = (color: string, art: string, h = 24): string =>
  solid([[-18, 0, -21, 36, h, 1.6, color]]) + plane('l', -18, h, -19.38, art)
export const shadow = floor('<ellipse class="shade" rx="12" ry="9" fill="#000" fill-opacity=".28"/>')

const SETS: Record<Costume, (accent: string) => Stand> = {
  maestro: accent => ({
    back:
      disc(18, -11, -6, '#1D1916', '#2A2420') +
      disc(27, -6, -1.5, '#3A302A', '#54463C') +
      plane('t', 0, -1.45, 0, `<circle r="24.4" fill="none" stroke="#2E2620" stroke-width="2.6"/><circle class="ring" r="24.4" pathLength="100" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" transform="rotate(-90)"/>`) +
      disc(19, -1.4, 0, '#6E5A48', '#8A705A') +
      floor(`<circle r="16.4" fill="none" stroke="${shade(accent, 0.1)}" stroke-width=".5" stroke-opacity=".5"/>`) +
      shadow,
  }),
  astronaut: accent => ({
    back:
      island('#8C8F9C', accent) +
      floor(
        [[-13, -10, 5], [12, 12, 6.4], [-12, 13, 3.4], [14, -13, 3], [3, -16, 2.4]]
          .map(([x = 0, z = 0, r = 0]) => `<circle cx="${x}" cy="${z}" r="${r}" fill="#6E717F"/><circle cx="${x + 0.7}" cy="${z + 0.7}" r="${r * 0.8}" fill="#A3A6B3"/>`)
          .join(''),
      ) +
      board(-13, 27, -15, `<g class="drift"><circle r="7" fill="#E0905C"/><path d="M-6.6-2.2Q0 1 6.7-1.8M-6.9 1.4Q0 4.6 6.8 1.8" stroke="#F4C28E" stroke-width="1.5" fill="none"/><path d="M2.4-6.6A7 7 0 0 1 2.4 6.6 9 9 0 0 0 2.4-6.6z" fill="#000" fill-opacity=".22"/><path d="M-6.6 2.1C-13 5-13.6 6.6-9 6 0 4.8 13-1.4 12-3.8 11.4-5 8.6-3.6 6.7-2.4" fill="none" stroke="#F6DFC0" stroke-width="1.3"/></g>`) +
      [[10, 30, -18], [-2, 34, -20], [18, 22, -14]].map(([x = 0, y = 0, z = 0], i) => board(x, y, z, `<path class="blink b${i}" d="M0-2L.5-.5 2 0 .5.5 0 2-.5.5-2 0-.5-.5z" fill="#FFF3C9"/>`)).join('') +
      shadow,
    front: board(0, 2.6, 0, '<g class="jet"><path d="M-4 0h2.4l-1.2 5zM1.6 0H4L2.8 5z" fill="#8FD0FF"/></g>') + `<i class="moon">${group(19, 17, 0, gem('#F5C542'))}</i>`,
    lift: 5,
  }),
  detective: accent => ({
    back:
      island('#5C4433', accent) +
      floor(`<rect x="-15" y="-13" width="30" height="27" rx="2" fill="#7A2F2A"/><rect x="-13" y="-11" width="26" height="23" rx="1" fill="none" stroke="#D9A86A" stroke-width=".7"/>`) +
      floor([[-17, 18], [-9, 15.6], [-1, 19], [7, 16], [15, 18.6]].map(([x, z], i) => `<g class="step s${i}" transform="translate(${x} ${z})"><ellipse rx="1.9" ry="1" fill="#F0D9B0"/><circle cx="2.8" r=".7" fill="#F0D9B0"/></g>`).join('')) +
      wall(
        '#6B4A2E',
        px(1.5, 1.5, 33, 20, '#B98A58') +
          px(4, 4, 7, 6, PAPER) + px(5, 5, 5, 3, '#8FA7B8') + px(15, 3, 6, 7, '#FFF3B8') + px(26, 5, 6, 5, PAPER) + px(27, 6, 4, 2.4, '#C79A7A') + px(8, 13, 7, 6, '#FFF3B8') + px(21, 13, 8, 6, PAPER) +
          line('M16.4 5h3.2M16.4 6.6h3.2M16.4 8.2h2M9.4 15h4M9.4 16.8h3M22.6 15h5M22.6 16.8h3.4', '#6E6250', 0.6) +
          line('M7.5 4.6L18 3.6 29 5.6 25 13.6 11.5 13.6 7.5 4.6', '#D23B34', 0.7, 'draw') +
          [[7.5, 4.6], [18, 3.6], [29, 5.6], [25, 13.6], [11.5, 13.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#D23B34"/>`).join(''),
      ) +
      shadow,
  }),
  engineer: accent => ({
    back:
      island('#6C6F76', accent) +
      floor(`<g fill="#E3B02C">${Array.from({ length: 11 }, (_, i) => `<path d="M${-22 + i * 4} 22l2-3h2l-2 3z"/><path d="M22 ${-22 + i * 4}l-3 2v2l3-2z"/>`).join('')}</g>`) +
      wall(
        '#1F4E86',
        `<g stroke="#5E93CF" stroke-width=".25">${Array.from({ length: 8 }, (_, i) => `<path d="M${2 + i * 4.6} 1.5v21"/>`).join('')}${Array.from({ length: 5 }, (_, i) => `<path d="M1.5 ${3 + i * 4.4}h33"/>`).join('')}</g>` +
          cog(10, 11, 6.4, '#DCEBFF', 'cog') + cog(20.2, 15.8, 4, '#A9CCF5', 'cog back') +
          line('M26 5h7M26 8h5M26 11h6M26 18v-3h6v3z', '#DCEBFF', 0.7),
      ) +
      shadow,
    front:
      solid([[11, 0, -7, 9, 9, 11, '#8B929C'], [12.5, 9, -5, 6, 1, 7, '#5E6570']]) +
      plane('l', 15.5, 5, 4, `<circle r="3" fill="#5E6570"/><path class="cog nut" d="M-2 0l1-1.75h2L2 0 1 1.75h-2z" fill="${GOLD}"/>`) +
      plane('l', 15.5, 5, 4.6, `<g class="torque"><path d="M-1.5-1.8q1.5-1.4 3 0l.2 2.2-.9.2v-1.3h-1.6v1.3l-.9-.2zM-.8.4h1.6L.7 9.4h-1.4z" fill="${STEEL}"/></g>`) +
      board(15.5, 5, 6, [0, 1, 2, 3, 4].map(i => `<rect class="spark k${i}" width="1" height="1" fill="#FFD75E"/>`).join('')),
  }),
  cook: accent => ({
    back:
      island('#D8D2C4', accent) +
      floor(Array.from({ length: 36 }, (_, i) => ((i + Math.floor(i / 6)) % 2 ? px(-21 + (i % 6) * 7, -21 + Math.floor(i / 6) * 7, 7, 7, '#A9BFD3') : '')).join('')) +
      wall(
        '#EFE9DC',
        `<g stroke="#D5CDBC" stroke-width=".35">${[4, 8, 12, 16, 20].map(y => `<path d="M0 ${y}h36"/>`).join('')}${[6, 12, 18, 24, 30].map(x => `<path d="M${x} 0v24"/>`).join('')}</g>` +
          px(2, 8.6, 21, 1.4, WOOD) + px(3.6, 4.4, 4, 4.2, '#C2543B') + px(3.2, 3.6, 4.8, 1, WOOD) + px(9.4, 5.2, 3.4, 3.4, '#7FA65A') + px(9, 4.4, 4.2, 1, WOOD) + px(14.6, 3.4, 2.6, 5.2, '#E3B02C') + px(18.6, 5.8, 3, 2.8, '#4C9BEA') +
          line('M26 3h8M27.6 3v3.6M30 3v5M32.4 3v3.6', '#6E6A64', 0.7) + '<circle cx="27.6" cy="8" r="1.5" fill="#8E929A"/><path d="M29 8h2v3h-2zM31.2 6.6h2.4l-.4 2.6h-1.6z" fill="#8E929A"/>',
      ) +
      shadow,
    front:
      solid([[13, 0, -7, 9, 6.6, 14, '#7C8794'], [13.6, 6.6, -5, 7.8, 0.5, 10, '#2B2B2E']]) +
      plane('l', 13, 6.6, 7, px(1, 2.6, 7, 3.2, '#2B2B2E') + px(1.6, 3.2, 5.8, 2, '#F08A2C', 'glow') + '<circle cx="2.4" cy="1.3" r=".6" fill="#fff"/><circle cx="4.5" cy="1.3" r=".6" fill="#fff"/>') +
      board(18, 7.4, 0, '<g class="flame"><path d="M-4 0q-1-2.6.4-4 .4 1.6 1.4 1.8Q-2.4-4.6-.6-5.6q.2 2 1.4 2.8Q1.6-4.4 3-4.6q-.4 1.4.6 2.4.6 1.2-.2 2.2z" fill="#F08A2C"/><path d="M-1.8 0q-.6-1.4.6-2.6.4 1 1.2 1.2.6-1 1.4-1-.4 1.4.2 2.4z" fill="#FFE08A"/></g>') +
      board(19.5, 14, 0, [0, 1, 2].map(i => `<path class="steam m${i}" d="M${(i - 1) * 2.6} 0q-1.4-1.8 0-3.6t0-3.6" stroke="#fff" stroke-width=".9" stroke-linecap="round" fill="none"/>`).join('')),
  }),
  pilot: accent => ({
    back:
      island('#3A3D44', accent) +
      floor(`<g class="kerb" stroke-width="3" fill="none"><path d="M-20 22V-22M20 22V-22" stroke="#F4EFE2"/><path class="road" d="M-20 22V-22M20 22V-22" stroke="#D2453B" stroke-dasharray="6 6"/></g><path class="road" d="M-13 22V-22M13 22V-22" stroke="#F4EFE2" stroke-width="1.2" stroke-dasharray="7 5" fill="none"/>`) +
      solid([[-19, 0, -20, 2, 24, 2, STEEL], [17, 0, -20, 2, 24, 2, STEEL], [-19, 24, -20.6, 38, 8, 3, '#25272C']]) +
      plane('l', -18, 31, -17.55, Array.from({ length: 24 }, (_, i) => px((i % 12) * 3, Math.floor(i / 12) * 3, 3, 3, (i + Math.floor(i / 12)) % 2 ? '#17181B' : PAPER)).join('')) +
      shadow,
    front: plane('t', 0, 1, 0, `<g class="rush" stroke="${shade(accent, 0.45)}" stroke-width=".7" stroke-linecap="round"><path d="M-9-10v-9M-3-11v-7M4-10v-10M10-11v-6"/></g>`),
  }),
  explorer: accent => ({
    back:
      island('#2C7FA3', accent) +
      floor('<g class="sea" stroke="#A9E4EE" stroke-width=".8" stroke-linecap="round" fill="none"><path d="M-20-16q2-1.6 4 0t4 0M8-17q2-1.6 4 0t4 0M-20 17q2-1.6 4 0t4 0M4 19q2-1.6 4 0t4 0M-21 4q1.5-1.2 3 0M18 3q1.5-1.2 3 0"/></g>') +
      '<i class="float">' +
      solid([-14, -8.4, -2.8, 2.8, 8.4].map((x): Box => [x, 0, -12, 5.2, 2, 24, WOOD])) +
      solid([[-15, 2, -11, 1.4, 27, 1.4, '#6B4322'], [15, 2, -11, 1.4, 27, 1.4, '#6B4322'], [-16, 28, -11, 33.4, 1.4, 1.4, '#6B4322']]) +
      plane('l', -13.4, 27.6, -9.4, `<path d="M0 0h28.2l-.8 9 .8 9.6q-14 2.6-28.2 0l.8-9.6z" fill="#EBD9AE"/><path d="M3 13q2-4 6-3t5-4 7-1q3 1 4 4" fill="none" stroke="#B9935A" stroke-width=".8"/><path d="M4 4l2.4-2.6L8.8 4l2-2 2 2z" fill="#B9935A"/>${line('M22 7.4l3 3.2M25 7.4l-3 3.2', '#D23B34', 1.3)}`) +
      plane('l', -13.4, 27.6, -9.35, line('M4 15q4-3 8-1.6t6-2.4 4-1.4', '#8A3B2B', 1, 'trail')) +
      plane('t', 0, 2.02, 0, '<ellipse class="shade" rx="11" ry="8" fill="#000" fill-opacity=".28"/>') +
      '</i>',
    front: `<i class="float">${solid([[11, 2, 6, 7, 3.4, 5, WOOD], [10.8, 5.4, 5.8, 7.4, 1.6, 5.4, '#A66E3F']])}${plane('l', 14.5, 5.8, 11.3, px(-0.8, -0.6, 1.6, 1.8, GOLD, 'blink'))}</i>`,
    lift: 2,
  }),
  dev: accent => ({
    back:
      island('#3B3F4C', accent) +
      floor('<g stroke="#4C5162" stroke-width=".4"><path d="M-22-11h44M-22 0h44M-22 11h44M-11-22v44M0-22v44M11-22v44"/></g>') +
      solid([[-3, 0, -21, 6, 4, 1.6, '#23252E']]) +
      wall(
        '#14161D',
        px(1, 1, 34, 18, '#1E212B') + px(1, 1, 34, 2.2, '#2B2F3C') + '<circle cx="2.8" cy="2.1" r=".6" fill="#E8693A"/><circle cx="4.8" cy="2.1" r=".6" fill="#E3B02C"/><circle cx="6.8" cy="2.1" r=".6" fill="#2FBF8A"/>' +
          [[3, 9, '#D97757'], [5, 15, '#8FC7E8'], [5, 11, '#E8E4DA'], [7, 14, '#9AD6A8'], [5, 7, '#8FC7E8'], [3, 5, '#D97757'], [3, 17, '#6E7486']]
            .map(([x, w, c], i) => `<rect class="type y${i}" x="${x}" y="${4.8 + i * 1.95}" width="${w}" height="1" rx=".5" fill="${c}"/>`)
            .join('') +
          px(26, 5, 7.4, 12, '#262A36') + `<path d="M27 15v-4M28.8 15v-7M30.6 15v-3M32.4 15v-6" stroke="${accent}" stroke-width="1.1"/>`,
        20,
      ) +
      shadow,
    front:
      solid([[12, 0, -5, 9, 6, 10, WOOD], [12.4, 6, -3, 8.2, 0.7, 7, STEEL], [12.4, 6.7, -3.6, 8.2, 6, 0.6, '#23252E']]) +
      plane('l', 12.9, 12.2, -2.95, `<rect width="7.2" height="5" fill="#8FC7E8" class="glow"/>`),
  }),
}

export const STUDIO: Art = {
  wear: costume => ({ hat: HATS[costume], isDomed: costume === 'astronaut', ...(FACE[costume] && { face: FACE[costume] }), ...(HELD[costume] && { held: HELD[costume] }) }),
  set: (costume, accent) => SETS[costume](accent),
}

export function cog(x: number, y: number, r: number, color: string, cls: string): string {
  const teeth = Array.from({ length: 8 }, (_, i) => `<rect x="${-r * 0.17}" y="${-r}" width="${r * 0.34}" height="${r * 0.4}" transform="rotate(${i * 45})" fill="${color}"/>`).join('')
  return `<g transform="translate(${x} ${y})"><g class="${cls}">${teeth}<circle r="${r * 0.56}" fill="none" stroke="${color}" stroke-width="${r * 0.34}"/></g></g>`
}

/** The whole island: its set, the crab in the middle, and what stands before it. */
export const diorama = (costume: Costume, art: Art): string => {
  const { back, front = '', lift } = art.set(costume, ACCENT[costume])
  const actor = crab(costume, art)
  return back + (lift ? group(0, lift, 0, actor) : actor) + front
}

/** A task still waiting for its agent: the island as a hologram. */
export const ghost = (): string =>
  `<i class="ghost">${solid([[-HALF, -8, -HALF, 44, 8, 44, '#888888']])}${solid([[-8, 0, -4, 2, 4, 8, CLAY], [6, 0, -4, 2, 4, 8, CLAY], [-12, 7, -2, 4, 4, 4, CLAY], [-8, 4, -5, 16, 12, 10, CLAY], [8, 7, -2, 4, 4, 4, CLAY]])}</i>`

// Loops last 0s, so stand still, unless the island's --on is 1.
export const CAST_CSS = `.la{animation:step calc(var(--pace,.5s)*var(--on)) steps(1) infinite var(--now)}.lb{animation:step calc(var(--pace,.5s)*var(--on)) steps(1) infinite calc(var(--now) - .25s)}
@keyframes step{50%{transform:translateY(-1.3px)}}
.bd{transform:rotate(calc(var(--bad)*-7deg));animation:bob calc(.5s*var(--on)) ease-in-out infinite var(--now)}@keyframes bob{50%{transform:translateY(-.8px)}}
.al{--up:0}.ar{transform:translateY(calc(var(--up,0)*-8px))}.ar{animation:arm calc(1s*var(--on)) ease-in-out infinite var(--now)}@keyframes arm{50%{transform:translateY(calc(var(--up,0)*-8px - 1.5px))}}
.al{animation:arm calc(1s*var(--on)) ease-in-out infinite calc(var(--now) - .5s)}
.wink{transform-box:fill-box;transform-origin:50% 60%}.wink{animation:wink calc(3s*var(--on)) linear infinite var(--now)}
@keyframes wink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
.blink{animation:blink calc(1.5s*var(--on)) ease-in-out infinite var(--now)}.b1{animation-delay:calc(var(--now) - .5s)!important}.b2{animation-delay:calc(var(--now) - 1s)!important}
@keyframes blink{50%{opacity:.15}}
.c-astronaut{animation:hover calc(3s*var(--on)) ease-in-out infinite var(--now)}@keyframes hover{50%{transform:translateY(-3px)}}
.c-astronaut{--pace:0s}.c-astronaut .bd{animation:none}
.jet{opacity:var(--on);animation:jet calc(.25s*var(--on)) ease-in-out infinite var(--now)}@keyframes jet{50%{transform:scaleY(.7)}}
.moon{animation:moon calc(6s*var(--on)) linear infinite var(--now)}@keyframes moon{to{transform:rotateY(-360deg)}}
.drift{animation:hover calc(6s*var(--on)) ease-in-out infinite var(--now)}
.baton{animation:baton calc(1s*var(--on)) ease-in-out infinite var(--now)}@keyframes baton{0%,100%{transform:rotate(-22deg)}50%{transform:rotate(26deg)}}
.sweep{animation:sweep calc(3s*var(--on)) ease-in-out infinite var(--now)}@keyframes sweep{25%{transform:translate(-3px,3px)}50%{transform:translate(-5px,0)}75%{transform:translate(-2px,-2px)}}
.step{animation:tread calc(3s*var(--on)) linear infinite var(--now)}.s1{animation-delay:calc(var(--now) - 2.6s)!important}.s2{animation-delay:calc(var(--now) - 2.2s)!important}.s3{animation-delay:calc(var(--now) - 1.8s)!important}.s4{animation-delay:calc(var(--now) - 1.4s)!important}
@keyframes tread{0%,100%{opacity:0}15%,60%{opacity:.9}}
.draw,.trail{stroke-dasharray:80}.draw{animation:draw calc(6s*var(--on)) ease-in-out infinite var(--now)}@keyframes draw{0%{stroke-dashoffset:80}50%,90%{stroke-dashoffset:0}100%{stroke-dashoffset:-80}}
.trail{stroke-dasharray:1.8 1.6}.trail{animation:trail calc(1s*var(--on)) linear infinite var(--now)}@keyframes trail{to{stroke-dashoffset:-3.4}}
.cog{animation:cog calc(4s*var(--on)) linear infinite var(--now)}.nut{animation-duration:calc(6s*var(--on))}.back{animation-duration:calc(2s*var(--on));animation-direction:reverse}@keyframes cog{to{transform:rotate(360deg)}}
.torque{animation:torque calc(1s*var(--on)) cubic-bezier(.6,0,.3,1) infinite var(--now)}.torque{transform:rotate(20deg)}@keyframes torque{0%,100%{transform:rotate(38deg)}50%{transform:rotate(-24deg)}}
.spark{opacity:0;animation:spark calc(1s*var(--on)) ease-out infinite var(--now)}@keyframes spark{0%,45%{opacity:0;transform:none}50%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy))}}
.k0{--dx:9px;--dy:-9px}.k1{--dx:-7px;--dy:-11px}.k2{--dx:12px;--dy:-2px}.k3{--dx:3px;--dy:-14px}.k4{--dx:-10px;--dy:-3px}
.toss{animation:toss calc(1s*var(--on)) cubic-bezier(.3,0,.7,1) infinite var(--now)}@keyframes toss{0%,30%,85%,100%{transform:none}55%{transform:translateY(-14px)}}
.turn{animation:turn calc(1s*var(--on)) linear infinite var(--now)}@keyframes turn{0%,30%{transform:scaleY(1)}55%{transform:scaleY(-1)}85%,100%{transform:scaleY(1)}}
.flame{opacity:var(--on);animation:flame calc(.5s*var(--on)) ease-in-out infinite var(--now)}@keyframes flame{50%{transform:scale(.92,1.2)}}
.glow{animation:glow calc(1.5s*var(--on)) ease-in-out infinite var(--now)}@keyframes glow{50%{opacity:.55}}
.steam{opacity:0;animation:steam calc(3s*var(--on)) linear infinite var(--now)}.m1{animation-delay:calc(var(--now) - 1s)!important}.m2{animation-delay:calc(var(--now) - 2s)!important}@keyframes steam{0%{opacity:0;transform:none}30%{opacity:.5}100%{opacity:0;transform:translateY(-13px)}}
.c-pilot{--pace:.25s}.c-pilot .bd{animation-duration:calc(.25s*var(--on))}
.wave{animation:wave calc(.5s*var(--on)) ease-in-out infinite var(--now)}@keyframes wave{50%{transform:skewY(9deg) scaleX(.9)}}
.road{animation:road calc(.5s*var(--on)) linear infinite var(--now)}@keyframes road{to{stroke-dashoffset:12}}
.rush{opacity:0;animation:rush calc(.5s*var(--on)) linear infinite var(--now)}@keyframes rush{0%{opacity:0;transform:translateY(4px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-9px)}}
.sea{animation:sea calc(3s*var(--on)) ease-in-out infinite var(--now)}@keyframes sea{50%{transform:translate(2px,1px)}}
.float,.c-explorer{animation:swell calc(3s*var(--on)) ease-in-out infinite var(--now)}@keyframes swell{50%{transform:translateY(-1.4px)}}
.fence{animation:fence calc(1s*var(--on)) ease-in-out infinite var(--now)}.fence{transform:rotate(18deg)}@keyframes fence{0%,100%{transform:rotate(8deg)}50%{transform:rotate(44deg)}}
.type{transform-box:fill-box;transform-origin:0 50%}.type{animation:type calc(6s*var(--on)) steps(12) infinite var(--now)}@keyframes type{0%{transform:scaleX(0)}10%,92%{transform:scaleX(1)}100%{transform:scaleX(0)}}
${[1, 2, 3, 4, 5, 6].map(i => `.y${i}{animation-delay:calc(var(--now) + ${i * 0.5}s)!important}`).join('')}
.ghost b{background:rgba(150,145,135,.07);outline:.4px dashed rgba(150,145,135,.8);outline-offset:-.2px}`

/** What only the drawings without 3D need. The 3D one is the closest to the image limit. */
export const FLAT_CSS = '.ghost{fill:rgba(150,145,135,.07);stroke:rgba(150,145,135,.8);stroke-width:.7;stroke-dasharray:1.9 1.5}'

/** The cast standing still: the same rules without their loops. */
export const STILL_CSS =
  CAST_CSS.replace(/@keyframes [\w-]+\{(?:[^{}]*\{[^{}]*\})*\}/g, '').replace(/animation[\w-]*:[^;}]*;?/g, '').replace(/[^{}]+\{\s*\}/g, '').trim()

/** How far a loop that swings there and back, eased, is on its way there. */
const swing = (t: number): number => (1 - Math.cos(t * 2 * Math.PI)) / 2
const eased = (t: number): number => swing(Math.min(1, Math.max(0, t)) / 2)
/** Between keyframes `[when, value]`, eased from each to the next. */
const path = (t: number, ...stops: [number, number][]): number => {
  const next = Math.max(1, stops.findIndex(([when]) => when > t))
  const [[a, from], [b, to]] = [stops[next - 1] ?? [0, 0], stops[next] ?? [1, 0]]
  return from + (to - from) * eased((t - a) / (b - a))
}
const n1 = (v: number): string => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.')
const n2 = (v: number): string => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, '$1.')
const up = (v: number): string => (n1(v) === '0' ? '' : `translate:0 ${n1(-v)}px`)
const faded = (v: number): string => `opacity:${n2(v)}`

/** What turns the poses: `q` what is quick, `z` what is slow, `h` what hardly moves. A tick of a slow one falls on one of the quick one, so they are one painting. */
export const CLOCKS = { q: { poses: 20, ms: 50 }, z: { poses: 60, ms: 100 }, h: { poses: 30, ms: 200 } } as const
type Loop = [who: string, clock: keyof typeof CLOCKS, poses: number, how: (t: number) => string]

/** CAST_CSS as poses: `poses` ticks of its clock make one loop, and `t` is how far along it is, 0 to 1. Later ones win. */
const HERS: Loop[] = [
  ['.la', 'q', 10, t => up(t < 0.5 ? 0 : 1.3)],
  ['.lb', 'q', 10, t => up(t < 0.5 ? 1.3 : 0)],
  ['.bd', 'q', 10, t => up(0.8 * swing(t))],
  ['.c-pilot .la', 'q', 5, t => `translate:0 ${t < 0.5 ? 0 : -1.3}px`],
  ['.c-pilot .lb', 'q', 5, t => `translate:0 ${t < 0.5 ? -1.3 : 0}px`],
  ['.wave', 'q', 10, t => `transform:skewY(${n1(9 * swing(t))}deg) scaleX(${n2(1 - 0.1 * swing(t))})`],
  ['.flame', 'q', 10, t => `scale:${n2(1 - 0.08 * swing(t))} ${n2(1 + 0.2 * swing(t))}`],
  ['.jet', 'q', 5, t => `scale:1 ${n2(1 - 0.3 * swing(t))}`],
  ['.road', 'q', 10, t => `stroke-dashoffset:${n1(12 * t)}`],
  ['.rush', 'q', 10, t => `${faded(t < 0.4 ? 0.9 * t / 0.4 : 0.9 * (1 - t) / 0.6)};translate:0 ${n1(4 - 13 * t)}px`],
  ['.ar', 'q', 20, t => up(1.5 * swing(t))],
  ['.al', 'q', 20, t => up(1.5 * swing(t + 0.5))],
  ['.baton', 'q', 20, t => `rotate:${n1(-22 + 48 * swing(t))}deg`],
  // These two lean even at rest: their pose is on top of that.
  ['.torque', 'q', 20, t => `rotate:${n1(18 - 62 * swing(t))}deg`],
  ['.fence', 'q', 20, t => `rotate:${n1(-10 + 36 * swing(t))}deg`],
  ['.trail', 'q', 20, t => `stroke-dashoffset:${n1(-3.4 * t)}`],
  ['.cog', 'q', 20, t => `rotate:${n1(90 * t)}deg`],
  ['.back', 'q', 20, t => `rotate:${n1(-180 * t)}deg`],
  ['.nut', 'q', 20, t => `rotate:${n1(60 * t)}deg`],
  ['.toss', 'q', 20, t => up(path(t, [0, 0], [0.3, 0], [0.55, 14], [0.85, 0], [1, 0]))],
  ['.turn', 'q', 20, t => `scale:1 ${n2(path(t, [0, 1], [0.3, 1], [0.55, -1], [0.85, 1], [1, 1]))}`],
  ['.spark', 'q', 20, t => (t < 0.5 ? '' : ((u: number) => `${faded(1 - u)};translate:calc(var(--dx)*${n2(u)}) calc(var(--dy)*${n2(u)})`)(1 - (2 - 2 * t) ** 2))],
  ['.blink', 'z', 15, t => faded(1 - 0.85 * swing(t))],
  ['.b1', 'z', 15, t => faded(1 - 0.85 * swing(t + 1 / 3))],
  ['.b2', 'z', 15, t => faded(1 - 0.85 * swing(t + 2 / 3))],
  ['.glow', 'z', 15, t => faded(1 - 0.45 * swing(t))],
  ['.c-astronaut', 'z', 30, t => up(3 * swing(t))],
  ['.float,.c-explorer', 'h', 15, t => up(1.4 * swing(t))],
  ['.sea', 'h', 15, t => `translate:${n1(2 * swing(t))}px ${n1(swing(t))}px`],
  ['.sweep', 'z', 30, t => `translate:${n1(path(t, [0, 0], [0.25, -3], [0.5, -5], [0.75, -2], [1, 0]))}px ${n1(path(t, [0, 0], [0.25, 3], [0.5, 0], [0.75, -2], [1, 0]))}px`],
  ['.wink', 'z', 30, t => (t > 0.95 ? 'scale:1 .1' : '')],
  ...[0, 26, 22, 18, 14].map((late, i): Loop => [`.s${i}`, 'z', 30, at => {
    const t = (at + late / 30) % 1
    return t >= 0.15 && t < 0.6 ? '' : faded(t < 0.15 ? 6 * t : 2.25 * (1 - t))
  }]),
  // Three alike, a third of their way apart: after a second each is where the next one was.
  ...[0, 1, 2].map((i): Loop => [`.m${i}`, 'z', 10, at => {
    const t = (at + i) / 3
    return `${faded(t < 0.3 ? t / 0.6 : (1 - t) / 1.4)};translate:0 ${n1(-13 * t)}px`
  }]),
  ['.drift', 'h', 30, t => up(3 * swing(t))],
  // Half its way round is behind the island, and seen from the front it is only narrower there.
  ['.moon', 'z', 60, t => `scale:${n2(Math.cos(t * 2 * Math.PI))} 1`],
  ['.draw', 'z', 60, t => (t >= 0.5 && t <= 0.9 ? '' : `stroke-dashoffset:${n1(path(t, [0, 80], [0.5, 0], [0.9, 0], [1, -80]))}`)],
  ...[0, 1, 2, 3, 4, 5, 6].map((i): Loop => [`.y${i}`, 'z', 60, at => {
    const t = (at - i / 12 + 1) % 1
    return t < 0.1 ? `scale:${n2(t * 10)} 1` : t > 0.92 ? `scale:${n2((1 - t) / 0.08)} 1` : ''
  }]),
]
/** What moves whether or not an island is at work: the stage itself, and what stands over it. */
const EVERYBODYS: Loop[] = [
  ['.flow', 'q', 20, t => `stroke-dashoffset:${n1(-14 * t)}`],
  ['.comet', 'q', 20, t => `stroke-dashoffset:${n1(7 - 100 * t)}`],
  ['.chip', 'h', 15, t => up(3 * swing(t))],
  ['.hot', 'q', 20, t => `translate:0 ${n1(-3 * swing(t))}px`],
  ['.think', 'z', 15, t => faded(1 - 0.85 * swing(t))],
  ['.jewel', 'z', 15, t => `scale:${n2(1 - 2 * swing(t))} 1`],
  ['.pool', 'h', 15, t => faded(1 - 0.45 * swing(t))],
  ['.halo', 'z', 20, t => `${faded(0.8 * (1 - t))};scale:${n2(1 + 0.55 * t)}`],
  ['.w0', 'h', 30, t => up(1.8 * swing(t))],
  ['.w1', 'h', 30, t => up(1.8 * swing(t + 0.5))],
  // As with the steam.
  ...[0, 1, 2].map((i): Loop => [`.r${i}`, 'z', 20, at => {
    const t = (at + i) / 3
    return `${faded(t < 0.15 ? t / 0.3 : (1 - t) / 1.7)};transform:scale(${n1(28 + 202 * t)})`
  }]),
]

const POSES = ([[HERS, 'hers'], [EVERYBODYS, 'all']] as const).flatMap(([list, whose]) => list.map(([who, clock, count, how]) => ({
  clock,
  whose,
  needs: who.split(',').map(one => one.slice(1).split(' ')[0] ?? ''),
  rules: Array.from({ length: count }, (_, i): [when: string, rule: string] => {
    const css = how(i / count)
    return [Array.from({ length: CLOCKS[clock].poses / count }, (_, turn) => `.${clock}${i + turn * count}`).join(','), css && `${who}{${css}}`]
  }).filter(([, rule]) => rule),
})))

/**
 * The loops of whatever `world` holds, as poses changed all at once. The browser paints the whole
 * picture for each change, so a loop costs as many paintings as the screen has frames, up to 165 a
 * second, and these cost 20. A paused loop moved by hand is no way out: it still wakes on every frame.
 * `isBrief` leaves out what is slow, for a stage so full that its picture would be past the app's limit.
 * Each pose names what it moves: one variable that everybody inherits would have every shape looked at again.
 */
export const posesCss = (world: string, isBrief = false): string => {
  const here = new Set([...world.matchAll(/class="([^"]+)"/g)].flatMap(found => (found[1] ?? '').split(' ')))
  const poses = new Map<string, { hers: string; all: string }>()
  for (const { clock, whose, needs, rules } of POSES) {
    if ((isBrief && clock !== 'q') || !needs.some(one => here.has(one))) continue
    for (const [when, rule] of rules) {
      const pose = poses.get(when) ?? { hers: '', all: '' }
      pose[whose] += rule
      poses.set(when, pose)
    }
  }
  // The quick ones last: an alert's bob is over its chip's own.
  return [...poses].sort(([a], [b]) => Number(a.startsWith('.q')) - Number(b.startsWith('.q'))).map(([when, { hers, all }]) => `${when}{${hers && `.on{${hers}}`}${all}}`).join('') + '.c-astronaut :is(.la,.lb,.bd){translate:none!important}'
}

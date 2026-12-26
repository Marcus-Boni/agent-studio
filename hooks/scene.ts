// The stage: islands laid out in the dark, the camera that frames them, and the
// labels that float over them. `scene` is pure: same shot in, same SVG out.
//
// What the picture costs is up to its Motion. The app paints all of it for every
// frame, and a loop makes a frame each time the screen has room for one, up to 165
// a second. So full motion is for whoever looks; the rest of the time the same
// loops go in poses, 20 a second.

import type { Act, World } from '../types'
import { ACCENT, CAST_CSS, FLAT_CSS, CLOCKS, STATE, STILL_CSS, STUDIO, crab, diorama, ghost, posesCss } from './cast'
import type { Art, Costume, Status } from './cast'
import { SKY, SPACE } from './space'
import { ENGINE_CSS, YAW, assets, board, flatten, gem, group, liveBoard, livePlane, num, pooled, project, scatter, shade, unpooled, xml } from './voxel'

/** What is around the islands: `back` stays put on screen, `ground` lies under them around where the camera looks, or around the maestro. */
export type Sky = { css: string; defs: string; back: (w: number, h: number) => string; ground: (camera: Spot, home: Spot) => string }

const circles = (at: Spot, attributes: string, rings: readonly (readonly [r: number, wide: number, opacity: number])[]): string =>
  `<g transform="translate(${num(at.x)} ${num(at.z)})" fill="none" ${attributes}>${rings.map(([r, wide, o]) => `<circle r="${r}" stroke-width="${wide}" stroke-opacity="${o}"/>`).join('')}</g>`

const HOUSE: Sky = {
  css: '',
  defs: `<pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r=".7" fill="var(--dot)"/></pattern>`,
  back: () => '',
  // The dots thin out ring by ring, none over another: a mask, or rings that overlap, take longer to paint than all the islands.
  ground: camera => circles(camera, 'stroke="url(#dots)"', [[80, 160, 0.8], [197.5, 75, 0.6], [272.5, 75, 0.4], [347.5, 75, 0.2]]),
}
const WORLDS: Record<World, { art: Art; sky: Sky }> = { studio: { art: STUDIO, sky: HOUSE }, space: { art: SPACE, sky: SKY } }

/** The main conversation's place on stage, among agents' ids. */
export const HUB = 'hub'

export type Icon = Act | 'alert'

export type Actor = {
  id: string
  costume: Costume
  title: string
  status: Status
  chip?: { icon: Icon; text: string }
  /** 0 to 1, when the agent reports steps. */
  progress?: number
  parent?: string
  bornAt: number
  endedAt?: number
}

/** `lift` raises the picture, in world units on screen, to centre what stands above the floor. */
export type Camera = { x: number; z: number; lift: number; zoom: number }

/**
 * `tour`: the camera looks around in 3D and everyone moves. `near`: everyone moves, the camera
 * rests. `far`: they move as much, in 20 poses a second. `still`: nothing moves but what comes and goes.
 */
export type Motion = 'tour' | 'near' | 'far' | 'still'

export type Shot = {
  world: World
  w: number
  h: number
  /** Milliseconds since the epoch; keeps loops in phase from one drawing to the next. */
  at: number
  actors: Actor[]
  maestro: { chip?: Actor['chip']; ratio: number }
  /** Somebody is at work. */
  isLive: boolean
  motion: Motion
  /** When the camera set off on its tour. */
  openedAt: number
  /** Less motion was asked for: nothing may move, not even what comes and goes. */
  isCalm: boolean
  camera: { from: Camera; to: Camera; movedAt: number }
  /** Where islands stood before the camera moved, when the stage was laid out again. */
  was?: ReadonlyMap<string, Spot>
  light?: Light
  /** Says who called the one under the light. */
  sign?: Sign
}

/** How far in the dark an island is, and how far up under the light: 0 to 1. */
type Pose = { dim: number; up: number }
/** The house lights go down around the island under the pointer (`id`), or come back; `from` is how each stood before. */
export type Light = { id?: string; at: number; from: ReadonlyMap<string, Pose> }
export type Sign = { line: { name: string; color: string }[]; note: string }

export const LIGHT_MS = 320
const REST: Pose = { dim: 0, up: 0 }

/** Who called `id`, from the maestro down to itself, and whom it called; one whose caller is not on stage hangs from the maestro. */
export const kinOf = (actors: readonly Pick<Actor, 'id' | 'parent' | 'status'>[], id: string): { line: string[]; called: string[] } => {
  const callers = new Map(actors.filter(a => a.status !== 'planned').map(a => [a.id, a.parent]))
  const callerOf = (one: string): string => {
    const caller = callers.get(one)
    return caller !== undefined && callers.has(caller) ? caller : HUB
  }
  const line = [id]
  while (line[0] !== undefined && line[0] !== HUB) {
    const caller = callerOf(line[0])
    line.unshift(line.includes(caller) ? HUB : caller)
  }
  return { line, called: [...callers.keys()].filter(one => one !== id && callerOf(one) === id) }
}

/** Everyone, each under whoever called it, and how deep. */
export const treeOf = <A extends Pick<Actor, 'id' | 'parent' | 'status'>>(actors: readonly A[]): { actor: A; depth: number }[] => {
  const seen = new Set<string>()
  const under = (id: string, depth: number): { actor: A; depth: number }[] =>
    kinOf(actors, id).called.flatMap(one => {
      const actor = actors.find(a => a.id === one)
      if (!actor || seen.has(one)) return []
      seen.add(one)
      return [{ actor, depth }, ...under(one, depth + 1)]
    })
  const called = under(HUB, 0)
  return [...called, ...actors.filter(a => !seen.has(a.id)).map(actor => ({ actor, depth: 0 }))]
}

/** Where the light leaves each island in the end; the key '' is the room itself. */
const aims = (actors: readonly Actor[], id: string | undefined): Map<string, Pose> => {
  const { line, called } = id === undefined ? { line: [], called: [] } : kinOf(actors, id)
  const kin = new Set([...line, ...called])
  return new Map(['', HUB, ...actors.map(a => a.id)].map(one => [one, { dim: id === undefined || kin.has(one) ? 0 : 1, up: id !== undefined && one === id ? 1 : 0 }]))
}

/** How every island stands at a moment, so that a light that moves on early starts from there. */
export const posesAt = (actors: readonly Actor[], light: Light | undefined, at: number): Map<string, Pose> => {
  const part = light ? Math.min(1, Math.max(0, at - light.at) / LIGHT_MS) : 1
  const eased = 1 - (1 - part) ** 3
  return new Map([...aims(actors, light?.id)].map(([id, to]) => {
    const from = light?.from.get(id) ?? REST
    return [id, { dim: from.dim + (to.dim - from.dim) * eased, up: from.up + (to.up - from.up) * eased }]
  }))
}

export const MAX_ISLANDS = 12
const STEP = 74
const FONT = "'Segoe UI Variable Text','Segoe UI',-apple-system,BlinkMacSystemFont,sans-serif"

export type Spot = { x: number; z: number }

/** Bricks of islands, nearest rows last; `spread` is how far a row may reach sideways. */
const cells = (count: number, spread: number): Spot[] => {
  const out: Spot[] = []
  for (let row = 0; out.length < count; row++) {
    const reach = Math.min(row, spread)
    for (let side = 0; side <= reach; side++) {
      if ((row + side) % 2) continue
      for (const lean of side ? [-side, side] : [0]) {
        if (out.length < count) out.push({ x: ((row + lean) / 2) * STEP, z: ((row - lean) / 2) * STEP })
      }
    }
  }
  return out
}

const frame = (spots: Spot[], w: number, h: number): Camera => {
  const xs = spots.map(p => p.x)
  const zs = spots.map(p => p.z)
  const x = (Math.min(...xs) + Math.max(...xs)) / 2
  const z = (Math.min(...zs) + Math.max(...zs)) / 2
  let reach = 0
  let top = 0
  let bottom = 0
  for (const yaw of [YAW.min, YAW.rest, YAW.max]) {
    for (const p of spots) {
      for (const [dx, y, dz] of [[-24, 0, 24], [24, 0, -24], [24, -14, 24], [0, 50, 0]] as const) {
        const [sx, sy] = project(p.x + dx - x, y, p.z + dz - z, yaw)
        reach = Math.max(reach, Math.abs(sx))
        top = Math.min(top, sy)
        bottom = Math.max(bottom, sy)
      }
    }
  }
  return { x, z, lift: -(top + bottom) / 2, zoom: Math.min(w / 2 / reach, h / (bottom - top), 4) }
}

/** A part of the picture, `size` percent of the one that holds it: an island's, or cut into others, or a gap. */
export type Hit = { size: number; id?: string; parts?: Hit[]; isDown?: true }

// Half of what an island and its crab take up on screen, in world units: the app tints the whole of it under the pointer.
const REACH = { x: 32, y: 32 }
/** The middle of what stands there: an agent's backdrop is taller than its crab, the maestro has none. */
export const MIDDLE = { maestro: 0, agent: 8 }

type Placed = { id: string; x: number; y: number }
type Area = { x: number; y: number; w: number; h: number }
/** Cuts at the widest gap until each island has a room, then centres it there. */
const cut = (placed: Placed[], area: Area, zoom: number, size: number): Hit => {
  const [first] = placed
  if (!first) return { size }
  if (placed.length === 1) {
    const half = (at: number, from: number, long: number, reach: number): number => Math.max(0, Math.min(reach * zoom, at - from, from + long - at))
    const [rx, ry] = [half(first.x, area.x, area.w, REACH.x), half(first.y, area.y, area.h, REACH.y)]
    const around = (from: number, long: number, middle: (size: number) => Hit, half: number): Hit[] => {
      const [before, inside] = [((from - half) / long) * 100, ((half * 2) / long) * 100]
      return [{ size: before }, middle(inside), { size: 100 - before - inside }]
    }
    const across = around(first.x - area.x, area.w, wide => ({ size: wide, id: first.id }), rx)
    return { size, isDown: true, parts: around(first.y - area.y, area.h, tall => ({ size: tall, parts: across }), ry) }
  }
  const gaps = (['x', 'y'] as const).flatMap(axis => {
    const line = [...placed].sort((a, b) => a[axis] - b[axis])
    return line.slice(1).map((p, i) => ({ axis, from: line[i]?.[axis] ?? 0, to: p[axis] }))
  })
  const { axis, from, to } = gaps.reduce((best, gap) => (gap.to - gap.from > best.to - best.from ? gap : best))
  const edge = (from + to) / 2
  const [near, far] = [placed.filter(p => p[axis] < edge), placed.filter(p => p[axis] >= edge)]
  if (axis === 'x') {
    const part = ((edge - area.x) / area.w) * 100
    return { size, parts: [cut(near, { ...area, w: edge - area.x }, zoom, part), cut(far, { ...area, x: edge, w: area.x + area.w - edge }, zoom, 100 - part)] }
  }
  const part = ((edge - area.y) / area.h) * 100
  return { size, isDown: true, parts: [cut(near, { ...area, h: edge - area.y }, zoom, part), cut(far, { ...area, y: edge, h: area.y + area.h - edge }, zoom, 100 - part)] }
}

/** Where a press on the wide shot lands, with the camera at `yaw`. */
export const hits = (ids: readonly string[], w: number, h: number, yaw: number): Hit => {
  const { spots, overview: c } = layout(ids.length - 1, w, h)
  const placed = ids.map((id, i) => {
    const spot = spots[i] ?? { x: 0, z: 0 }
    const [sx, sy] = project(spot.x - c.x, i ? MIDDLE.agent : MIDDLE.maestro, spot.z - c.z, yaw)
    return { id, x: w / 2 + sx * c.zoom, y: h / 2 + (sy + c.lift) * c.zoom }
  })
  return cut(placed, { x: 0, y: 0, w, h }, c.zoom, 100)
}

/** Cable from one island to another in unit steps, zigzagging so it stays under the islands between them. */
const cable = (from: Spot, to: Spot, lane: number): string => {
  let { x, z } = from
  let d = `M${num(x + lane)} ${num(z + lane)}`
  let isAlongX = false
  while (x !== to.x || z !== to.z) {
    const ahead = Math.abs(to.x - x) - Math.abs(to.z - z)
    isAlongX = ahead ? ahead > 0 : !isAlongX
    if (isAlongX) x += Math.sign(to.x - x) * STEP
    else z += Math.sign(to.z - z) * STEP
    d += `L${num(x + lane)} ${num(z + lane)}`
  }
  return d
}

/** Where each island stands (the maestro first) and the camera that shows them all. */
export const layout = (count: number, w: number, h: number): { spots: Spot[]; overview: Camera } =>
  [1, 2, 3, 4]
    .map(spread => {
      const spots = cells(count + 1, spread)
      return { spots, overview: frame(spots, w, h) }
    })
    .reduce((best, one) => (one.overview.zoom > best.overview.zoom + 0.01 ? one : best))

export const closeUp = (spot: Spot, w: number, h: number): Camera => ({ ...spot, lift: 13, zoom: Math.min(w / 92, h / 92) })

const ICONS: Record<Icon, string> = {
  read: 'M4 1.8Q2.5.8.8 1.2v5Q2.5 5.8 4 6.8 5.5 5.8 7.2 6.2v-5Q5.5.8 4 1.8zv5',
  search: 'M5.6 3.3a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0zM5 5l2.2 2.2',
  edit: 'M1 7l.5-1.9L5.7.9l1.4 1.4L2.9 6.5zM4.8 1.8l1.4 1.4',
  run: 'M1.2 1.8L3.6 4 1.2 6.2M4.4 6.4h2.6',
  web: 'M7.2 4a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0zM.8 4h6.4M4 .8q-2.6 3.2 0 6.4 2.6-3.2 0-6.4',
  agent: 'M5.2 2.3a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0zM1.2 7q.2-2.6 2.7-2.6T6.6 7',
  think: 'M1.3 4h.01M4 4h.01M6.7 4h.01',
  alert: 'M4 1.2v3.6M4 6.8h.01',
  tool: 'M4.3 3.7a1.9 1.9 0 0 0 2.7-2.2L5.9 2.6 5.1 2.5 5 1.7 6.1.8A1.9 1.9 0 0 0 3.9 3.3L1 6.2l.8.8z',
}

const WIDE = /[MWmw@%ÇÃÕ]/
const NARROW = /[\s.,:;'|!iljtfrI1()[\]/]/
const measure = (s: string, size: number): number =>
  [...s].reduce((sum, ch) => sum + (/[^\0-ɏ‐-…]/.test(ch) ? 1 : WIDE.test(ch) ? 0.82 : NARROW.test(ch) ? 0.3 : 0.54), 0) * size

export const fit = (s: string, size: number, max: number): string => {
  if (measure(s, size) <= max) return s
  let out = ''
  for (const ch of s) {
    if (measure(out + ch + '…', size) > max) break
    out += ch
  }
  return out.trimEnd() + '…'
}

/**
 * What an agent is doing, the same size on screen at any zoom and no wider than
 * the gap to the next island: with little room, the icon alone. Near an edge of
 * the picture the box leans inwards while its tip stays over the agent.
 */
const chip = (accent: string, c: NonNullable<Actor['chip']>, spot: Spot, camera: Camera, width: number): string => {
  const room = STEP * Math.SQRT2 * camera.zoom - 42
  const text = room < 84 ? '' : fit(c.text, 11, Math.min(132, room))
  const w = text ? measure(text, 11) + 31 : 22
  const xs = [YAW.min, YAW.max].map(yaw => project(spot.x - camera.x, 0, spot.z - camera.z, yaw)[0] * camera.zoom)
  const over = (edge: number): number => Math.max(0, edge + w / 2 + 8 - width / 2)
  const lean = Math.max(12 - w / 2, Math.min(w / 2 - 12, over(-Math.min(...xs)) - over(Math.max(...xs))))
  const left = lean - w / 2
  return (
    `<g class="even"><g class="chip${c.icon === 'alert' ? ' hot' : ''}"><rect class="glass" x="${num(left)}" y="-22" width="${num(w)}" height="21" rx="10.5" stroke="${accent}"/><path class="glass" d="M-4.5-1.6L0 3.4 4.5-1.6z"/>` +
    `<path class="icon ${c.icon}" transform="translate(${num(left + (text ? 8 : 5.8))} -16.6) scale(1.3)" d="${ICONS[c.icon]}" stroke="${accent}"/>${text && `<text x="${num(left + 23)}" y="-7.6" font-size="11">${xml(text)}</text>`}</g></g>`
  )
}

const ALERT = '#F7B32B'
const RIM: Partial<Record<Status, string>> = { done: '#5FBF8F', failed: '#D9534A' }

/** The task's name, engraved on the island's front under a rim that fills with its progress. */
const nameplate = (a: Actor): string => {
  const isPlanned = a.status === 'planned'
  const rim = RIM[a.status] ?? ACCENT[a.costume]
  const filled = a.status === 'running' ? Math.min(1, Math.max(0, a.progress ?? 1)) : 1
  const bar = isPlanned ? '' : `<rect width="44" height="1.3" fill="${shade(rim, -0.6)}"/><rect width="${num(44 * filled)}" height="1.3" fill="${rim}"/>`
  return livePlane('l', -22, 0, 22, `${bar}<text class="${isPlanned ? 'name later' : 'name'}" x="2" y="6.2">${xml(fit(a.title, 4.3, 40))}</text>`)
}

const BADGE = {
  done: '<circle r="8.5" fill="#2E9E6B"/><path d="M-3.8.2l2.7 2.7L4-2.7" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  failed: '<circle r="8.5" fill="#D9534A"/><path d="M-3-3l6 6M3-3l-6 6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
}

const BITS = Array.from({ length: 18 }, (_, i) => {
  const angle = scatter(i, 1) * Math.PI * 2
  const dx = Math.cos(angle) * (10 + scatter(i, 2) * 16)
  const dy = -12 - scatter(i, 3) * 18
  const color = ['#F5C542', '#5FBF8F', '#4C9BEA', '#D97757', '#9A8CF2'][i % 5]
  return `<rect class="bit" width="1.8" height="1.1" fill="${color}" style="--dx:${num(dx)}px;--dy:${num(dy)}px"/>`
}).join('')
/** Everybody's is the same drawing, written once however many finish together; only its age is their own. */
const confetti = (since: number): string => `<i style="--age:${since}s">${board(0, 22, 0, BITS)}</i>`

const zoomTo = (c: Camera): string => `transform:scale(${String(Math.round(c.zoom * 1e4) / 1e4)}) translateY(${num(c.lift)}px)`
const evenTo = (c: Camera): string => `transform:scale(${String(Math.round(1e4 / c.zoom) / 1e4)})`
/** A step along the ground: in the world, or on screen when the picture is flat. */
const along = (x: number, z: number, isFlat: boolean): [string, string, string] => {
  const [sx, sy] = project(x, 0, z, YAW.rest)
  return isFlat ? [num(sx), num(sy), '0'] : [num(x), '0', num(z)]
}
const panTo = (c: Camera, isFlat: boolean): string => `transform:translate3d(${along(-c.x, -c.z, isFlat).map(v => `${v}px`).join(',')})`

const seconds = (ms: number): string => num(ms / 1000)

const STAGE_CSS = `
svg{--ink:#2B2723;--sky:#F2EDE3;--deep:#DDD5C6;--dot:#B9AF9C;--glass:#FFFDF8;color-scheme:light dark;font-family:${FONT}}
@media (prefers-color-scheme:dark){svg{--ink:#F3EEE4;--sky:#232120;--deep:#121110;--dot:#4A4540;--glass:#1B1918}}
.in{animation:drop 1s cubic-bezier(.2,1.3,.4,1) both}@keyframes drop{from{transform:translateY(-90px) scale3d(.01,.01,.01)}}
@keyframes glide{from{transform:translate3d(var(--dx),var(--dy),var(--dz))}}
.live .sway{animation:hang 6s ease-in-out infinite}@keyframes hang{50%{transform:translateY(-1.8px)}}
.glass{fill:var(--glass);fill-opacity:.94}rect.glass{stroke-width:1.2;stroke-opacity:.75}
text{fill:var(--ink)}.name{font-size:4.3px;font-weight:600;fill:#F6F1E7}.later{fill:var(--ink);opacity:.6}
.icon{fill:none;stroke-width:1.1;stroke-linecap:round;stroke-linejoin:round}.think{stroke-width:2}
.hot .glass{fill:#F7B32B;fill-opacity:1}.hot text{fill:#2B2723;font-weight:600}.hot .icon{stroke:#2B2723;stroke-width:1.7}
.live .chip{animation:chip 3s ease-in-out infinite var(--now)}@keyframes chip{50%{transform:translateY(-3px)}}.live .hot{animation-duration:1s}
.live .think{animation:blink 1.5s ease-in-out infinite var(--now)}.live .jewel{animation:jewel 1.5s ease-in-out infinite var(--now)}@keyframes jewel{50%{transform:scaleX(-1)}}
.live .flow{animation:flow 1s linear infinite var(--now)}@keyframes flow{to{stroke-dashoffset:-14}}
.live .pool{animation:pool 3s ease-in-out infinite var(--now)}@keyframes pool{50%{opacity:.55}}
.ripple{transform:scale(0);opacity:0}.live .ripple{animation:ripple 6s linear infinite}@keyframes ripple{0%{transform:scale(28);opacity:0}15%{opacity:.5}100%{transform:scale(230);opacity:0}}
.bit{opacity:0;animation:burst 1.7s cubic-bezier(.1,.7,.4,1) both;animation-delay:calc(var(--age)*-1)}
@keyframes burst{0%{opacity:0;transform:none}8%{opacity:1}60%{opacity:1;transform:translate(var(--dx),var(--dy)) rotate(260deg)}100%{opacity:0;transform:translate(calc(var(--dx)*1.2),calc(var(--dy) + 26px)) rotate(520deg)}}
.mote{width:.9px;height:.9px;border-radius:50%;background:var(--ink);opacity:0}.live .mote{animation:mote 12s linear infinite}@keyframes mote{0%,100%{opacity:0}20%,80%{opacity:.45}50%{transform:translateY(-14px)}}`

// How much of an island and of the ground goes when the light is on another.
const DARK = 0.76
const DUSK = 0.72
// `--k` is how far up under the light an island is: the lift and the glow along its outline both follow it.
const LIGHT_CSS = `
@property --k{syntax:'&lt;number&gt;';inherits:true;initial-value:0}
.lamp{--k:var(--k1,0);opacity:var(--o1);animation:lamp ${LIGHT_MS}ms cubic-bezier(.33,1,.68,1) var(--since) both}@keyframes lamp{from{--k:var(--k0,0);opacity:var(--o0)}}
.rim{--c:color-mix(in srgb,var(--a) calc(var(--k)*100%),transparent);filter:drop-shadow(0 0 1.1px var(--c)) drop-shadow(0 0 1.1px var(--c)) drop-shadow(0 0 8px var(--c))}
.rise{transform:translateY(calc(var(--k)*-7px)) scale3d(calc(1 + var(--k)*.06),calc(1 + var(--k)*.06),calc(1 + var(--k)*.06))}.lift{transform:translateY(calc(var(--k)*-9px))}
.live .comet{animation:comet 1s linear infinite var(--now)}@keyframes comet{from{stroke-dashoffset:7}to{stroke-dashoffset:-93}}
.halo{opacity:0}.live .halo{animation:halo 2s linear infinite var(--now)}@keyframes halo{from{opacity:.8;transform:scale(1)}to{opacity:0;transform:scale(1.55)}}
.sign{animation:sign ${LIGHT_MS}ms cubic-bezier(.33,1,.68,1) var(--since) both}@keyframes sign{from{opacity:0;transform:translateY(8px)}}`

/** The chain of who called whom, along the foot of the picture, and what a press does. */
const signpost = (sign: Sign, w: number, h: number): string => {
  const [size, gap, dot] = [13, 20, 13]
  const room = Math.min(w - 56, 640)
  // With little room the far end of the chain goes first: who called this one matters most.
  const near = sign.line.slice(-Math.max(2, Math.floor((room + gap) / (84 + gap + dot))))
  const chain = near.length < sign.line.length ? [{ name: '…', color: ACCENT.maestro }, ...near] : near
  // Short names leave what they do not use to the long ones.
  const share = chain.map(one => measure(one.name, size)).sort((a, b) => a - b).reduce(
    (most, long, i) => (long < most ? most + (most - long) / Math.max(1, chain.length - i - 1) : most),
    (room - gap * (chain.length - 1)) / chain.length - dot,
  )
  const names = chain.map(one => fit(one.name, size, share))
  const wide = Math.max(names.reduce((sum, name) => sum + measure(name, size) * 1.06 + dot + gap, -gap), measure(sign.note, 11))
  let x = (w - wide) / 2
  const line = names.map((name, i) => {
    const at = x
    const isLast = i === names.length - 1
    x += dot + measure(name, size) * 1.06 + gap
    return `<circle cx="${num(at + 4)}" cy="20" r="4" fill="${chain[i]?.color ?? ACCENT.maestro}"/><text x="${num(at + dot)}" y="24.5" font-size="${size}"${isLast ? ' font-weight="600"' : ''}>${xml(name)}</text>` +
      (isLast ? '' : `<path d="M${num(x - gap / 2 - 5)} 16.5l3.5 3.5-3.5 3.5" fill="none" stroke="var(--ink)" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`)
  }).join('')
  return `<g transform="translate(0 ${h - 66})"><g class="sign"><rect class="glass" x="${num((w - wide) / 2 - 16)}" y="0" width="${num(wide + 32)}" height="52" rx="16" stroke="${sign.line[sign.line.length - 1]?.color ?? ACCENT.maestro}"/>${line}<text x="${num((w - wide) / 2)}" y="42" font-size="11" opacity=".7">${xml(sign.note)}</text></g></g>`
}

/** A sheet without its loops, and what comes and goes still in it. */
const settled = (css: string): string => css.replace(/\.live [^{}]+\{[^{}]*\}/g, '')

/** Turns the poses: the class steps through them, and between two steps the picture sleeps. */
const posed = (world: string, at: number): string =>
  Object.entries(CLOCKS).reduce((inner, [name, { poses, ms }]) => {
    const names = Array.from({ length: poses }, (_, i) => `${name}${(Math.floor(at / ms) + i) % poses}`)
    return `<g class="${names[0]}"><animate attributeName="class" calcMode="discrete" values="${names.join(';')}" dur="${poses * ms}ms" repeatCount="indefinite"/>${inner}</g>`
  }, world)

// The app refuses a picture of 131,072 characters, and the whole pane with it.
const MAX_PICTURE = 131_000

// A browser does not tell a picture that less motion was asked for, so the caller does.
const CALM = '*{animation:none!important}'

/**
 * An island depends on its costume and world alone, and building and flattening it was most of what a
 * picture cost, so each form of it is made once. Flattening it again with the rest leaves it as it is.
 */
const models = new Map<string, string>()
export const islandOf = (world: World, costume: Costume | 'ghost', form: '3d' | 'flat' | 'posed'): string => {
  const key = `${world} ${costume} ${form}`
  let drawn = models.get(key)
  if (drawn !== undefined) return drawn
  const built = costume === 'ghost' ? ghost() : diorama(costume, WORLDS[world].art)
  drawn = form === '3d' ? built : flatten(form === 'posed' ? unpooled(built) : built)
  models.set(key, drawn)
  return drawn
}

export const scene = (shot: Shot): string => {
  const { w, h, camera, motion } = shot
  const { sky } = WORLDS[shot.world]
  const isFlat = motion !== 'tour'
  const isMoving = motion === 'tour' || motion === 'near'
  const actors = shot.actors.slice(0, MAX_ISLANDS)
  const { spots } = layout(actors.length, w, h)
  const home = spots[0] ?? { x: 0, z: 0 }
  const spotOf = new Map(actors.map((a, i) => [a.id, spots[i + 1] ?? home]))
  const move = (name: string) => `animation:${name} 1.1s cubic-bezier(.65,0,.2,1) -${seconds(Math.max(0, shot.at - camera.movedAt))}s both`

  // Under a light the stage is drawn in layers, each flat on the screen: there is no
  // perspective, so nothing moves, and a layer can fade or glow along its own outline.
  const light = shot.light && (shot.light.id !== undefined || shot.at - shot.light.at < LIGHT_MS) ? shot.light : undefined
  const aim = aims(actors, light?.id)
  const shotFrom = (inner: string): string =>
    isFlat ? `<g transform="translate(${w / 2} ${h / 2})"><g class="zoom"><g class="pan">${flatten(inner)}</g></g></g>` : `<i class="zoom"><i class="tilt"><i class="pan">${inner}</i></i></i>`
  const layer = (attributes: string, inner: string): string => (isFlat ? `<g ${attributes}>${inner}</g>` : `<i ${attributes}>${inner}</i>`)
  const lamp = (id: string, inner: string, outline = ''): string => {
    const [from, to] = [light?.from.get(id) ?? REST, aim.get(id) ?? REST]
    if (!from.dim && !to.dim && !from.up && !to.up) return shotFrom(inner)
    return layer(`class="lamp${outline && ' rim'}" style="--k0:${num(from.up)};--k1:${num(to.up)};--o0:${num(1 - from.dim * DARK)};--o1:${num(1 - to.dim * DARK)}${outline && `;--a:${outline}`}"`, shotFrom(inner))
  }

  // The light itself: a beam from above, the ground it lands on, and the cables it runs along, from caller to called.
  const beam = (id: string): string => {
    const from = light?.from.get(id)?.up ?? 0
    const to = aim.get(id)?.up ?? 0
    if (!id || (!from && !to)) return ''
    const spot = spotOf.get(id) ?? home
    const { line, called } = kinOf(actors, id)
    const run = [...line, ...called].map(one => wires.get(one)).map(wire => wire &&
      `<path d="${wire.d}" stroke="${wire.accent}" stroke-width="9" stroke-opacity=".22"/><path d="${wire.d}" stroke="${wire.accent}" stroke-width="2.6"/><path class="comet" pathLength="100" d="${wire.d}" stroke="#FFF8EA" stroke-width="2.6" stroke-dasharray="7 93"/>`).join('')
    const costume = actors.find(a => a.id === id)?.costume ?? 'maestro'
    const color = ACCENT[costume]
    const tall = num(h / camera.to.zoom)
    const land = `<g transform="translate(${num(spot.x)} ${num(spot.z)})"><circle r="60" fill="url(#p-${costume})"/><circle r="40" fill="none" stroke="${color}" stroke-width="1" stroke-opacity=".7"/><circle class="halo" r="40" fill="none" stroke="${color}" stroke-width="1"/></g>`
    return layer(`class="lamp" style="--o0:${num(from)};--o1:${num(to)}"`, shotFrom(
      livePlane('t', 0, -26, 0, `<g fill="none" stroke-linejoin="round" stroke-linecap="round">${run}</g>${land}`) +
      liveBoard(spot.x, -12, spot.z, `<linearGradient id="b-${costume}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".5"/><stop offset="1" stop-color="${color}" stop-opacity=".05"/></linearGradient><path d="M-7-${tall}H7L36 0A36 18 0 0 1-36 0z" fill="url(#b-${costume})"/>`),
    ))
  }

  const model = (costume: Costume | 'ghost', isMoving: boolean): string => islandOf(shot.world, costume, !isFlat ? '3d' : motion === 'far' && isMoving ? 'posed' : 'flat')
  const cables: string[] = []
  const wires = new Map<string, { d: string; accent: string }>()
  const pools: string[] = [`<circle class="pool" cx="${home.x}" cy="${home.z}" r="58" fill="url(#p-maestro)"/>`]
  const used = new Set<Costume>(['maestro'])
  const islands: { id: string; depth: number; color: string; svg: string }[] = []
  const labels: { id: string; svg: string }[] = []
  const urgent: { id: string; svg: string }[] = []

  actors.forEach((a, i) => {
    const spot = spotOf.get(a.id) ?? home
    const from = (a.parent && spotOf.get(a.parent)) || home
    const accent = ACCENT[a.costume]
    const isRunning = a.status === 'running'
    const isAlert = isRunning && a.chip?.icon === 'alert'
    const born = Math.max(0, shot.at - a.bornAt)
    const d = cable(from, spot, ((i % 5) - 2) * 3)
    used.add(a.costume)
    cables.push(`<path d="${d}" stroke="var(--dot)" stroke-width="1.2" stroke-opacity=".5"/>`)
    if (isRunning) {
      cables.push(`<path d="${d}" stroke="${accent}" stroke-width="4" stroke-opacity=".14"/><path class="flow" d="${d}" stroke="${accent}" stroke-width="1.7" stroke-dasharray="4 10"/>`)
      pools.push(`<circle class="pool" cx="${spot.x}" cy="${spot.z}" r="50" fill="url(#p-${a.costume})"/>`)
    }
    pools.push(`<circle cx="${spot.x}" cy="${spot.z}" r="30" fill="url(#shade)"/>`)
    wires.set(a.id, { d, accent })
    const above =
      a.status === 'running' ? group(0, 31, 0, gem(isAlert ? ALERT : accent))
      : a.status === 'planned' ? ''
      : liveBoard(0, 30, 0, `<g transform="scale(.62)">${BADGE[a.status]}</g>`)
    const party = a.status === 'done' && a.endedAt !== undefined && shot.at - a.endedAt < 4000 ? confetti((shot.at - a.endedAt) / 1000) : ''
    const old = shot.was?.get(a.id) ?? spot
    const [dx, dy, dz] = along(old.x - spot.x, old.z - spot.z, isFlat)
    const glide = old.x === spot.x && old.z === spot.z ? '' : `--dx:${dx}px;--dy:${dy}px;--dz:${dz}px;${move('glide')}`
    islands.push({
      id: a.id,
      depth: spot.x + spot.z,
      color: accent,
      svg: group(
        spot.x, 0, spot.z,
        `<i class="rise" style="${glide}"><i class="in" style="animation-delay:-${seconds(born)}s"><i class="sway w${i % 2}${isRunning ? ' on' : ''}" style="${STATE[a.status]}${isAlert ? ';--up:1' : ''};animation-delay:calc(var(--now) - ${(i % 2) * 3}s)">` +
          `${a.status === 'planned' ? model('ghost', false) : model(a.costume, isRunning)}${nameplate(a)}${above}${party}</i></i></i>`,
      ),
    })
    if (a.chip && isRunning) (isAlert ? urgent : labels).push({ id: a.id, svg: `<i class="lift">${liveBoard(spot.x, 38, spot.z, chip(isAlert ? ALERT : accent, a.chip, spot, camera.to, w))}</i>` })
  })

  const isAsked = shot.maestro.chip?.icon === 'alert'
  if (shot.maestro.chip && shot.isLive) (isAsked ? urgent : labels).push({ id: HUB, svg: `<i class="lift">${liveBoard(home.x, 34, home.z, chip(isAsked ? ALERT : ACCENT.maestro, shot.maestro.chip, home, camera.to, w))}</i>` })
  islands.push({
    id: HUB,
    depth: home.x + home.z,
    color: ACCENT.maestro,
    svg: group(home.x, 0, home.z, `<i class="rise"><i class="sway w0${shot.isLive ? ' on' : ''}" style="${STATE[shot.isLive ? 'running' : 'done']}${isAsked ? ';--up:1' : ''};--done:${num(shot.maestro.ratio * 100)};animation-delay:var(--now)">${model('maestro', shot.isLive)}</i></i>`),
  })
  islands.sort((a, b) => a.depth - b.depth)

  const motes = Array.from({ length: 16 }, (_, i) =>
    group(camera.to.x + (scatter(i, 4) - 0.5) * 260, scatter(i, 5) * 70 - 16, camera.to.z + (scatter(i, 6) - 0.5) * 260, `<b class="mote" style="animation-delay:calc(var(--now) - ${num(scatter(i, 8) * 12)}s)"/>`),
  ).join('')

  const ripples = [0, 2, 4]
    .map((s, i) => `<g transform="translate(${num(home.x)} ${num(home.z)})"><circle class="ripple r${i}" r="1" fill="none" stroke="${ACCENT.maestro}" stroke-width="1.2" vector-effect="non-scaling-stroke" style="animation-delay:calc(var(--now) - ${s}s)"/></g>`)
    .join('')
  const glow = [...used].map(c => `<radialGradient id="p-${c}"><stop stop-color="${ACCENT[c]}" stop-opacity=".42"/><stop offset=".5" stop-color="${ACCENT[c]}" stop-opacity=".12"/><stop offset="1" stop-color="${ACCENT[c]}" stop-opacity="0"/></radialGradient>`).join('')
  const ground = `${sky.ground(camera.to, home)}${ripples}${pools.join('')}<g fill="none" stroke-linejoin="round" stroke-linecap="round">${cables.join('')}</g>`
  const floats = [...labels, ...urgent]
  const drawn = (list: { id: string; svg: string }[], ids: string[]): string => list.filter(one => ids.includes(one.id)).map(one => one.svg).join('')
  // Islands that fade alike share a layer, the darkest at the back and the one under the light in front.
  const alike = new Map<string, string[]>()
  for (const { id } of islands) {
    const key = JSON.stringify([light?.from.get(id), aim.get(id)])
    alike.set(key, [...(alike.get(key) ?? []), id])
  }
  const layers = [...alike.values()].map(ids => ({ ids, first: ids[0] ?? HUB, to: aim.get(ids[0] ?? HUB) ?? REST })).sort((a, b) => b.to.dim - a.to.dim || a.to.up - b.to.up)
  const dusk = (style: string): string =>
    isFlat ? `<rect class="lamp" width="${w}" height="${h}" fill="var(--sky)" style="${style}"/>` : `<b class="lamp" style="width:${w}px;height:${h}px;background:var(--sky);${style}"/>`
  const plain = light
    ? shotFrom(livePlane('t', 0, -26, 0, ground)) +
      dusk(`--o0:${num((light.from.get('')?.dim ?? 0) * DUSK)};--o1:${num((aim.get('')?.dim ?? 0) * DUSK)}`) +
      [...aim.keys()].map(beam).join('') +
      layers.map(({ ids, first, to }) =>
        to.up || light.from.get(first)?.up
          ? lamp(first, drawn(islands, ids), islands.find(one => one.id === first)?.color) + lamp(first, drawn(floats, ids))
          : lamp(first, drawn(islands, ids) + drawn(floats, ids)),
      ).join('') +
      shotFrom(motes)
    : shotFrom(livePlane('t', 0, -26, 0, ground) + islands.map(one => one.svg).join('') + motes + floats.map(one => one.svg).join(''))
  // Without loops there is nothing to delay.
  const world = isMoving ? (isFlat ? pooled(plain) : plain) : pooled(plain).replace(/;?animation-delay:(?:calc\(var\(--now\) - [\d.]+s\)|var\(--now\))/g, '')
  const { css, defs } = assets(world)
  const moves = STAGE_CSS + sky.css + (light ? LIGHT_CSS : '')
  const sheet = isMoving ? moves + CAST_CSS : settled(moves) + STILL_CSS

  const picture = (poses: string): string => (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:s="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="${isMoving ? 'live' : 'still'}" style="--now:-${seconds(shot.at % 3_600_000)}s;--tour:-${seconds(Math.max(0, shot.at - shot.openedAt))}s;--since:-${seconds(light ? Math.max(0, shot.at - light.at) : 0)}s">` +
    `<style>${isFlat ? FLAT_CSS : ENGINE_CSS}${sheet}${poses}${css}${shot.isCalm ? CALM : ''}.ring{stroke-dasharray:var(--done,0) 100}` +
    `.zoom{left:${w / 2}px;top:${h / 2}px;${zoomTo(camera.to)};${move('zoom')}}.pan{${panTo(camera.to, isFlat)};${move('pan')}}.even{${evenTo(camera.to)};${move('even')}}@keyframes zoom{from{${zoomTo(camera.from)}}}@keyframes pan{from{${panTo(camera.from, isFlat)}}}@keyframes even{from{${evenTo(camera.from)}}}</style>` +
    `<defs>${defs}${glow}<radialGradient id="sky" cy=".42" r=".8"><stop stop-color="var(--sky)"/><stop offset="1" stop-color="var(--deep)"/></radialGradient>` +
    `<radialGradient id="shade"><stop stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` +
    `${sky.defs}<clipPath id="card"><rect width="${w}" height="${h}" rx="14"/></clipPath></defs>` +
    `<g clip-path="url(#card)"><rect width="${w}" height="${h}" fill="url(#sky)"/>${motion === 'far' ? posed(sky.back(w, h) + world, shot.at) : isFlat ? sky.back(w, h) + world : `${sky.back(w, h)}<foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml">${world}</div></foreignObject>`}${shot.sign && light?.id !== undefined ? signpost(shot.sign, w, h) : ''}</g></svg>`
  )
  if (motion !== 'far') return picture('')
  const whole = picture(posesCss(sky.back(w, h) + world))
  return whole.length < MAX_PICTURE ? whole : picture(posesCss(sky.back(w, h) + world, true))
}

/** A crab alone, for its row in the list. It stands still: seven that moved cost most of a processor core. */
export const portrait = (costume: Costume, status: Status, size: number, world: World): string => {
  const model = flatten(crab(costume, WORLDS[world].art))
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40" style="${STATE[status]}"${status === 'planned' ? ' opacity=".4"' : ''}>` +
    `<style>${STILL_CSS}</style><defs>${assets(model).defs}</defs><g transform="translate(20 27)">${model}</g></svg>`
  )
}

/** A picture of nothing, for a button over the stage: the app writes the name of one that holds nothing it can paint. */
export const clear = (w: number, h: number): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"/>`

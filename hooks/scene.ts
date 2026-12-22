// The stage: islands laid out in the dark, the camera that frames them, and the
// labels that float over them. `scene` is pure: same shot in, same SVG out.

import type { Act } from '../types'
import { ACCENT, CAST_CSS, STATE, crab, diorama, ghost } from './cast'
import type { Costume, Status } from './cast'
import { ENGINE_CSS, YAW, assets, gem, group, liveBoard, livePlane, num, project, shade, xml } from './voxel'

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

export type Shot = {
  w: number
  h: number
  /** Milliseconds since the epoch; keeps loops in phase from one drawing to the next. */
  at: number
  actors: Actor[]
  maestro: { chip?: Actor['chip']; ratio: number }
  isLive: boolean
  /** Less motion was asked for: the same picture, still. */
  isCalm: boolean
  camera: { from: Camera; to: Camera; movedAt: number }
  /** Where islands stood before the camera moved, when the stage was laid out again. */
  was?: ReadonlyMap<string, Spot>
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
    `<g transform="scale(${num(1 / camera.zoom)})"><g class="chip${c.icon === 'alert' ? ' hot' : ''}"><rect class="glass" x="${num(left)}" y="-22" width="${num(w)}" height="21" rx="10.5" stroke="${accent}"/><path class="glass" d="M-4.5-1.6L0 3.4 4.5-1.6z"/>` +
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

// Fixed scatter, so the same shot always draws the same picture.
const scatter = (i: number, k: number): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

const confetti = (since: number): string =>
  `<g class="burst" style="--age:${since}s">${Array.from({ length: 18 }, (_, i) => {
    const angle = scatter(i, 1) * Math.PI * 2
    const dx = Math.cos(angle) * (10 + scatter(i, 2) * 16)
    const dy = -12 - scatter(i, 3) * 18
    const color = ['#F5C542', '#5FBF8F', '#4C9BEA', '#D97757', '#9A8CF2'][i % 5]
    return `<rect class="bit" width="1.8" height="1.1" fill="${color}" style="--dx:${num(dx)}px;--dy:${num(dy)}px"/>`
  }).join('')}</g>`

const zoomTo = (c: Camera): string => `transform:scale(${String(Math.round(c.zoom * 1e4) / 1e4)}) translateY(${num(c.lift)}px)`
const panTo = (c: Camera): string => `transform:translate3d(${num(-c.x)}px,0,${num(-c.z)}px)`

const seconds = (ms: number): string => num(ms / 1000)

const STAGE_CSS = `
svg{--ink:#2B2723;--sky:#F2EDE3;--deep:#DDD5C6;--dot:#B9AF9C;--glass:#FFFDF8;color-scheme:light dark;font-family:${FONT}}
@media (prefers-color-scheme:dark){svg{--ink:#F3EEE4;--sky:#232120;--deep:#121110;--dot:#4A4540;--glass:#1B1918}}
.in{animation:drop 1s cubic-bezier(.2,1.3,.4,1) both}@keyframes drop{from{transform:translateY(-90px) scale3d(.01,.01,.01)}}
@keyframes glide{from{transform:translate3d(var(--dx),0,var(--dz))}}
.live .sway{animation:hang 6s ease-in-out infinite}@keyframes hang{50%{transform:translateY(-1.8px)}}
.glass{fill:var(--glass);fill-opacity:.94}rect.glass{stroke-width:1.2;stroke-opacity:.75}
text{fill:var(--ink)}.name{font-size:4.3px;font-weight:600;fill:#F6F1E7}.later{fill:var(--ink);opacity:.6}
.icon{fill:none;stroke-width:1.1;stroke-linecap:round;stroke-linejoin:round}.think{stroke-width:2}
.hot .glass{fill:#F7B32B;fill-opacity:1}.hot text{fill:#2B2723;font-weight:600}.hot .icon{stroke:#2B2723;stroke-width:1.7}
.live .chip{animation:chip 3s ease-in-out infinite var(--now)}@keyframes chip{50%{transform:translateY(-3px)}}.live .hot{animation-duration:1s}
.live .think{animation:blink 1.5s ease-in-out infinite var(--now)}
.live .flow{animation:flow 1s linear infinite var(--now)}@keyframes flow{to{stroke-dashoffset:-14}}
.live .pool{animation:pool 3s ease-in-out infinite var(--now)}@keyframes pool{50%{opacity:.55}}
.ripple{transform:scale(0);opacity:0}.live .ripple{animation:ripple 6s linear infinite}@keyframes ripple{0%{transform:scale(28);opacity:0}15%{opacity:.5}100%{transform:scale(230);opacity:0}}
.bit{opacity:0;animation:burst 1.7s cubic-bezier(.1,.7,.4,1) both;animation-delay:calc(var(--age)*-1)}
@keyframes burst{0%{opacity:0;transform:none}8%{opacity:1}60%{opacity:1;transform:translate(var(--dx),var(--dy)) rotate(260deg)}100%{opacity:0;transform:translate(calc(var(--dx)*1.2),calc(var(--dy) + 26px)) rotate(520deg)}}
.mote{width:.9px;height:.9px;border-radius:50%;background:var(--ink);opacity:0}.live .mote{animation:mote 12s linear infinite}@keyframes mote{0%,100%{opacity:0}20%,80%{opacity:.45}50%{transform:translateY(-14px)}}`
// A browser does not tell a picture that less motion was asked for, so the caller does.
const CALM = '*{animation:none!important}'

export const scene = (shot: Shot): string => {
  const { w, h, camera } = shot
  const actors = shot.actors.slice(0, MAX_ISLANDS)
  const { spots } = layout(actors.length, w, h)
  const home = spots[0] ?? { x: 0, z: 0 }
  const spotOf = new Map(actors.map((a, i) => [a.id, spots[i + 1] ?? home]))
  const move = (name: string) => `animation:${name} 1.1s cubic-bezier(.65,0,.2,1) -${seconds(Math.max(0, shot.at - camera.movedAt))}s both`

  const cables: string[] = []
  const pools: string[] = [`<circle class="pool" cx="${home.x}" cy="${home.z}" r="58" fill="url(#p-maestro)"/>`]
  const used = new Set<Costume>(['maestro'])
  const islands: { depth: number; svg: string }[] = []
  const labels: string[] = []
  const urgent: string[] = []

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
    const above =
      a.status === 'running' ? group(0, 31, 0, gem(isAlert ? ALERT : accent))
      : a.status === 'planned' ? ''
      : liveBoard(0, 30, 0, `<g transform="scale(.62)">${BADGE[a.status]}</g>`)
    const party = a.status === 'done' && a.endedAt !== undefined && shot.at - a.endedAt < 4000 ? liveBoard(0, 22, 0, confetti((shot.at - a.endedAt) / 1000)) : ''
    const old = shot.was?.get(a.id) ?? spot
    const glide = old.x === spot.x && old.z === spot.z ? '' : `--dx:${num(old.x - spot.x)}px;--dz:${num(old.z - spot.z)}px;${move('glide')}`
    islands.push({
      depth: spot.x + spot.z,
      svg: group(
        spot.x, 0, spot.z,
        `<i style="${glide}"><i class="in" style="animation-delay:-${seconds(born)}s"><i class="sway" style="${STATE[a.status]}${isAlert ? ';--up:1' : ''};animation-delay:calc(var(--now) - ${num(i * 1.3)}s)">` +
          `${a.status === 'planned' ? ghost() : diorama(a.costume)}${nameplate(a)}${above}${party}</i></i></i>`,
      ),
    })
    if (a.chip && isRunning) (isAlert ? urgent : labels).push(liveBoard(spot.x, 38, spot.z, chip(isAlert ? ALERT : accent, a.chip, spot, camera.to, w)))
  })

  const isAsked = shot.maestro.chip?.icon === 'alert'
  const maestroChip = shot.maestro.chip && shot.isLive ? liveBoard(home.x, 34, home.z, chip(isAsked ? ALERT : ACCENT.maestro, shot.maestro.chip, home, camera.to, w)) : ''
  islands.push({
    depth: home.x + home.z,
    svg: group(home.x, 0, home.z, `<i class="sway" style="${STATE[shot.isLive ? 'running' : 'done']}${isAsked ? ';--up:1' : ''};--done:${num(shot.maestro.ratio * 100)};animation-delay:var(--now)">${diorama('maestro')}</i>`),
  })
  islands.sort((a, b) => a.depth - b.depth)

  const motes = Array.from({ length: 16 }, (_, i) =>
    group(camera.to.x + (scatter(i, 4) - 0.5) * 260, scatter(i, 5) * 70 - 16, camera.to.z + (scatter(i, 6) - 0.5) * 260, `<b class="mote" style="animation-delay:calc(var(--now) - ${num(scatter(i, 8) * 12)}s)"/>`),
  ).join('')

  const ripples = [0, 2, 4]
    .map(s => `<g transform="translate(${num(home.x)} ${num(home.z)})"><circle class="ripple" r="1" fill="none" stroke="${ACCENT.maestro}" stroke-width="1.2" vector-effect="non-scaling-stroke" style="animation-delay:calc(var(--now) - ${s}s)"/></g>`)
    .join('')
  const glow = [...used].map(c => `<radialGradient id="p-${c}"><stop stop-color="${ACCENT[c]}" stop-opacity=".42"/><stop offset=".5" stop-color="${ACCENT[c]}" stop-opacity=".12"/><stop offset="1" stop-color="${ACCENT[c]}" stop-opacity="0"/></radialGradient>`).join('')
  const ground = `<g transform="translate(${num(camera.to.x)} ${num(camera.to.z)})" mask="url(#far)"><rect x="-420" y="-420" width="840" height="840" fill="url(#dots)"/></g>${ripples}${pools.join('')}<g fill="none" stroke-linejoin="round" stroke-linecap="round">${cables.join('')}</g>`
  const world = livePlane('t', 0, -26, 0, ground) + islands.map(one => one.svg).join('') + motes + labels.join('') + maestroChip + urgent.join('')
  const { css, defs } = assets(world)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:s="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="${shot.isLive ? 'live' : 'still'}" style="--now:-${seconds(shot.at % 3_600_000)}s">` +
    `<style>${ENGINE_CSS}${STAGE_CSS}${CAST_CSS}${css}${shot.isCalm ? CALM : ''}.ring{stroke-dasharray:var(--done,0) 100}` +
    `.zoom{left:${w / 2}px;top:${h / 2}px;${zoomTo(camera.to)};${move('zoom')}}.pan{${panTo(camera.to)};${move('pan')}}@keyframes zoom{from{${zoomTo(camera.from)}}}@keyframes pan{from{${panTo(camera.from)}}}</style>` +
    `<defs>${defs}${glow}<radialGradient id="sky" cy=".42" r=".8"><stop stop-color="var(--sky)"/><stop offset="1" stop-color="var(--deep)"/></radialGradient>` +
    `<radialGradient id="shade"><stop stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="fade"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="far" maskUnits="userSpaceOnUse" x="-420" y="-420" width="840" height="840"><circle r="420" fill="url(#fade)"/></mask>` +
    `<pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r=".7" fill="var(--dot)"/></pattern><clipPath id="card"><rect width="${w}" height="${h}" rx="14"/></clipPath></defs>` +
    `<g clip-path="url(#card)"><rect width="${w}" height="${h}" fill="url(#sky)"/><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml"><i class="zoom"><i class="tilt"><i class="pan">${world}</i></i></i></div></foreignObject></g></svg>`
  )
}

/** A crab alone, for its row in the list. */
export const portrait = (costume: Costume, status: Status, size: number, isCalm: boolean): string => {
  const model = crab(costume)
  const { css, defs } = assets(model)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:s="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40" style="${STATE[status]};--now:0s"${status === 'planned' ? ' opacity=".4"' : ''}>` +
    `<style>${ENGINE_CSS}${CAST_CSS}${css}${isCalm ? CALM : ''}</style><defs>${defs}</defs>` +
    `<foreignObject width="40" height="40"><div xmlns="http://www.w3.org/1999/xhtml"><i style="transform:translate(20px,27px)"><i class="tilt">${model}</i></i></div></foreignObject></svg>`
  )
}

/** A picture of nothing, for a button over the stage: the app writes the name of one that holds nothing it can paint. */
export const clear = (w: number, h: number): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"/>`

/** A bar for work whose end nobody knows: a light goes along it, and nothing fills up. */
export const sweep = (color: string, w: number, h: number, isCalm: boolean): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 100 1" preserveAspectRatio="none">` +
  `<defs><linearGradient id="s"><stop stop-color="${color}" stop-opacity="0"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>` +
  `<rect width="100" height="1" fill="${color}" opacity=".33"/>` +
  (isCalm ? '' : '<style>.s{animation:s 2.4s cubic-bezier(.45,0,.55,1) infinite}@keyframes s{from{transform:translateX(-40px)}to{transform:translateX(100px)}}</style><rect class="s" width="40" height="1" fill="url(#s)"/>') +
  '</svg>'

// A small 3D engine made of CSS 3D transforms inside an SVG image. Every face is
// a still <b> placed once in the world; only the camera moves, so a frame costs
// one transform however many faces there are. (Projecting each face from a CSS
// variable looked the same and took five times as long.)
//
// Axes: x to the lower right, y up, z to the lower left. Nothing is sorted while
// it runs: the yaw stays inside one quadrant, where the three visible sides and
// the back-to-front order never change.

const PITCH = 30
export const YAW = { min: 33, rest: 45, max: 57 }

export const num = (v: number): string => String(Math.round(v * 100) / 100)

export const xml = (s: string): string =>
  s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

/** Where the camera draws a point, for framing the scene. */
export const project = (x: number, y: number, z: number, yaw: number): [number, number] => {
  const s = Math.sin((yaw * Math.PI) / 180)
  const c = Math.cos((yaw * Math.PI) / 180)
  return [x * c - z * s, (x * s + z * c) * 0.5 - y * 0.866]
}

const ORBIT = 18
/** Where the camera has swung at a moment. A cosine stands in for CSS's ease-in-out, half a degree away at most. */
export const yawAt = (ms: number): number => YAW.rest - ((YAW.max - YAW.min) / 2) * Math.cos((ms / 1000 / ORBIT) * Math.PI)

// Faces and drawings repeat across islands, so each is written once per picture:
// a face as a CSS rule, a drawing as a <defs> entry, and instances name them.
const pool = (prefix: string) => {
  const names = new Map<string, string>()
  const values = new Map<string, string>()
  return {
    name: (value: string): string => {
      const known = names.get(value)
      if (known) return known
      const name = prefix + names.size.toString(36)
      names.set(value, name)
      values.set(name, value)
      return name
    },
    used: (markup: string, pattern: RegExp): [string, string][] =>
      [...new Set([...markup.matchAll(pattern)].map(m => m[1] ?? ''))].map(name => [name, values.get(name) ?? '']),
  }
}
const rules = pool('f')
const drawings = pool('k')

/** The rules and drawings `markup` names, and nothing else. */
export const assets = (markup: string): { css: string; defs: string } => ({
  css: rules.used(markup, /class="(f[0-9a-z]+)"/g).map(([name, body]) => `.${name}{${body}}`).join(''),
  defs: drawings.used(markup, /"#(k[0-9a-z]+)"/g).map(([name, art]) => `<g id="${name}">${art}</g>`).join(''),
})

type Side = 't' | 'l' | 'r'
const TURN: Record<Side, string> = { t: ' rotateX(90deg)', l: '', r: ' rotateY(90deg)' }
const put = (x: number, y: number, z: number, side: Side = 'l'): string =>
  `transform:translate3d(${num(x)}px,${num(-y)}px,${num(z)}px)${TURN[side]}`

/** A 3D group moved to a point; what it holds keeps its own depth. */
export const group = (x: number, y: number, z: number, inner: string): string => `<i style="${put(x, y, z)}">${inner}</i>`

/** SVG art on a plane of the world: t = top, l = front (faces +z), r = side (faces +x); y runs down. */
export const plane = (side: Side, x: number, y: number, z: number, art: string): string =>
  `<s:svg class="${rules.name(put(x, y, z, side))}"><s:use href="#${drawings.name(art)}"/></s:svg>`

/** SVG art that always faces the viewer. */
export const board = (x: number, y: number, z: number, art: string): string =>
  `<i class="${rules.name(put(x, y, z))}"><i class="facing"><s:svg><s:use href="#${drawings.name(art)}"/></s:svg></i></i>`

const inline = (art: string, style = ''): string => `<svg xmlns="http://www.w3.org/2000/svg"${style}>${art}</svg>`
/** `plane` and `board` for art that changes from picture to picture: written in place, never pooled. */
export const livePlane = (side: Side, x: number, y: number, z: number, art: string): string =>
  inline(art, ` style="${put(x, y, z, side)}"`)
export const liveBoard = (x: number, y: number, z: number, art: string): string =>
  group(x, y, z, `<i class="facing">${inline(art)}</i>`)

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb

/** Mixes a hex color towards white (k > 0) or a warm black (k < 0). */
export const shade = (hex: string, k: number): string => {
  const to: Rgb = k > 0 ? [255, 250, 240] : [18, 14, 20]
  return '#' + rgb(hex).map((v, i) => Math.round(v + ((to[i] ?? 0) - v) * Math.abs(k)).toString(16).padStart(2, '0')).join('')
}

const face = (side: Side, x: number, y: number, z: number, w: number, h: number, fill: string): string =>
  `<b class="${rules.name(`width:${num(w)}px;height:${num(h)}px;background:${fill};${put(x, y, z, side)}`)}"/>`

export type Box = [x: number, y: number, z: number, w: number, h: number, d: number, color: string]

const cube = ([x, y, z, w, h, d, color]: Box, sides: string): string =>
  (sides.includes('l') ? face('l', x, y + h, z + d, w, h, color) : '') +
  (sides.includes('r') ? face('r', x + w, y + h, z + d, d, h, shade(color, -0.26)) : '') +
  (sides.includes('t') ? face('t', x, y + h, z, w, d, shade(color, 0.2)) : '')

const isBehind = (a: Box, b: Box): boolean => a[0] + a[3] <= b[0] || a[1] + a[4] <= b[1] || a[2] + a[5] <= b[2]

/** Boxes back to front: one is ready once nothing left must be painted before it. */
export const paintOrder = (boxes: readonly Box[]): Box[] => {
  const rest = [...boxes]
  const out: Box[] = []
  while (rest.length) {
    const i = rest.findIndex(b => rest.every(o => o === b || isBehind(b, o) || !isBehind(o, b)))
    out.push(...rest.splice(Math.max(0, i), 1))
  }
  return out
}

export const solid = (boxes: readonly Box[], sides = 'tlr'): string => paintOrder(boxes).map(b => cube(b, sides)).join('')

/** A round slab: discs stacked closely enough to read as one side. */
export const disc = (r: number, y0: number, y1: number, side: string, top: string): string => {
  const slice = (y: number, fill: string) =>
    `<b class="${rules.name(`width:${r * 2}px;height:${r * 2}px;border-radius:50%;background:${fill};${put(-r, y, -r, 't')}`)}"/>`
  const steps = Math.ceil((y1 - y0) / 0.8)
  return Array.from({ length: steps }, (_, i) => slice(y0 + ((y1 - y0) * i) / steps, side)).join('') + slice(y1, top)
}

/** Flat art given thickness: darker copies stacked behind the front one. */
export const plate = (x: number, y: number, z: number, art: string, cls: string, depth = 1.6): string => {
  const dark = art.replace(/#[0-9a-f]{6}\b/gi, hex => shade(hex, -0.42))
  const layer = (back: number, drawn: string) => plane('l', x, y, z - back, `<g class="${cls}">${drawn}</g>`)
  return layer(depth, dark) + layer(depth / 2, dark) + layer(0, art)
}

// A gem has eight sides, and a quarter turn brings it back to the start: three
// faces above and three below turn 90 degrees and loop, each taking on the light
// of the place it turns into.
const GEM = { r: 2.4, h: 3.4 }
const INNER = GEM.r / Math.SQRT2
const TILT = num((Math.atan2(INNER, GEM.h) * 180) / Math.PI)
const LIGHT = ['#000 34%', '#000 6%', '#fff 40%', '#000 22%']
const GEM_FACES = ['dn', 'up'].flatMap(end => [2, 0, 1].map(k => `<b class="g${k} ${end}"/>`)).join('')
export const gem = (color: string): string => `<i class="gem" style="--g:${color}">${GEM_FACES}</i>`

const GEM_CSS =
  `.gem b{width:${num(INNER * 2)}px;height:${num(Math.hypot(INNER, GEM.h))}px;left:${num(-INNER)}px;transform-origin:50% 0;clip-path:polygon(50% 0,100% 100%,0 100%)}` +
  [0, 1, 2]
    .map(k => {
      const tone = (i: number) => `background:color-mix(in srgb,var(--g),${LIGHT[i]})`
      const side = (y: number, tilt: string) => `transform:translateY(${y}px) rotateY(${k * 90 - 45}deg) rotateX(${tilt})`
      return `.g${k}{${tone(k)}}.live .g${k}{animation:lit${k} 1.5s linear infinite var(--now)}@keyframes lit${k}{to{${tone(k + 1)}}}.g${k}.up{${side(-GEM.h, `${TILT}deg`)}}.g${k}.dn{${side(GEM.h, `calc(180deg - ${TILT}deg)`)}}`
    })
    .join('') +
  '.live .gem{animation:gem 1.5s linear infinite var(--now)}@keyframes gem{to{transform:rotateY(90deg)}}'

const camera = (yaw: number): string => `transform:rotateX(-${PITCH}deg) rotateY(-${yaw}deg)`
const facing = (yaw: number): string => `transform:rotateY(${yaw}deg) rotateX(${PITCH}deg)`

/** Loops start at --now, the clock of the moment drawn, so a new picture carries on where the last one was. */
export const ENGINE_CSS =
  'div,i,b,i>svg{position:absolute;left:0;top:0;display:block;font-style:normal;transform-origin:0 0}div,i{transform-style:preserve-3d}i>svg{width:1px;height:1px;overflow:visible}' +
  `.tilt{${camera(YAW.rest)}}.facing{${facing(YAW.rest)}}` +
  `.live .tilt{animation:orbit ${ORBIT}s ease-in-out infinite alternate var(--now)}.live .facing{animation:face ${ORBIT}s ease-in-out infinite alternate var(--now)}` +
  `@keyframes orbit{from{${camera(YAW.min)}}to{${camera(YAW.max)}}}@keyframes face{from{${facing(YAW.min)}}to{${facing(YAW.max)}}}` +
  GEM_CSS

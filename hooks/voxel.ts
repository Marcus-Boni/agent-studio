// A small 3D engine made of CSS 3D transforms inside an SVG image. Every face is
// a still <b> placed once in the world; only the camera moves, so a frame costs
// one transform however many faces there are. (Projecting each face from a CSS
// variable looked the same and took five times as long.)
//
// The app paints the whole picture again for each frame, though, and that is dear:
// while the camera rests, `flatten` draws the same markup as plain shapes, which
// look the same and cost a fraction.
//
// Axes: x to the lower right, y up, z to the lower left. Nothing is sorted while
// it runs: the yaw stays inside one quadrant, where the three visible sides and
// the back-to-front order never change.

const PITCH = 30
export const YAW = { min: 33, rest: 45, max: 57 }

export const num = (v: number): string => String(Math.round(v * 100) / 100)

/** For what stands between tags. An attribute would need its quotes escaped too. */
export const xml = (s: string): string =>
  s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c)

/** Fixed scatter, 0 to 1, so the same shot always draws the same picture. */
export const scatter = (i: number, k: number): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** Where the camera draws a point, for framing the scene. */
export const project = (x: number, y: number, z: number, yaw: number): [number, number] => {
  const s = Math.sin((yaw * Math.PI) / 180)
  const c = Math.cos((yaw * Math.PI) / 180)
  return [x * c - z * s, (x * s + z * c) * 0.5 - y * 0.866]
}

/** One look around: to a side, to the other, and back to rest. */
export const ORBIT_MS = 12_000
export const ORBIT_EASE = 'cubic-bezier(.3642,0,.6358,1)'
/** Where the camera is, this long after it set off. The cosine is what ORBIT_EASE draws. */
export const yawAt = (ms: number): number => {
  const part = Math.min(1, Math.max(0, ms / ORBIT_MS))
  const ease = (from: number, to: number, t: number): number => from + ((to - from) * (1 - Math.cos(t * Math.PI))) / 2
  return part < 0.25 ? ease(YAW.rest, YAW.max, part * 4) : part < 0.75 ? ease(YAW.max, YAW.min, part * 2 - 0.5) : ease(YAW.min, YAW.rest, part * 4 - 3)
}

// Faces and drawings repeat across islands, so each is written once per picture:
// a face as a CSS rule, a drawing as a <defs> entry, and instances name them.
const pool = (prefix: string) => {
  const names = new Map<string, string>()
  const values = new Map<string, string>()
  return {
    value: (name: string): string => values.get(name) ?? '',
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

/** A place in the fewest letters: a full stage in 3D has close to 400, and a picture past the app's limit takes the whole pane with it. */
const brief = (css: string): string =>
  css.replace(/transform:translate3d\(([^,]+),([^,]+),([^)]+)\)(?: rotate([XY])\(90deg\))?/, (_, x: string, y: string, z: string, turn?: string) =>
    `translate:${x} ${y} ${z}${turn ? `;rotate:${turn.toLowerCase()} 90deg` : ''}`)

/** The rules and drawings `markup` names, and nothing else. */
export const assets = (markup: string): { css: string; defs: string } => ({
  css: rules.used(markup, /class="(f[0-9a-z]+)"/g).map(([name, body]) => `.${name}{${brief(body)}}`).join(''),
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
  `.live .tilt{animation:orbit ${ORBIT_MS}ms ${ORBIT_EASE} var(--tour)}.live .facing{animation:face ${ORBIT_MS}ms ${ORBIT_EASE} var(--tour)}` +
  `@keyframes orbit{25%{${camera(YAW.max)}}75%{${camera(YAW.min)}}}@keyframes face{25%{${facing(YAW.max)}}75%{${facing(YAW.min)}}}` +
  GEM_CSS

// ---------------------------------------------------------------------------
// The same world without 3D. There is no perspective, so with the camera at rest
// every face is a parallelogram that can be worked out here, once.

const HALF = Math.SQRT1_2
// Where one step right and one step down on a plane go on screen.
const AXES: Record<Side, [number, number, number, number]> = {
  t: [HALF, HALF / 2, -HALF, HALF / 2],
  l: [HALF, HALF / 2, 0, 0.866],
  r: [HALF, -HALF / 2, 0, 0.866],
}
const placed = (css: string): { at: [number, number]; side: Side } => {
  const [, x, y, z, turn] = /translate3d\(([-\d.]+)px,([-\d.]+)px,([-\d.]+)px\)(?: rotate([XY]))?/.exec(css) ?? []
  return { at: project(Number(x), -Number(y), Number(z), YAW.rest), side: turn === 'X' ? 't' : turn === 'Y' ? 'r' : 'l' }
}
const moved = (css: string): string => `<g transform="translate(${placed(css).at.map(num).join(' ')})">`
const laid = (css: string): string => {
  const { at, side } = placed(css)
  return `<g transform="matrix(${[...AXES[side].map(v => Math.round(v * 1e4) / 1e4), ...at.map(num)].join(' ')})">`
}
const flatFace = (css: string): string => {
  const [, w = 0, h = 0, round, fill] = /^width:([\d.]+)px;height:([\d.]+)px;(border-radius:50%;)?background:([^;]+)/.exec(css) ?? []
  const { at: [x, y], side } = placed(css)
  const [a, b, c, d] = AXES[side]
  const across = [num(Number(w) * a), num(Number(w) * b)]
  if (round) return `<ellipse cx="${num(x)}" cy="${num(y + Number(w) * HALF / 2)}" rx="${Number(w) / 2}" ry="${Number(w) / 4}" fill="${fill}"/>`
  return `<path d="M${num(x)} ${num(y)}l${across.join(' ')} ${num(Number(h) * c)} ${num(Number(h) * d)} ${across.map(v => num(-Number(v))).join(' ')}z" fill="${fill}"/>`
}
// A face's name stands for its size, place and color, so its shape is worked out once.
const shapes = new Map<string, string>()
const shapeOf = (name: string): string => {
  let shape = shapes.get(name)
  if (shape === undefined) shapes.set(name, (shape = flatFace(rules.value(name))))
  return shape
}
// Two sides of a gem that faces the viewer; mirrored, it has made half a turn.
const jewel = (color: string): string =>
  `<g class="jewel">${[['-2.4 0L0-3', 0.4], ['2.4 0L0-3', -0.06], ['-2.4 0L0 3', -0.22], ['2.4 0L0 3', -0.34]].map(([d, k]) => `<path d="M${d}V1.1z" fill="${shade(color, Number(k))}"/>`).join('')}</g>`

/** The world `markup` describes, as the camera at rest sees it, in plain SVG. Groups keep their classes, so what moves flat still can. */
export const flatten = (markup: string): string =>
  markup
    .replace(/<i class="gem" style="--g:([^"]+)">(?:<b [^>]*>)+<\/i>/g, (_, color: string) => jewel(color))
    .replace(/<b class="mote"[^>]*>/g, '')
    .replace(/<b class="(f\w+)"\/>/g, (_, name: string) => shapeOf(name))
    .replace(/<i style="(transform:[^"]+)">/g, (_, css: string) => moved(css))
    // "float" and "facing" start like a pooled name too.
    .replace(/<i class="(f\w+)">/g, (tag, name: string) => (rules.value(name) ? moved(rules.value(name)) : tag))
    .replace(/<s:svg class="(f\w+)">/g, (_, name: string) => laid(rules.value(name)))
    .replace(/<svg xmlns="[^"]+" style="(transform:[^"]+)">/g, (_, css: string) => laid(css))
    .replace(/<(?:i class="facing"|s:svg|svg xmlns="[^"]+")>/g, '<g>')
    .replace(/<i\b/g, '<g')
    .replace(/<\/(?:i|s:svg|svg)>/g, '</g>')
    .replace(/<s:use/g, '<use')
    // Neighbours of one color are one shape.
    .replace(/" fill="([^"]*)"\/><path d="(?=M[^"]*" fill="\1"\/>)/g, '')
    // A ghost has no color of its own: its outline comes down from the group.
    .replace(/<g class="ghost">.*?<\/g>/g, ghost => ghost.replace(/ fill="[^"]*"/g, ''))

const RUN = /(?:<path d="[^"]*" fill="#\w{6}"\/>)+/g
/** Shapes a flattened world holds more than once, such as everybody's legs, are written once and pointed at. */
export const pooled = (flat: string): string => {
  const times = new Map<string, number>()
  for (const [run] of flat.matchAll(RUN)) times.set(run, (times.get(run) ?? 0) + 1)
  return flat.replace(RUN, run => ((times.get(run) ?? 0) > 1 ? `<use href="#${drawings.name(run)}"/>` : run))
}

const MOVES = /class="(?!shade|ring)/
// Shapes side by side, none of which moves by itself.
const STANDS = /(?:<(?!g\b|[^>]*class="(?!shade|ring))[^>]*\/>)+/g
/**
 * Drawings that move, written where they are used: a pose does not reach into a copy made by <use>.
 * Only the groups that move are: the shapes in them stay written once.
 */
export const unpooled = (markup: string): string =>
  markup.replace(/<s:use href="#(k[0-9a-z]+)"\/>/g, (use, name: string) => {
    const art = drawings.value(name)
    return MOVES.test(art) ? art.replace(STANDS, run => (run.length > 60 ? `<s:use href="#${drawings.name(run)}"/>` : run)) : use
  })

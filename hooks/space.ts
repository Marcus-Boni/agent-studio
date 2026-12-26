// The space world: the same eight roles, each with a suit and a place of its own
// among the stars. It moves with the classes of the studio's cast, so it needs no
// animation of its own: `blink`, `drift`, `flame`, `cog` and the rest are in cast.ts.

import { GOLD, INK, PAPER, STEEL, cog, floor, line, px, shadow, wall } from './cast'
import type { Art, Costume, Stand, Wear } from './cast'
import type { Sky } from './scene'
import { ORBIT_EASE, ORBIT_MS, board, disc, gem, group, num, plane, plate, scatter, shade, solid } from './voxel'
import type { Box } from './voxel'

const SUIT = '#E9ECF2'
const HULL = '#4A5270'
const ALIEN = '#7CC86B'

// ---------------------------------------------------------------------------
// The wardrobe.

const badge = (color: string, art: string): string => plane('l', 0, 9.6, 5, px(-3.4, 0, 6.8, 3.6, '#C6CCDA') + px(-2.8, 0.6, 2.2, 1.1, color, 'blink') + art)

const WEAR: Record<Costume, () => Wear> = {
  // The captain: a peaked cap, over the helmet of course.
  maestro: () => ({
    hat: [[-6.4, 19, -4.6, 12.8, 1.6, 9.2, '#1E2A4A'], [-7.6, 20.6, -5.4, 15.2, 3, 10.8, PAPER], [-6, 18.8, 4.6, 12, 0.9, 3.4, '#11182B']],
    face: plane('l', 0, 23.4, 5.4, `<path d="M0 0l.7 1.3 1.5.2-1.1 1 .3 1.5L0 3.3l-1.4.7.3-1.5-1.1-1 1.5-.2z" fill="${GOLD}"/>`) + badge(GOLD, px(0.4, 0.6, 2.4, 2.4, '#1E2A4A')),
    held: plate(10, 11, 1, line('M0 0L6-10', '#DDE6FF', 0.9) + '<circle cx="6" cy="-10" r="1.5" fill="#6FE3FF"/>', 'baton', 0.5),
    isDomed: true,
  }),
  // The astronaut plants a flag wherever it lands.
  astronaut: () => ({
    hat: [[-0.6, 19, -0.6, 1.2, 3, 1.2, STEEL], [-1.2, 22, -1.2, 2.4, 2.2, 2.4, '#9A8CF2']],
    face: badge('#E8693A', px(0.2, 0.6, 2.4, 1.1, '#9A8CF2') + px(-2.8, 2.2, 5.4, 0.7, '#8E95A8')),
    held: solid([[11, 9, -0.5, 1, 17, 1, STEEL]]) + plane('l', 12, 26, 0.5, `<g class="wave">${px(0, 0, 10, 6.6, '#9A8CF2')}<path d="M5 1.2l.7 1.4 1.5.2-1.1 1.1.3 1.5L5 4.7l-1.4.7.3-1.5-1.1-1.1 1.5-.2z" fill="#FFF3C9"/></g>`),
    isDomed: true,
    gait: 'astronaut',
  }),
  // The astronomer wears the night sky.
  detective: () => ({
    hat: [[-7.4, 19, -5.4, 14.8, 1.1, 10.8, '#232A63'], [-5.4, 20.1, -3.8, 10.8, 2.4, 7.6, '#343D8C'], [-3.2, 22.5, -2.2, 6.4, 2, 4.4, '#343D8C']],
    face: plane('l', 0, 22.6, 3.8, '<path d="M-3 .3l.4.8.8.4-.8.4-.4.8-.4-.8-.8-.4.8-.4zM2.4 0l.3.7.7.3-.7.3-.3.7-.3-.7-.7-.3.7-.3z" fill="#FFE9A8"/>') + badge('#E8693A', '<circle cx="1.6" cy="1.8" r="1.2" fill="#343D8C"/>'),
    held: plate(13, 13, 2.4, `<path d="M-2 1.6L7-6.6 9.2-4.2.4 3.8z" fill="#D9A92C"/><path d="M7.4-7.4l2.9 3.1 1.5-1.4-2.9-3.1z" fill="#8A5A34"/><path d="M-3.2.8l2.8 3-1.4 1.2-2.8-3z" fill="#8A5A34"/><circle cx="10.4" cy="-6.6" r="1" fill="#BFE6FF" class="blink"/>`, 'sweep', 1.4),
    isDomed: true,
  }),
  engineer: () => ({
    hat: [[-8.4, 19, -6, 16.8, 1, 12.4, '#C99A1E'], [-6.4, 20, -4.6, 12.8, 2.8, 9.2, GOLD], [-1.6, 20.4, 4.6, 3.2, 2, 1.2, '#FFF6D6']],
    face: badge(GOLD, '<path d="M.4 3L3 .6M.4 1.6h2.6" stroke="#5E6570" stroke-width=".7"/>'),
    isDomed: true,
  }),
  // The gardener grows something on its own head.
  cook: () => ({
    hat: [[-3, 19, -3, 6, 2.6, 6, '#A2603A'], [-0.5, 21.6, -0.5, 1, 2.4, 1, '#4E9A4A']],
    face: board(0, 24, 0, '<path d="M0 0Q-5.4.4-5.8-3.6-1-4.2 0 0zM0 0Q.6-5 5.4-4.6 5.4-.4 0 0z" fill="#6FC25F"/><path d="M0 0L-3.8-2.4M0 0L3.6-3" stroke="#3F8A3C" stroke-width=".5"/>') + badge('#4C9BEA', '<path d="M1.6 3q-1.6-1.2 0-2.6 1.6 1.4 0 2.6z" fill="#4E9A4A"/>'),
    held: plate(13, 11, 1.6, `<path d="M-2-3h6v6h-6z" fill="#4C9BEA"/><path d="M4-1.4l4.4-3 .8 1L4 .8z" fill="#7DB8F2"/><path d="M-2-2.4q-3 .2-2.4 2.8.4 1.6 2.4 1.6" fill="none" stroke="#7DB8F2" stroke-width="1"/>`, 'fence', 1.2),
    isDomed: true,
  }),
  // The pilot flies with the visor up.
  pilot: () => ({
    hat: [[-8.8, 15, -5.8, 17.6, 4.6, 11.6, '#2FBF8A'], [-7, 19.6, -4.4, 5, 1.8, 8.8, '#2FBF8A'], [-2, 19.6, -4.4, 4, 2.2, 8.8, PAPER], [2, 19.6, -4.4, 5, 1.8, 8.8, '#2FBF8A']],
    face: plane('l', 0, 19, 5.8, '<rect x="-7.4" width="14.8" height="3" rx="1.2" fill="#17212B"/><path d="M-6 .8h5M-6 1.8h2.4" stroke="#8FD0FF" stroke-width=".6" stroke-linecap="round"/>') + badge('#2FBF8A', '<path d="M.4 3L1.6.6 2.8 3z" fill="#E8693A"/>'),
    held: solid([[10, 10, -0.5, 1, 15, 1, STEEL]]) + plane('l', 11, 25, 0.5, `<g class="wave">${[0, 1, 2, 3, 4].flatMap(c => [0, 1, 2, 3].map(r => px(c * 2, r * 1.8, 2, 1.8, (c + r) % 2 ? INK : PAPER))).join('')}</g>`),
  }),
  explorer: () => ({
    hat: [[-7.6, 19, -5.4, 15.2, 1.2, 10.8, '#2C8E9A'], [-5.4, 20.2, -3.8, 10.8, 2, 7.6, '#35B5C4'], [4, 22.2, -0.5, 0.8, 3.6, 0.8, STEEL], [3.4, 25.6, -1, 2, 1.8, 2, '#E8693A']],
    face: badge('#35B5C4', '<circle cx="1.6" cy="1.8" r="1.2" fill="none" stroke="#5E6570" stroke-width=".6"/>'),
    held: plate(12, 12, 1.4, `${px(-0.7, -9, 1.4, 12, '#8A5A34')}<path d="M-6-7.4Q0-12 6-7.4 0-9.8-6-7.4z" fill="#DDE2E8" stroke="#DDE2E8" stroke-width=".9"/>`, 'fence', 0.9),
    isDomed: true,
  }),
  // The one that was here before everybody else.
  dev: () => ({
    hat: [[-5.2, 16, -0.6, 1.2, 4.4, 1.2, shade(ALIEN, -0.25)], [4, 16, -0.6, 1.2, 4.4, 1.2, shade(ALIEN, -0.25)], [-6, 20.4, -1.4, 2.8, 2.8, 2.8, '#D8F57A'], [3.2, 20.4, -1.4, 2.8, 2.8, 2.8, '#D8F57A']],
    face: badge('#D97757', '<circle cx="1.6" cy="1.8" r="1.1" fill="#7CC86B"/>') + plane('l', 0, 11.2, 5.02, line('M-1.6 0q1.6 1 3.2 0', '#3E6F35', 0.6)),
    suit: '#5B4B8A',
    skin: ALIEN,
    gait: 'astronaut',
  }),
}

// ---------------------------------------------------------------------------
// The places.

// A chunk of a world, broken off crooked.
const rock = (color: string, accent: string): string =>
  solid([[-13, -18, -8, 17, 5, 17, shade(color, -0.52)], [-18, -13, -15, 34, 5, 33, shade(color, -0.36)]], 'lr') +
  solid([[-22, -8, -22, 44, 8, 44, color]]) +
  plane('r', 22, 0, 22, `<rect width="44" height="1.3" fill="${shade(accent, -0.25)}"/><ellipse cx="13" cy="5" rx="4" ry="1.6" fill="#000" fill-opacity=".2"/><ellipse cx="32" cy="4" rx="2.6" ry="1.1" fill="#000" fill-opacity=".2"/>`) +
  plane('l', -22, 0, 22, '<rect y="1.3" width="44" height="6.7" fill="#0B0E1C" fill-opacity=".66"/>')

// A piece of a station, lit from inside.
const deck = (color: string, accent: string): string =>
  solid([[-9, -17, -9, 18, 5, 18, shade(color, -0.5)], [-18, -12, -18, 36, 4, 36, shade(color, -0.34)]], 'lr') +
  solid([[-22, -8, -22, 44, 8, 44, color]]) +
  plane('r', 22, 0, 22, `<rect width="44" height="1.3" fill="${shade(accent, -0.25)}"/><path d="M4 4.4h36" stroke="#FFE9A8" stroke-width="1.7" stroke-dasharray="3 3.6"/>`) +
  plane('l', -22, 0, 22, '<rect y="1.3" width="44" height="6.7" fill="#0B0E1C" fill-opacity=".66"/>')

const plates = (stroke: string): string => `<path d="M-22-11h44M-22 0h44M-22 11h44M-11-22v44M0-22v44M11-22v44" stroke="${stroke}" stroke-width=".5"/>`
const craters = (at: number[][], dark: string, light: string): string =>
  at.map(([x = 0, z = 0, r = 0]) => `<circle cx="${x}" cy="${z}" r="${r}" fill="${dark}"/><circle cx="${x + 0.7}" cy="${z + 0.7}" r="${r * 0.8}" fill="${light}"/>`).join('')

const EARTH = '<g class="drift"><circle r="7.4" fill="#3E86D8"/><path d="M-5.6-4.6Q-2-7.4 1-5.4L-.6-2.6-3.4-1.6-6.6-2.4zM2.4-1.4l3.8-1.8 1 3.4-2.6 4-2.6-1.8zM-4.6 2.2l3 .8.4 3-2.4.2z" fill="#69B96A"/><path d="M-6.4.6Q-2-1 1.4.8" stroke="#fff" stroke-width=".9" stroke-opacity=".7" stroke-linecap="round" fill="none"/><path d="M2.6-6.9A7.4 7.4 0 0 1 2.6 6.9 9.6 9.6 0 0 0 2.6-6.9z" fill="#000" fill-opacity=".28"/></g>'
const ROCKET =
  '<path d="M-3.4-4L-7.4 2v3.4l4-2.4zM3.4-4L7.4 2v3.4l-4-2.4z" fill="#1F8F67"/><path d="M-3.8 3V-20Q-3.4-28 0-32 3.4-28 3.8-20V3z" fill="#EEF1F6"/><path d="M1 3V-31Q3.4-27.6 3.8-20V3z" fill="#000" fill-opacity=".16"/><path d="M-3.5-23Q-2.6-29 0-32 2.6-29 3.5-23z" fill="#2FBF8A"/><circle cy="-16.4" r="2.2" fill="#17212B"/><circle cy="-16.4" r="1.5" fill="#8FD0FF"/><path d="M-3.8-8h7.6M-3.8-6.4h7.6" stroke="#2FBF8A" stroke-width=".9"/><path d="M-2.4 3h4.8l.8 2h-6.4z" fill="#5E6570"/>'
const SAUCER = '<g class="drift"><ellipse cy="-1.6" rx="3.8" ry="3.4" fill="#BFF3FF" fill-opacity=".75"/><ellipse rx="9" ry="2.9" fill="#8E95A8"/><ellipse cy="-.7" rx="9" ry="2.4" fill="#C9CED8"/><path d="M-6 .4h.01M-2 1h.01M2 1h.01M6 .4h.01" stroke="#D8F57A" stroke-width="1.5" stroke-linecap="round" class="blink"/></g>'
const leaf = (x: number, y: number, tall: number): string => `<path d="M${x} ${y}v-${tall}M${x} ${y - tall * 0.4}q-2.6-.2-2.6-2.4 2.6 0 2.6 2.4M${x} ${y - tall * 0.6}q2.6-.2 2.6-2.4-2.6 0-2.6 2.4" fill="#6FC25F" stroke="#4E9A4A" stroke-width=".6"/>`

const SETS: Record<Costume, (accent: string) => Stand> = {
  // The bridge: a mothership whose rim fills as the work gets done.
  maestro: accent => ({
    back:
      disc(15, -12, -7, '#141A30', '#1B2340') +
      disc(27, -6, -1.5, '#2A3354', '#3B4672') +
      plane('t', 0, -1.45, 0, `<circle r="24.4" fill="none" stroke="#161C34" stroke-width="2.6"/><circle class="ring" r="24.4" pathLength="100" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" transform="rotate(-90)"/><circle r="21" fill="none" stroke="#6FE3FF" stroke-width="1" stroke-dasharray="1.4 5.2" class="blink"/>`) +
      disc(19, -1.4, 0, '#56638F', '#7482B4') +
      floor('<circle r="16.6" fill="none" stroke="#A9B6E6" stroke-width=".6"/><path d="M0-15.4L2.4-2.4 15.4 0 2.4 2.4 0 15.4-2.4 2.4-15.4 0-2.4-2.4z" fill="#8F9CCB"/>') +
      shadow,
  }),
  // The Moon, with the Earth coming up behind it.
  astronaut: accent => ({
    back:
      rock('#8C8F9C', accent) +
      floor(craters([[-14, 12, 5], [12, 13, 5.4], [15, -3, 2.6], [-2, 17, 2.4]], '#6E717F', '#A3A6B3')) +
      solid([[-19, 0, -9, 1.4, 4, 1.4, STEEL], [-19, 0, -20, 1.4, 4, 1.4, STEEL], [-8.4, 0, -20, 1.4, 4, 1.4, STEEL], [-8.4, 0, -9, 1.4, 4, 1.4, STEEL], [-19, 4, -20, 12, 5, 12, '#D9A92C'], [-17, 9, -18, 8, 6, 8, SUIT]]) +
      plane('l', -15, 14, -10, `<rect width="4" height="3" rx=".6" fill="#17212B"/><path d="M.6.8h1.8" stroke="#8FD0FF" stroke-width=".6"/>`) +
      board(15, 31, -17, EARTH) +
      shadow,
    front: board(0, 2.6, 0, '<g class="jet"><path d="M-4 0h2.4l-1.2 5zM1.6 0H4L2.8 5z" fill="#8FD0FF"/></g>') + `<i class="moon">${group(19, 17, 0, gem('#F5C542'))}</i>`,
    lift: 5,
  }),
  // The observatory. The red string of the studio becomes a constellation.
  detective: accent => ({
    back:
      deck('#39406B', accent) +
      floor(`<circle r="17" fill="#232A55"/><g fill="none" stroke="#8F9CCB" stroke-width=".5"><circle r="15.6"/><circle r="9.6" stroke-dasharray="2 1.6"/><path d="M0-17V17M-17 0H17"/></g>`) +
      wall(
        '#141A3A',
        px(1.5, 1.5, 33, 20, '#1D2550') +
          '<path d="M4 4h.01M12 19h.01M20 5h.01M31 18h.01M15 9h.01M27 10h.01M6 12h.01M22 16h.01" stroke="#DDE6FF" stroke-width=".9" stroke-linecap="round"/>' +
          line('M5 15L10 8 17 11 23 6 31 9 28 16 17 11', '#FFD98A', 0.6, 'draw') +
          [[5, 15], [10, 8], [17, 11], [23, 6], [31, 9], [28, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#FFF3C9"/>`).join(''),
      ) +
      shadow,
    front:
      solid([[14, 0, -9, 6, 5, 6, '#5E6570'], [16, 5, -7, 2, 4, 2, STEEL]]) +
      board(17, 11, -6, '<path d="M-8 5.6L5-6.4 9.4-1.6-3.6 10z" fill="#EEF1F6"/><path d="M-6 7.8L7-4.2 9.4-1.6-3.6 10z" fill="#000" fill-opacity=".18"/><path d="M5-6.4L6.8-8 11.2-3.2 9.4-1.6z" fill="#E8693A"/><path d="M-8 5.6l-1.8 1.6 1.8 2 1.8-1.6z" fill="#343D8C"/>'),
  }),
  // A solar array on the outside of the station.
  engineer: accent => ({
    back:
      deck('#6C7488', accent) +
      floor(plates('#5A6176') + `<g fill="#E3B02C">${Array.from({ length: 11 }, (_, i) => `<path d="M${-22 + i * 4} 22l2-3h2l-2 3z"/>`).join('')}</g>`) +
      wall(
        '#C9CED8',
        px(1, 1, 34, 21.6, '#16315E') +
          `<path d="M1 6.4h34M1 11.8h34M1 17.2h34M7.8 1v21.6M14.6 1v21.6M21.4 1v21.6M28.2 1v21.6" stroke="#5E93CF" stroke-width=".5"/><path d="M1 1h12L1 13z" fill="#fff" fill-opacity=".14"/>` +
          cog(25, 13, 6, '#FFE9A8', 'cog'),
      ) +
      shadow,
    front:
      solid([[11, 0, -7, 9, 9, 11, '#8B929C'], [12.5, 9, -5, 6, 1, 7, '#5E6570']]) +
      plane('l', 15.5, 5, 4, `<circle r="3" fill="#5E6570"/><path class="cog" d="M-2 0l1-1.75h2L2 0 1 1.75h-2z" fill="${GOLD}"/>`) +
      plane('l', 15.5, 5, 4.6, `<g class="torque"><path d="M-1.5-1.8q1.5-1.4 3 0l.2 2.2-.9.2v-1.3h-1.6v1.3l-.9-.2zM-.8.4h1.6L.7 9.4h-1.4z" fill="${STEEL}"/></g>`) +
      board(15.5, 5, 6, [0, 1, 2, 3, 4].map(i => `<rect class="spark k${i}" width="1" height="1" fill="#8FE9FF"/>`).join('')),
  }),
  // The greenhouse: things grow here.
  cook: accent => ({
    back:
      deck('#C9CED8', accent) +
      floor(plates('#AEB5C4') + '<circle r="13" fill="#B9D8B4" fill-opacity=".55"/>') +
      wall(
        '#EEF1F6',
        px(1, 1, 34, 22, '#2B1F4A') + px(1, 1, 34, 1.4, '#FF8AD8', 'glow') + px(1, 11.6, 34, 1, '#FF8AD8', 'glow') + px(1, 10, 34, 1.6, '#8E95A8') + px(1, 21, 34, 2, '#8E95A8') +
          [5, 12, 19, 26, 32].map((x, i) => leaf(x, 10, 4 + (i % 3) * 1.2) + leaf(x - 1, 21, 5.6 - (i % 2) * 1.6)).join('') +
          '<circle cx="8.6" cy="19.4" r="1.2" fill="#E8693A"/><circle cx="22.4" cy="19.2" r="1.2" fill="#E8693A"/><circle cx="15.4" cy="8.6" r="1" fill="#F5C542"/>',
      ) +
      shadow,
    front:
      solid([[13, 0, -8, 9, 4.6, 15, '#8E95A8'], [13.8, 4.6, -7.2, 7.4, 0.6, 13.4, '#6B4322']]) +
      board(17.6, 5.4, -3.4, leaf(0, 0, 7)) + board(17.6, 5.4, 3.4, leaf(0, 0, 5)) +
      board(17.6, 13, 0, [0, 1, 2].map(i => `<circle class="steam m${i}" cx="${(i - 1) * 3}" r="1.1" fill="none" stroke="#BFF3FF" stroke-width=".6"/>`).join('')),
  }),
  // The launch pad: whatever this one tries, it tries at full thrust.
  pilot: accent => ({
    back:
      deck('#3D4358', accent) +
      floor(`<circle r="18" fill="none" stroke="${PAPER}" stroke-width="1"/><circle r="12.6" fill="none" stroke="#D2453B" stroke-width="2.4" stroke-dasharray="6 6" class="road"/><path d="M-21-21l6 6M21 21l-6-6M-21 21l6-6" stroke="#E3B02C" stroke-width="1.6"/>`) +
      solid([[-19, 0, -20, 2, 30, 2, '#D2453B'], [-12, 0, -20, 2, 30, 2, '#D2453B'], [-19, 9, -20, 9, 1.4, 2, PAPER], [-19, 19, -20, 9, 1.4, 2, PAPER], [-19, 29, -20, 20, 1.6, 2, '#D2453B']]) +
      solid([[7, 0, -20, 12, 2.4, 12, '#5E6570']]) +
      board(13, 8, -14, `<g class="flame"><path d="M-3.6 4.6h7.2Q3.6 9.6 0 14-3.6 9.6-3.6 4.6z" fill="#F08A2C"/><path d="M-1.8 4.6h3.6Q1.8 8 0 10.4-1.8 8-1.8 4.6z" fill="#FFE08A"/></g>${ROCKET}`) +
      board(13, 2, -13, [0, 1, 2].map(i => `<circle class="steam m${i}" cx="${(i - 1) * 6}" r="3" fill="#DDE2EC" fill-opacity=".6"/>`).join('')) +
      shadow,
  }),
  // Mars, and the rover that found the way.
  explorer: accent => ({
    back:
      rock('#B5583A', accent) +
      floor('<g class="sea" stroke="#E09A6E" stroke-width=".9" stroke-linecap="round" fill="none"><path d="M-20-15q4-2.4 9 0t9 0M5-18q3-1.8 7 0t7 0M-20 17q4-2.4 9 0M2 19q4-2.4 9 0t9 0M-21 3q2-1.4 4 0"/></g>' + craters([[-13, 9, 3.4], [15, 13, 3]], '#8E4029', '#C96F4B')) +
      solid([[-15.6, 0, -16.6, 1.6, 15, 1.6, STEEL], [-19, 0, -20, 8.4, 2, 8.4, '#5E6570']]) +
      board(-15, 21, -15, '<g class="sweep"><path d="M-9-5.4Q-7.4 5.4 6 6.4Q-1 2.6-9-5.4z" fill="#8E95A8"/><path d="M-9-5.4Q1-6.6 6 6.4-4.6 5-9-5.4z" fill="#EEF1F6"/><path d="M-2.4 1L4.4-6" stroke="#5E6570" stroke-width=".9"/><circle cx="4.6" cy="-6.2" r="1.3" fill="#E8693A" class="blink"/></g>') +
      board(14, 31, -18, '<circle r="4" fill="#C9B7A4"/><circle cx="-1.2" cy="-.8" r="1" fill="#A08C78"/><circle cx="1.4" cy="1.2" r=".8" fill="#A08C78"/>') +
      shadow,
    front:
      solid([[9.4, 0, 9, 3, 3, 1.4, INK], [14, 0, 9, 3, 3, 1.4, INK], [18.6, 0, 9, 3, 3, 1.4, INK], [9, 2.6, 10.4, 13, 3, 6, SUIT], [10, 5.6, 11, 11, 0.8, 5, '#16315E'], [19, 5.6, 12.6, 1, 6, 1, STEEL], [17.8, 11, 12, 3.6, 2, 2.4, SUIT], [9.4, 0, 17, 3, 3, 1.4, INK], [14, 0, 17, 3, 3, 1.4, INK], [18.6, 0, 17, 3, 3, 1.4, INK]] satisfies Box[]) +
      plane('l', 18.4, 12.6, 14.42, px(0, 0, 0.9, 1, '#17212B') + px(1.5, 0, 0.9, 1, '#8FD0FF', 'blink')),
  }),
  // The lab of whoever came from further away.
  dev: accent => ({
    back:
      deck('#43386B', accent) +
      floor(`<circle r="17" fill="#55488A"/><circle r="12.4" fill="none" stroke="#D8F57A" stroke-width=".8" stroke-dasharray="4 3"/>`) +
      solid([[-16, 0, -20.4, 30, 2, 2.6, HULL]]) +
      plane('l', -18, 24, -19, `<path d="M4 22L0 2Q0 0 2 0h32q2 0 2 2l-4 20z" fill="#37E0C8" fill-opacity=".2" stroke="#7CF5E2" stroke-width=".6"/>` +
        [[5, 11, '#D8F57A'], [7, 15, '#7CF5E2'], [7, 9, '#F4F6FF'], [9, 13, '#D8F57A'], [7, 6, '#7CF5E2'], [5, 5, '#F4F6FF']].map(([x, w, c], i) => `<rect class="type y${i}" x="${x}" y="${3 + i * 2.7}" width="${w}" height="1.3" rx=".6" fill="${c}"/>`).join('') +
        '<circle cx="27" cy="10" r="4.6" fill="none" stroke="#7CF5E2" stroke-width=".6"/><path d="M27 10l3-3.4" stroke="#D8F57A" stroke-width=".9" class="blink"/>') +
      board(16, 29, -12, SAUCER) +
      shadow,
    front:
      solid([[12, 0, -6, 9, 7, 12, HULL], [12.4, 7, -5.4, 8.2, 0.8, 10.8, '#17132B']]) +
      plane('t', 16.5, 7.86, 0, '<path d="M-2.4-3.6h.01M.4-3.6h.01M-2.4-.6h.01M.4-.6h.01M-2.4 2.4h.01" stroke="#D8F57A" stroke-width="1.7" stroke-linecap="round" class="blink b1"/><path d="M2.8 2.4h.01M.4 2.4h.01M2.8-3.6h.01M2.8-.6h.01" stroke="#FF8AD8" stroke-width="1.7" stroke-linecap="round" class="blink"/>'),
  }),
}

// ---------------------------------------------------------------------------
// The sky. It is dark whatever the app's theme: the stage is a window on it.
// Everything here is painted again with each frame, so there is little of it: stars
// are three paths, and the planet and its glow a handful of shapes.

const stars = (w: number, h: number, count: number, seed: number, rest: string): string =>
  `<path d="${Array.from({ length: count }, (_, i) => `M${Math.round(scatter(i, seed) * w)} ${Math.round(scatter(i, seed + 1) * h)}h0`).join('')}" stroke-linecap="round" ${rest}/>`

const planet = (x: number, y: number, r: number): string =>
  `<g transform="translate(${num(x)} ${num(y)}) rotate(-18) scale(${num(r / 100)})"><path d="M-98-14C-170 4-196 26-176 34-140 46 20 26 120-10 190-36 206-60 176-62 154-64 124-58 92-46" fill="none" stroke="#B9A7F0" stroke-width="9" stroke-opacity=".34"/>` +
  '<circle r="100" fill="url(#giant)"/><path d="M-95-31Q0-8 95-31M-99 8Q0 34 99 8M-86 50Q0 76 86 50" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="13"/>' +
  '<path d="M-98-14C-170 4-196 26-176 34-140 46 20 26 120-10 144-19 162-28 174-37" fill="none" stroke="#D9CCFF" stroke-width="9" stroke-opacity=".6"/></g>'

export const SKY: Sky = {
  css:
    'svg{--ink:#EDF1FF;--sky:#141A3C;--deep:#04050E;--dot:#7C8CCB;--glass:#0F1536;color-scheme:dark}' +
    `.live .deep{animation:deep ${ORBIT_MS}ms ${ORBIT_EASE} var(--tour)}@keyframes deep{25%{transform:translateX(14px)}75%{transform:translateX(-14px)}}` +
    // A meteor goes by while the camera is on its way round, once.
    '.meteor{opacity:0}.live .meteor{animation:meteor 1.5s linear calc(var(--tour) + 2.6s)}@keyframes meteor{0%{opacity:0;transform:none}15%,70%{opacity:1}to{opacity:0;transform:translateX(520px)}}',
  defs:
    '<radialGradient id="giant" cx=".3" cy=".25" r=".85"><stop stop-color="#F0B48A"/><stop offset=".45" stop-color="#A8648F"/><stop offset="1" stop-color="#1C1440"/></radialGradient>' +
    '<radialGradient id="mist"><stop stop-color="#7A4FD0" stop-opacity=".34"/><stop offset="1" stop-color="#7A4FD0" stop-opacity="0"/></radialGradient>',
  back: (w, h) =>
    `<g class="deep on" style="--on:1"><ellipse cx="${num(w * 0.16)}" cy="${num(h * 0.3)}" rx="${num(w * 0.42)}" ry="${num(h * 0.34)}" fill="url(#mist)"/>` +
    stars(w, h, 90, 11, 'stroke="#8E9AD0" stroke-width="1"') +
    stars(w, h, 24, 21, 'stroke="#fff" stroke-width="1.6" class="blink"') +
    stars(w, h, 16, 31, 'stroke="#FFE9C2" stroke-width="2.1" class="blink b1"') +
    `${planet(w * 0.9, h * 0.13, Math.min(w, h) * 0.15)}</g>` +
    `<g transform="translate(${num(w * 0.62)} ${num(h * 0.06)}) rotate(152)"><g class="meteor"><path d="M0-1.6L-120 0 0 1.6z" fill="#CFE0FF" fill-opacity=".5"/><circle r="2" fill="#fff"/></g></g>`,
  // Orbits, with the mothership where the sun would be.
  ground: (_, home) =>
    `<g transform="translate(${num(home.x)} ${num(home.z)})" fill="none" stroke="var(--dot)">${[62, 118, 182, 254, 334].map((r, i) => `<circle r="${r}" stroke-width=".7" stroke-opacity="${num(0.5 - i * 0.07)}"${i % 2 ? ' stroke-dasharray="3 5"' : ''}/>`).join('')}</g>`,
}

export const SPACE: Art = {
  wear: costume => ({ suit: SUIT, gloves: '#B9C0CF', ...WEAR[costume]() }),
  set: (costume, accent) => SETS[costume](accent),
}

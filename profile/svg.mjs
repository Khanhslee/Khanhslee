import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import subsetFont from 'subset-font'
import * as icons from 'simple-icons'

const font = await readFile(createRequire(import.meta.url).resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2'))
const subsets = new Map()
export const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const clip = (value, length) => value.length > length ? value.slice(0, length - 1) + '…' : value
const round = x => Math.round(x * 100) / 100

// Each shape is complete without CSS. Only opt in to motion when the browser permits it.
const effects = {
  pop: 'opacity:0;transform:scale(.15)',
  drop: 'opacity:0;transform:translateY(-44px)',
  flip: 'opacity:0;transform:perspective(450px) rotateY(90deg)',
  draw: 'opacity:0;transform:scaleY(0)',
  fade: 'opacity:0;transform:translateY(5px)',
  light: 'opacity:0;transform:scale(.5)',
  streak: 'opacity:0;transform:scale(.25)'
}
function motion(names, theme) {
  let css = ''
  for (const n of names) {
    const frame = effects[n]
    const center = n === 'draw' ? 'top' : 'center'
    const middle = n === 'light'
      ? `3%{fill:${theme.squares[3]}}8%{fill:${theme.squares[4]}}11%{fill:${theme.squares[1]}}15%{fill:${theme.squares[4]}}`
      : n === 'streak' ? '3%{transform:scale(1.25)}6%{transform:scale(1)}' : ''
    css += `.${n}{transform-box:fill-box;transform-origin:${center};animation:${n} 12s ease-in-out infinite backwards}
@keyframes ${n}{0%,100%{${frame}}3%,80%{opacity:1;transform:none}${middle}84%{${frame}}}
`
  }
  return `@media (prefers-reduced-motion:no-preference){${css}}`
}

export function canvas(width, height, theme) {
  const { text, secondary, card, border, squares: s } = theme
  const chars = new Set()
  const used = new Set()
  function anim(effect, delay = 0) {
    if (!effect) return ''
    used.add(effect)
    return ` class="${effect}" style="animation-delay:${Math.round(delay)}ms"`
  }
  function group(body, effect, delay) {
    return `<g${anim(effect, delay)}>${body}</g>`
  }
  function rect(x, y, w, h, fill, radius = 0, stroke, effect, delay) {
    return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${radius}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="2"` : ''}${anim(effect,delay)}/>`
  }
  function square(x, y, size, fill, effect, delay, radius = 2) {
    return rect(x, y, size, size, fill, radius, null, effect, delay)
  }
  function label(x, y, value, size = 24, fill = text, anchor = 'start') {
    for (const c of String(value)) chars.add(c)
    return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${fill}">${escape(value)}</text>`
  }
  function pixel(x, y, rows, unit = 4, color = s[3]) {
    return rows.split('/').map((row, j) => [...row].map((v, i) =>
      v === '#' ? square(x+i*unit, y+j*unit, unit, color, null, 0, 0) : '').join('')).join('')
  }
  const glyphs = {
    git: '##..##./##..##./.#...#./.####../.#...../##...../##.....',
    stack: '###.###/###.###/###.###/......./###.###/###.###/###.###',
    stats: '.....##/.....##/...#.##/...#.##/##.#.##/##.#.##/##.#.##',
    code: '..#.#../.#...#./#.....#/.#...#./..#.#..',
    fire: '...#.../...##../.#.###./.#####./#######/###.###/.#...#.',
    folder: '###..../#######/#.....#/#.....#/#.....#/#######',
    pin: '..###../.#####./.##.##./.#####./..###../...#...',
    arrow: '..####/....##/...#.#/..#..#/.#..../#.....',
    prompt: '#...../.#..../..#.../.#..../#.####'
  }
  function glyph(name, x, y, u = 4, color) {
    return pixel(x,y,glyphs[name],u,color)
  }
  function heading(icon, title, sample = false) {
    return glyph(icon, 34, icon === 'code' ? 34 : 29) + label(80, 54, title, 30) +
      (sample ? label(width-32, 52, 'Sample data', 19, secondary, 'end') : '')
  }
  function logo(name, x, y, size, color = s[4]) {
    const key = name.toLowerCase().replace(/[^a-z0-9]/g, '')
    const icon = icons['si' + key[0]?.toUpperCase() + key.slice(1)]
    const paths = {
      java: 'M4 12h13v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z M17 13h2a2.5 2.5 0 0 1 0 5h-3 M3 23h17 M10 9c-5-4 6-4 2-8 M13 10c-3-3 4-3 3-6',
      vscode: 'M17 2l5 2v16l-5 2L2 8l2-2 13 9V2z M17 2L2 16l2 2 13-9 M17 15v7',
      fallback: 'M3 3h18v18H3z M7 8l4 4-4 4 M13 16h4'
    }
    const content = icon ? `<path fill="${color}" d="${icon.path}"/>`
      : `<path d="${paths[key] ?? paths.fallback}" stroke="${color}" stroke-linejoin="round" stroke-width="1.6" fill="none"/>`
    return `<g transform="translate(${x} ${y}) scale(${size/24})">${content}</g>`
  }
  async function svg(body, alt) {
    const key = [...chars].sort().join('')
    if (!subsets.has(key)) {
      const buffer = await subsetFont(font, key, { targetFormat: 'woff2', keepFeatures: [] })
      subsets.set(key, buffer.toString('base64'))
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${escape(alt)}</title>
<style>
@font-face{font-family:JetBrainsMono;src:url(data:font/woff2;base64,${subsets.get(key)}) format("woff2");font-weight:600}
text{font-family:JetBrainsMono,monospace;font-weight:600;font-variant-ligatures:none}
${motion(used, theme)}
</style>
${rect(1,1,width-2,height-2,card,20,border)}
${body}
</svg>\n`
  }
  return { ...theme, s, group, rect, square, label, glyph, heading, logo, svg }
}

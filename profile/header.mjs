import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

// Seven rows of five-bit scan lines per character.
const letters = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  h:[16,16,22,25,17,17,17], l:[12,4,4,4,4,4,14], e:[0,0,14,17,31,16,15]
}

export async function portrait({ file, left, top, size }) {
  return sharp(fileURLToPath(new URL(file, import.meta.url)))
    .extract({ left, top, width: size, height: size })
    .resize(40,40).greyscale().sharpen({sigma:0.8}).raw().toBuffer()
}

export function header(c, config, pixels, dark) {
  const { s, square, label, group, glyph, secondary } = c
  const shades = dark
    ? [s[1], '#821117', s[2], s[3], s[4], '#FF8984', '#FFB5A9']
    : [s[4], '#B10E14', s[3], '#EF5050', s[2], '#F5A69E', s[1]]
  let body = ''
  for (const [i, tone] of pixels.entries()) {
    const x = i%40, y = Math.floor(i/40)
    const level = [31,53,76,102,130,157,config.photo.background].findIndex(t => tone < t)
    body += square(32+x*9, 31+y*9, 7.8, shades[level] ?? s[0], 'pop', (x+y)*16, 1.6)
  }

  // Stable pseudo-random background so unchanged inputs don't create daily diffs.
  let seed = 37
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const name = [...config.name]
  const cols = Math.max(35, name.length*7+1)
  const pitch = 795/cols
  for (let x=0; x<cols; x++) {
    const ch = name[Math.floor((x-1)/7)]
    const rows = letters[ch] ?? letters[ch?.toUpperCase()]
    for (let y=0; y<9; y++) {
      const bit = (x-1)%7
      const lit = bit >= 0 && bit < 5 && (rows?.[y-1] & (16 >> bit))
      const px = 450 + pitch*x, py = 41 + pitch*y
      const shade = random()
      const base = shade < .68 ? 0 : shade < .95 ? 1 : 2
      body += square(px,py,pitch-3.6,s[base], 'pop', x*13+y*23, 3.5)
      if (lit) body += square(px,py,pitch-3.6,s[4], 'light', 480+x*1100/cols+y*9, 3.5)
    }
  }
  body += group(label(450,303,config.role,Math.min(30, Math.floor(795/(config.role.length*.6)))), 'fade', 920)
  body += group(glyph('pin',448,345,4) + label(488,366,config.location,25,secondary) +
    label(1240,366,'@'+config.username,25,s[4],'end'), 'fade', 1120)
  return body
}

import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { DOMParser } from '@xmldom/xmldom'
import sharp from 'sharp'

const dir = new URL('cards/', import.meta.url)
const readme = await readFile(new URL('../README.md',import.meta.url),'utf8')
const files = (await readdir(dir)).filter(name => name.endsWith('.svg'))
assert.ok(files.length)
const references = [...readme.matchAll(/(?:srcset|src)="profile\/cards\/([^"]+)"/g)].map(m=>m[1])
assert.deepEqual(references.sort(), files.sort())
for (const name of files) {
  const bytes = await readFile(new URL(name,dir))
  const doc = new DOMParser({ onError: (level, message) => assert.fail(name+' '+level+' '+message) })
    .parseFromString(bytes.toString(), 'image/svg+xml')
  const root = doc.documentElement
  assert.equal(root.namespaceURI, 'http://www.w3.org/2000/svg')
  assert.equal(root.localName, 'svg')
  const style = doc.getElementsByTagName('style')[0].textContent
  assert.match(style, /prefers-reduced-motion:no-preference/)
  assert.match(style, /@keyframes/)
  assert.match(style, /data:font\/woff2;base64,d09GMg/)
  assert.doesNotMatch(bytes.toString(), /<(script|image|a|animate)\b|:hover|url\((?!data:)|\b(?:NaN|Infinity|undefined)\b/)
  await sharp(bytes).png().toBuffer()
}
console.log(`Checked XML, embedded fonts, motion rules, README references and rasterization for ${files.length} SVGs.`)

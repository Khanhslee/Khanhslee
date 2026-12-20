import { mkdir, readFile, readdir, writeFile, unlink } from 'node:fs/promises'
import { canvas, escape } from './svg.mjs'
import { portrait, header } from './header.mjs'
import * as draw from './cards.mjs'
import { sample, shares, streaks } from './metrics.mjs'

const here = path => new URL(path, import.meta.url)
const config = JSON.parse(await readFile(here('config.json')))
let data
try {
  const snapshot = JSON.parse(await readFile(here('data/github.json')))
  if (snapshot.login === config.username) data = snapshot
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
if (!data) {
  data = sample()
  console.log('No cached data for this account. Labelling the three demo cards as sample data.')
}
const pixels = await portrait(config.photo)
await mkdir(here('cards/'), { recursive:true })
const generated = new Set()
const rows = []
const prefix = data.sample ? 'Sample data. ' : ''
const slug = text => text.toLowerCase().replace(/[^a-z0-9_-]+/g,'-')
const count = (n, word, plural = word+'s') => n+' '+(n===1 ? word : plural)

async function card(id, width, height, alt, render, url) {
  for (const mode of ['light','dark']) {
    const context = canvas(width,height,config.themes[mode])
    const image = await context.svg(render(context,mode==='dark'),alt)
    const file = `${id}-${mode}.svg`
    if (generated.has(file)) throw new Error('Duplicate card: '+id)
    generated.add(file)
    await writeFile(here('cards/'+file),image)
  }
  const path = `profile/cards/${id}`
  const percent = width === 1280 ? 100 : width === 630 ? 49 : 23
  const picture = `<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.svg">` +
    `<img src="${path}-light.svg" width="${percent}%" alt="${escape(alt)}"></picture>`
  if (!url) return picture
  if (new URL(url).protocol !== 'https:') throw new Error('Expected HTTPS link for '+id)
  return `<a href="${escape(url)}">${picture}</a>`
}

function row(...items) {
  rows.push('<p align="center">\n'+items.join('\n')+'\n</p>')
}
row(await card('header',1280,420,`${config.name} (@${config.username}) — ${config.role} ${config.location}`,
  (c,dark) => header(c,config,pixels,dark)))
row(await card('about',1280,92+config.about.length*55,
  config.about.map(({date,message}) => date+': '+message).join(' • '), c => draw.about(c,config.about)))
row(await card('stack',1280,98+Math.ceil(config.stack.length/8)*154,
  'Stack: '+config.stack.join(', '), c => draw.stack(c,config.stack)))
row(await card('stats',630,402,
  prefix+[count(data.commits,'commit'), count(data.prs,'pull request'), count(data.issues,'issue'),
    count(data.stars,'star'), count(data.repos,'public repository','public repositories')].join(', '),
  c => draw.stats(c,data)),
  await card('languages',630,402,prefix+'Languages by bytes in non-fork repositories: '+
    (shares(data.languages).map(r => r.name+' '+r.percent+'%').join(', ') || 'No data'), c => draw.languages(c,data)))
const {current, longest, first, last} = streaks(data.calendar)
row(await card('streak',1280,301,
  prefix+`${first} to ${last}: ${count(data.calendar.totalContributions,'contribution')}. Current streak: ${count(current.length,'day')}. Longest: ${count(longest.length,'day')}.`,
  c => draw.streak(c,data)))

if (config.projects.length) {
  row(await card('projects',1280,84,'Projects',c => c.group(c.heading('folder','Projects'),'fade',0)))
  const projects = []
  for (const entry of config.projects) {
    const custom = typeof entry === 'string' ? { name:entry } : entry
    const cached = data.repositories?.find(repo => repo.name.toLowerCase() === custom.name.toLowerCase())
    const repo = { ...cached, ...custom }
    projects.push(await card('project-'+slug(repo.name),630,218,
      [repo.name,repo.description,repo.language,...(repo.tags ?? [])].filter(Boolean).join(' · '),
      c => draw.project(c,repo),repo.url ?? `https://github.com/${config.username}/${encodeURIComponent(repo.name)}`))
  }
  while (projects.length) row(...projects.splice(0,2))
}

const links = []
for (const [i,{name,url}] of config.links.entries()) {
  links.push(await card('link-'+slug(name),294,98,name,c => draw.link(c,name,i%4),url))
}
while (links.length) row(...links.splice(0,4))
row(await card('footer',1280,98,config.footer.command+' — '+config.footer.result,c => draw.footer(c,config.footer)))

// Remove obsolete generated cards when links or featured projects are removed.
for (const name of await readdir(here('cards/'))) {
  if (/^(?:projects|project-[\w-]+|link-[\w-]+)-(?:dark|light)\.svg$/.test(name) && !generated.has(name)) {
    await unlink(here('cards/'+name))
  }
}
await writeFile(here('../README.md'),rows.join('\n\n')+'\n')
console.log(`Rendered ${generated.size} SVGs and README.md`)

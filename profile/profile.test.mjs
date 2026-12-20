import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, readFile, writeFile, copyFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { shares, streaks } from './metrics.mjs'

test('rounding assigns all 100 cells, even for ties and long tails', () => {
  assert.deepEqual(shares({}), [])
  assert.deepEqual(shares({ A:1, B:1, C:1 }).map(r => r.percent), [34,33,33])
  const many = shares({ A:200, B:4, C:3, D:2, E:2, F:1, G:1 })
  assert.equal(many.reduce((s,r) => s+r.percent,0),100)
  assert.equal(many.at(-1).name, 'Other')
})

test('streaks span calendar columns and break on a zero day', () => {
  const week = (...counts) => ({contributionDays: counts.map((n,i) => ({date:String(i),contributionCount:n}))})
  const result = streaks({weeks:[week(0,1,2),week(1,0,1)]})
  assert.equal(result.current.length,1)
  assert.equal(result.longest.length,3)
  assert.equal(streaks({weeks:[week(0,0)]}).longest.length,0)
})

test('offline rendering marks demo data, links projects, then removes stale cards', async t => {
  // Work in an isolated, ignored directory so the real cache and README are untouched.
  const source = fileURLToPath(new URL('.',import.meta.url))
  await mkdir(join(source,'data'),{recursive:true})
  const root = await mkdtemp(join(source,'data','test-'))
  t.after(() => rm(root,{recursive:true,force:true}))
  const dir = join(root,'profile')
  await mkdir(dir)
  const config = JSON.parse(await readFile(join(source,'config.json')))
  for (const file of ['fetch.mjs','render.mjs','header.mjs','cards.mjs','metrics.mjs','svg.mjs','check.mjs',config.photo.file]) {
    await copyFile(join(source,file),join(dir,file))
  }
  const run = script => execFileSync(process.execPath,[join(dir,script+'.mjs')],{
    env:{ ...process.env, GITHUB_TOKEN:'' }, encoding:'utf8'
  })
  assert.match(run('fetch'),/Skipping fetch/)
  config.projects = ['example', {name:'demo',description:'<a> & "b"',language:'Java',tags:['java','mod']}]
  await writeFile(join(dir,'config.json'),JSON.stringify(config))
  run('render')
  run('check')
  const md = await readFile(join(root,'README.md'),'utf8')
  assert.equal(md.match(/Sample data/g).length,3)
  assert.ok(md.includes(`href="https://github.com/${config.username}/example"`))
  assert.ok(md.includes('&lt;a&gt; &amp; &quot;b&quot;'))
  config.projects = []
  await writeFile(join(dir,'config.json'),JSON.stringify(config))
  run('render')
  assert.ok(!(await readdir(join(dir,'cards'))).some(file => file.startsWith('project')))
})

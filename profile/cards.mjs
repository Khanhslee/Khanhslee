import { createHash } from 'node:crypto'
import { clip } from './svg.mjs'
import { shares, streaks } from './metrics.mjs'

export function about(c, entries) {
  const { s, square, group, rect, label, secondary, heading, card } = c
  let body = heading('git', 'git log --graph')
  entries.forEach(({message, date}, i) => {
    const hash = createHash('sha1').update(message).digest('hex').slice(0,7)
    const y = 107+i*55, delay = 180+i*345
    if (i) body += rect(46,y-55,4,55,s[2],0,null,'draw',delay-300)
    const marker = i === 0 ? '(HEAD -> main)' : ''
    const offset = i === 0 ? 193 : 0
    const size = Math.min(21, (893-offset)/(.6*message.length))
    body += group(
      square(38,y-10,20, i ? s[2] : s[3], null,0,4) +
      square(44,y-4,8,card,null,0,1) +
      label(80,y+7,hash,21,s[4]) +
      label(198,y+7,marker,21,s[4]) +
      label(198+offset,y+7,message,size) +
      label(1244,y+7,date,21,secondary,'end'), 'fade',delay)
  })
  return body
}

export function stack(c, names) {
  const { card, border, heading, group, label, logo, rect } = c
  let body = heading('stack','Stack')
  names.forEach((name,i) => {
    const x = 33+(i%8)*154, y = 84+Math.floor(i/8)*154
    body += group(rect(x,y,136,136,card,12,border) +
      logo(name,x+39,y+20,58) +
      label(x+68,y+112,name,Math.min(19,200/name.length),undefined,'middle'), 'flip',i*155)
  })
  return body
}

const statsKeys = { commits:'Commits', prs:'PRs', issues:'Issues', stars:'Stars', repos:'Repos' }
export function stats(c, data) {
  const { s, square, group, heading, label, secondary } = c
  let body = heading('stats', 'GitHub stats', data.sample)
  const max = Math.max(1,...Object.keys(statsKeys).map(key => data[key]))
  Object.entries(statsKeys).forEach(([key, title], i) => {
    const x = 87+i*114, value = data[key]
    const rows = Math.ceil(10*Math.log1p(value)/Math.log1p(max))
    for (let j=0; j<rows; j++) {
      const color = s[1+Math.floor(j*4/rows)]
      for (let k=0; k<4; k++) {
        body += square(x-36+k*19, 314-j*19,16,color,'drop', i*126+j*91+k*27,3)
      }
    }
    const number = value.toLocaleString('en-US')
    body += group(label(x,317-rows*19,number,Math.min(29,164/number.length),undefined,'middle'),
      'fade', i*126+rows*91+85)
    body += label(x,369,title,21,secondary,'middle')
  })
  return body
}

export function languages(c, data) {
  const { s, square, group, heading, label, secondary } = c
  let body = heading('code', 'Languages', data.sample)
  const rows = shares(data.languages)
  const colors = [s[4],s[3],s[2],s[1],secondary,c.text]
  const cells = []
  rows.forEach(({name, percent}, i) => {
    const y = 236 - (rows.length-1)*23+i*46
    cells.push(...Array(percent).fill(colors[i]))
    body += group(square(332,y-15,18,colors[i],null,0,3) +
      label(365,y+2,clip(name,13),21) + label(600,y+2,percent+'%',21,secondary,'end'), 'fade',i*135+300)
  })
  for (let i=0; i<100; i++) {
    body += square(34+(i%10)*27,100+Math.floor(i/10)*27,23,cells[i] ?? s[0],'pop',i*15,4)
  }
  if (!rows.length) body += label(330,240,'No language data',22,secondary)
  return body
}

const dateFormat = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const dateText = date => dateFormat.format(new Date(date))
function range(start,end) {
  if (!start) return 'No active days'
  if (start === end) return dateText(start)+', '+start.slice(0,4)
  if (start.slice(0,4) !== end.slice(0,4)) return dateText(start)+' '+start.slice(0,4)+' – '+dateText(end)+' '+end.slice(0,4)
  return dateText(start)+' – '+dateText(end)+', '+end.slice(0,4)
}

export function streak(c, data) {
  const { s, square, heading, rect, group, secondary, label } = c
  const { calendar } = data
  const { current, longest, first, last } = streaks(calendar)
  let body = heading('fire','Contribution streak', data.sample)
  const levels = ['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE']
  const step = 805/calendar.weeks.length
  let lastMonth = -4
  calendar.weeks.forEach(({contributionDays}, w) => {
    const x = 84 + step*w
    const d = contributionDays[0].date
    if (+d.slice(-2) <= 7 && w-lastMonth > 2 && w < calendar.weeks.length-2) {
      body += label(Math.round(x),101,dateText(d).split(' ')[0],18,secondary)
      lastMonth = w
    }
    for (const day of contributionDays) {
      const y = 118+day.weekday*step
      const color = s[levels.indexOf(day.contributionLevel)]
      body += square(x,y,step-2.5,color,'pop',w*16+day.weekday*25)
      const j = longest.indexOf(day.date)
      if (j !== -1) {
        body += group(square(x,y,step-2.5,s[4])+square(x+4,y+4,step-10.5,c.card,null,0,1),
          'streak',1120+700*j/longest.length)
      }
    }
  })
  for (const [i,day] of ['Mon','Wed','Fri'].entries()) {
    body += label(33,145+i*step*2,day,18,secondary)
  }
  body += square(85,252,15,s[4])+square(90,257,5,c.card,null,0,1)+label(112,266,'Longest streak',18,secondary)
  body += label(676,266,'Less',18,secondary) + label(841,266,'More',18,secondary)
  s.forEach((color,i) => { body += square(731+i*21,252,15,color) })
  body += rect(914,82,2,189,c.border)
  const summary = [
    [calendar.totalContributions, 'contributions', range(first,last)],
    [current.length,'current',current.length ? range(current[0],current.at(-1)) : 'As of '+range(last,last)],
    [longest.length,'longest',range(longest[0],longest.at(-1))]
  ]
  summary.forEach(([value, name, dates], i) => {
    const y = 96 + i*71
    const title = i ? value+' day'+(value===1?'':'s')+' · '+name : value+' '+(value===1?'contribution':name)
    body += group(label(948,y,title,24,i===2?s[4]:c.text) +
      label(948,y+27,dates,19,secondary), 'fade',400+460*i)
  })
  return body
}

export function project(c, repo) {
  const { s, label, square, group, glyph, secondary, border, rect } = c
  let body = label(30,48,clip(repo.name,31),27) + glyph('arrow',572,26)
  const description = repo.description || ''
  const cut = description.length <= 42 ? 42 : description.lastIndexOf(' ',42)
  const split = cut > 0 ? cut : 42
  body += label(30,92,description.slice(0,split),22,secondary)
  body += label(30,122,clip(description.slice(split).trim(),42),22,secondary)
  let x = 30
  if (repo.language) {
    body += group(square(x,163,16,s[3]) + label(x+26,179,clip(repo.language,14),20),'pop',140)
    x += 52+12*Math.min(14,repo.language.length)
  }
  for (const tag of repo.tags ?? []) {
    const width = 22+11*tag.length
    if (x+width>600) break
    body += group(rect(x,153,width,36,'none',7,border)+label(x+11,178,tag,18,secondary),'pop',x*2)
    x += width+10
  }
  return group(body,'fade',0)
}

export function link(c, name, index) {
  const { group, label, logo, glyph, s } = c
  return group(logo(name,24,30,38) + label(78,58,name,24) + glyph('arrow',251,38,3,s[3]), 'flip',index*170)
}

export function footer(c, { command, result }) {
  const { s, group, label, glyph, square } = c
  let body = glyph('prompt',34,39) + label(80,59,command,24)
  for (let i=0; i<26; i++) {
    const x = 399+i*19.5
    body += square(x,42,16,s[0]) + square(x,42,16,s[1+Math.floor(i*4/26)],'pop',70+i*55)
  }
  return body + group(label(1244,59,result,24,s[4],'end'),'fade',1590)
}

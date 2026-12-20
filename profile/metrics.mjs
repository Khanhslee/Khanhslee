// Allocate the integer grid cells by largest remainder, keeping at most six legend rows.
export function shares(languages) {
  const sizes = Object.entries(languages).filter(([, bytes]) => bytes > 0).sort((a,b) => b[1] - a[1])
  const total = sizes.reduce((n, [, bytes]) => n + bytes, 0)
  if (sizes.length > 6) {
    const rest = sizes.splice(5)
    sizes.push(['Other', rest.reduce((n, [, bytes]) => n + bytes, 0)])
  }
  const rows = sizes.map(([name, size]) => {
    const exact = 100 * size / total
    return { name, percent: Math.floor(exact), fraction: exact % 1 }
  })
  const missing = 100 - rows.reduce((n, row) => n + row.percent, 0)
  for (const row of [...rows].sort((a,b) => b.fraction - a.fraction).slice(0, missing)) row.percent++
  return rows.filter(row => row.percent)
}

export function streaks(calendar) {
  const days = calendar.weeks.flatMap(w => w.contributionDays)
  let current = [], longest = []
  for (const day of days) {
    if (day.contributionCount) {
      current.push(day.date)
      if (current.length > longest.length) longest = current
    } else current = []
  }
  return { current, longest, first: days[0].date, last: days.at(-1).date }
}

// A fixed, explicitly labelled demo for offline clones.
export function sample() {
  const weeks = Array.from({ length: 53 }, (_, w) => ({
    contributionDays: Array.from({ length: w === 52 ? 1 : 7 }, (_, weekday) => {
      const i = w * 7 + weekday
      const n = i % 17 < 6 || i % 11 === 1 || i >= 362 ? i % 4 + 1 : 0
      return {
        date: new Date(Date.UTC(2024, 0, 7 + i)).toISOString().slice(0,10),
        weekday, contributionCount: n,
        contributionLevel: ['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'][n]
      }
    })
  }))
  const totalContributions = weeks.flatMap(w => w.contributionDays).reduce((n, d) => n+d.contributionCount,0)
  return {
    sample: true, commits: 120, prs: 16, issues: 8, stars: 24, repos: 10,
    languages: { Python: 55, Java: 28, Shell: 11, Other: 6 },
    calendar: { weeks, totalContributions }
  }
}

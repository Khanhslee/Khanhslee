import { readFile, mkdir, writeFile } from 'node:fs/promises'

const token = process.env.GITHUB_TOKEN
if (!token) {
  console.log('GITHUB_TOKEN is unset. Skipping fetch. The renderer can use cached or sample data.')
  process.exit(0)
}
const config = JSON.parse(await readFile(new URL('config.json', import.meta.url)))
async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards'
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000)
  })
  if (!res.ok) throw new Error(`GitHub GraphQL returned HTTP ${res.status}`)
  const { data, errors } = await res.json()
  if (errors?.length) throw new Error(errors.map(e => e.message).join('\n'))
  return data
}

const languages = `languages(first: 100, after: $languageCursor, orderBy: {field: SIZE, direction: DESC}) {
  edges { size node { name } }
  pageInfo { hasNextPage endCursor }
}`
const query = `query Profile($login:String!, $cursor:String, $languageCursor:String, $first:Boolean!) {
  user(login:$login) {
    followers @include(if:$first) { totalCount }
    contributionsCollection @include(if:$first) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
    repositories(first:50, after:$cursor, privacy:PUBLIC, ownerAffiliations:OWNER, orderBy:{field:NAME,direction:ASC}) {
      nodes {
        name isFork stargazerCount description primaryLanguage { name }
        repositoryTopics(first:4) { nodes { topic { name } } }
        ${languages}
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

const login = config.username
const snapshot = { login, repos: 0, stars: 0, languages: {}, repositories: [] }
let cursor = null
do {
  const { user } = await graphql(query, { login, cursor, first: !cursor })
  if (!cursor) {
    const c = user.contributionsCollection
    Object.assign(snapshot, {
      followers: user.followers.totalCount,
      commits: c.totalCommitContributions,
      prs: c.totalPullRequestContributions,
      issues: c.totalIssueContributions,
      calendar: c.contributionCalendar
    })
  }
  for (const repo of user.repositories.nodes) {
    snapshot.repos++
    snapshot.stars += repo.stargazerCount
    snapshot.repositories.push({
      name: repo.name,
      description: repo.description,
      language: repo.primaryLanguage?.name,
      tags: repo.repositoryTopics.nodes.map(n => n.topic.name)
    })
    // Count owned public repos for stats, but don't credit upstream code to this author.
    if (repo.isFork) continue
    let page = repo.languages
    while (page) {
      for (const { node, size } of page.edges) {
        snapshot.languages[node.name] = (snapshot.languages[node.name] ?? 0) + size
      }
      if (!page.pageInfo.hasNextPage) break
      const more = await graphql(`query More($login:String!, $name:String!, $languageCursor:String) {
        repository(owner:$login, name:$name) { isPrivate ${languages} }
      }`, { login, name: repo.name, languageCursor: page.pageInfo.endCursor })
      if (more.repository.isPrivate) throw new Error('Repository visibility changed during fetch')
      page = more.repository.languages
    }
  }
  const { pageInfo } = user.repositories
  cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null
} while (cursor)

const dir = new URL('data/', import.meta.url)
await mkdir(dir, { recursive: true })
await writeFile(new URL('github.json', dir), JSON.stringify(snapshot, null, 2) + '\n')
console.log(`Fetched @${login}: ${snapshot.repos} public repositories, ${snapshot.calendar.totalContributions} contributions.`)

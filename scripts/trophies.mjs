// Draws assets/trophies.svg from GitHub data. Run daily by .github/workflows/trophies.yml.
// If GitHub cannot be reached, nothing is written and the last good picture stays.
import fs from 'node:fs'

const LOGIN = 'StephenSouth13'
const DATA = 'assets/trophies.json'
const OUT = 'assets/trophies.svg'

// Cup scale from github.com/ryo-ma/github-profile-trophy, highest first.
const LEVELS = ['SSS', 'SS', 'S', 'AAA', 'AA', 'A', 'B', 'C']
const SCALE = {
  contributions: [4000, 2000, 1000, 500, 200, 100, 10, 1],
  prs: [1000, 500, 200, 100, 50, 20, 10, 1],
  repos: [50, 45, 40, 35, 30, 20, 10, 1],
  stars: [2000, 700, 200, 100, 50, 30, 10, 1],
  followers: [1000, 400, 200, 100, 50, 20, 10, 1],
}
const level = (key, n) => LEVELS[SCALE[key].findIndex((min) => n >= min)] ?? 'C'

// Rank formula from github.com/anuraghazra/github-readme-stats.
export function rank(d) {
  const exp = (x) => 1 - 2 ** -x
  const log = (x) => x / (1 + x)
  const score = 2 * exp(d.contributions / 250) + 3 * exp(d.prs / 50) + exp(d.issues / 25) +
    exp(d.reviews / 2) + 4 * log(d.stars / 50) + log(d.followers / 10)
  const top = (1 - score / 12) * 100
  return ['S', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'][[1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100].findIndex((t) => top <= t)]
}

async function load(token) {
  const query = `query($login:String!,$after:String){user(login:$login){
    followers{totalCount} issues{totalCount} pullRequests(states:MERGED){totalCount}
    contributionsCollection{totalPullRequestReviewContributions contributionCalendar{totalContributions}}
    repositories(first:100,after:$after,ownerAffiliations:OWNER,privacy:PUBLIC){totalCount pageInfo{hasNextPage endCursor} nodes{isFork stargazerCount}}}}`
  let after = null, user, stars = 0
  do {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables: { login: LOGIN, after } }),
    })
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
    const body = await res.json()
    if (body.errors || !body.data?.user) throw new Error(JSON.stringify(body.errors ?? 'no user'))
    user = body.data.user
    for (const repo of user.repositories.nodes) if (!repo.isFork) stars += repo.stargazerCount
    after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null
  } while (after)
  const c = user.contributionsCollection
  return {
    contributions: c.contributionCalendar.totalContributions,
    prs: user.pullRequests.totalCount,
    repos: user.repositories.totalCount,
    stars,
    followers: user.followers.totalCount,
    issues: user.issues.totalCount,
    reviews: c.totalPullRequestReviewContributions,
  }
}

// The default token cannot see private repositories. A count that only covers public work
// must not replace a known total, so these two keep the last full number ("680+").
export function merge(old, now) {
  const next = { ...now, atLeast: [] }
  for (const key of ['contributions', 'prs']) {
    if (now[key] < old[key] * 0.8) { next[key] = old[key]; next.atLeast.push(key) }
  }
  return next
}

const METAL = {
  gold: ['#fff3b8', '#f7c948', '#b7791f'],
  silver: ['#ffffff', '#c3cede', '#74839a'],
  bronze: ['#ffdcbc', '#d98e55', '#8a4b22'],
}
const metal = (l) => (l[0] === 'S' ? 'gold' : l[0] === 'A' ? 'silver' : 'bronze')

export function draw(d) {
  const show = (key) => {
    if (!d.atLeast?.includes(key)) return d[key].toLocaleString('en-US')
    return `${(Math.floor(d[key] / 10) * 10).toLocaleString('en-US')}+`
  }
  const cups = [
    [rank(d), 'Overall', 'GitHub rank'],
    [level('contributions', d.contributions), show('contributions'), 'contributions'],
    [level('prs', d.prs), show('prs'), 'merged PRs'],
    [level('repos', d.repos), show('repos'), 'public repos'],
    [level('stars', d.stars), show('stars'), 'stars earned'],
    [level('followers', d.followers), show('followers'), 'followers'],
  ]
  const alt = cups.map(([l, value, name]) => `${name}: ${value}, level ${l}`).join('; ')
  const defs = Object.entries(METAL).map(([name, [a, b, c]]) =>
    `<linearGradient id="${name}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
    `<radialGradient id="${name}-glow"><stop offset="0" stop-color="${b}" stop-opacity=".34"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`).join('')
  const W = 132, G = 9.6
  const tiles = cups.map(([l, value, name], i) => {
    const m = metal(l), x = (i * (W + G)).toFixed(1), size = l.length > 2 ? 17 : l.length > 1 ? 20 : 25
    return `<g transform="translate(${x} 0)"><rect x=".75" y=".75" width="${W - 1.5}" height="182.5" rx="14" fill="url(#card)" stroke="url(#${m})" stroke-opacity=".55" stroke-width="1.5"/>` +
      `<circle cx="66" cy="62" r="58" fill="url(#${m}-glow)"/>` +
      `<g fill="none" stroke="url(#${m})" stroke-width="5.5" stroke-linecap="round"><path d="M41 32c-19-3-21 26 5 31"/><path d="M91 32c19-3 21 26-5 31"/></g>` +
      `<path d="M39 22h54c1 30-5 47-19 54v11h9c4 0 6 3 6 7H43c0-4 2-7 6-7h9V76C44 69 38 52 39 22z" fill="url(#${m})"/>` +
      `<path d="M45 27c0 18 3 31 10 39" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>` +
      `<rect x="37" y="96" width="58" height="9" rx="3" fill="url(#${m})"/>` +
      `<text x="66" y="${size > 20 ? 55 : 53}" font-size="${size}" font-weight="800" fill="#1a2440">${l}</text>` +
      `<text x="66" y="140" font-size="21" font-weight="700" fill="#fff">${value}</text>` +
      `<text x="66" y="162" font-size="13" fill="#b9c5dc">${name}</text></g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="184" viewBox="0 0 840 184" role="img" aria-label="${alt}"><defs><linearGradient id="card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2c50"/><stop offset="1" stop-color="#101a32"/></linearGradient>${defs}</defs><g font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" text-anchor="middle">${tiles}</g></svg>\n`
}

if (process.argv[1]?.endsWith('trophies.mjs')) {
  const old = JSON.parse(fs.readFileSync(DATA, 'utf8'))
  let data = old
  if (process.argv[2] !== '--offline') data = merge(old, await load(process.env.GH_TOKEN))
  const svg = draw(data)
  fs.writeFileSync(OUT, svg)
  fs.writeFileSync(DATA, `${JSON.stringify(data, null, 2)}\n`)
  console.log(data)
}

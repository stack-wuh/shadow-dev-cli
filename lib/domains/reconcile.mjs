import { repo } from '../git.mjs'
import { brief, write, tasks } from '../brief.mjs'
import { name } from '../input.mjs'
import { providerFor } from '../provider.mjs'

export async function planData(r, o) {
  const n = name(o), b = brief(r, n), q = repo(r), p = providerFor(b, r, { optional: true })
  let review = b.data.review
  if (review?.conclusion === 'passed' && review.verifiedCommit !== q.head) review = { conclusion: 'pending', verifiedCommit: null, verifiedAt: null }
  let gh = b.data.github || {}
  if (gh.repository && gh.pullRequest && !gh.pullRequestUrl) {
    const x = await p.pr(b, r)
    gh = { ...gh, pullRequestUrl: x.html_url || null }
  }
  if (gh.repository && gh.issue && !gh.issueUrl) {
    const x = await p.api(`/repos/${gh.repository}/issues/${gh.issue}`)
    gh = { ...gh, issueUrl: x.html_url || null }
  }
  const ts = tasks(b.body)
  return { name: n, nextStatus: ts.length && ts.every(x => x.done) ? 'implemented' : b.data.status, review, github: gh, brief: b.data, repo: q }
}

export function execute(r, o, x, b) {
  b.data.status = x.nextStatus
  b.data.review = x.review
  b.data.github = x.github
  write(b)
  return { status: x.nextStatus, review: x.review, github: x.github }
}

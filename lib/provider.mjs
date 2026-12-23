import { git } from './git.mjs'
import { err } from './errors.mjs'
import * as github from './providers/github.mjs'
import * as gitlab from './providers/gitlab.mjs'

// 从 remote URL 提取主机名：支持 scheme://[user@]host[:port]/path 与 [user@]host:path 两种形态。
function remoteHost(remoteUrl) {
  if (!remoteUrl) return ''
  const u = String(remoteUrl).trim()
  const scheme = u.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]+@)?(\[[^\]]+\]|[^/:]+)/i)
  if (scheme) return scheme[1].toLowerCase()
  const scp = u.match(/^(?:[^@/\\]+@)?([^:/\\]+):(?!\\)/)
  if (scp && (scp[1].includes('.') || scp[1] === 'localhost')) return scp[1].toLowerCase()
  return ''
}

export function originUrl(r) {
  if (!r) return null
  try { return git(r, ['remote', 'get-url', 'origin']) || null } catch { return null }
}

// 纯判定：GitHub 主机 → github；含 gitlab 的主机 → gitlab（优先于 brief.repository）；
// origin 缺失或其他主机（含本地 bare 路径）→ brief.github.repository 显式有值才回落 github，否则无法判定。
export function detectProvider(remoteUrl, briefRepo) {
  const host = remoteHost(remoteUrl)
  if (host === 'github.com') return 'github'
  if (host.includes('gitlab')) return 'gitlab'
  if (briefRepo) return 'github'
  return null
}

// optional=true 仅供 reconcile 这类「无 GitHub 字段时不必触网、但 GitLab 仍须响亮失败」的场景使用。
export function providerFor(b, r, { optional = false } = {}) {
  const remote = originUrl(r)
  const kind = detectProvider(remote, b?.data?.github?.repository)
  if (kind === 'github') return github
  if (kind === 'gitlab') {
    // optional 只豁免「无法判定路由」，不豁免「已判定为 GitLab 但未实现」：调用占位方法确保响亮失败。
    if (optional) gitlab.repository(b, r)
    return gitlab
  }
  if (optional) return null
  if (remote) throw err('GITHUB_REPOSITORY_REQUIRED', `GITHUB_REPOSITORY_REQUIRED: origin (${remote}) is not a GitHub remote; set --repository or brief.github.repository`)
  throw err('GITHUB_REPOSITORY_REQUIRED')
}

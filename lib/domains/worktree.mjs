import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename, dirname, join, resolve } from 'node:path'
import { git, repo } from '../git.mjs'
import { brief, write } from '../brief.mjs'
import { name } from '../input.mjs'
import { err } from '../errors.mjs'
import { projectCfg } from '../config.mjs'

// macOS 上 mkdtemp 的 /var 与 git 输出的 /private/var 指向同一路径；比对统一走 realpath。
// Windows 三重形态差:mkdtemp 返回 8.3 短名(RUNNER~1)、git 登记长名(runneradmin)、node24 realpath 带 \\?\ 前缀。
// realpathSync.native(GetFinalPathNameByHandle)展开短名并归一这些形态;普通 realpathSync 只走 GetFullPathName 不展开短名。
// canon 再统一分隔符与盘符大小写,比较不依赖任何单一形态作契约。
const msys = p => /^\/([a-z])\//i.test(p) ? `${p[1].toUpperCase()}:/${p.slice(3)}` : p
const rp = p => { try { return realpathSync.native(p) } catch { try { return realpathSync(p) } catch { return resolve(p) } } }
const canon = p => {
  let s = rp(msys(p)).replace(/^\\\\\?\\([a-zA-Z]:)/i, '$1')
  return process.platform === 'win32' ? s.replaceAll('\\', '/').toLowerCase() : s
}

const invalidTarget = msg => err('WORKTREE_TARGET_INVALID', `WORKTREE_TARGET_INVALID: ${msg}`, 1)
const safeSegment = s => typeof s === 'string' && s.length > 0 && s === s.trim()
  && s !== '.' && s !== '..' && !s.includes('..') && !s.startsWith('-') && !s.endsWith('.')
  && !/[\s/\\:*?"<>|\x00-\x1f\x7f]/.test(s)

// 主工作树根是唯一基准：从 linked worktree 调用时不能把 .worktree 嵌进 linked 根。
function layout(r) {
  const main = list(r).find(w => w.primary)
  if (!main) throw invalidTarget('repository has no primary worktree')
  return { main: main.path, root: join(main.path, '.worktree') }
}

// 目标可能尚不存在：展开最近存在的祖先的真实路径，再校验它确实落在主工作树根的 .worktree 内。
function resolvedTarget(p) {
  const abs = resolve(p)
  if (existsSync(abs)) return rp(abs)
  const parent = dirname(abs)
  if (parent === abs) return abs
  return join(resolvedTarget(parent), abs.slice(parent.length).replace(/^[\\/]+/, ''))
}

function inside(base, p) {
  const b = canon(base), t = canon(resolvedTarget(p))
  return t !== b && t.startsWith(b.endsWith('/') ? b : `${b}/`)
}

function targetPath(main, root, leaf) {
  if (!safeSegment(leaf)) throw invalidTarget(`unsafe worktree directory name: ${leaf}`)
  const target = join(root, leaf)
  if (!inside(root, target) || !inside(main, target)) throw invalidTarget(`target escapes .worktree: ${target}`)
  return target
}

function assertTaskId(r, task) {
  if (!safeSegment(task)) throw invalidTarget(`unsafe task id: ${task}`)
  try { git(r, ['check-ref-format', '--branch', `tdd/${task}`]) }
  catch { throw invalidTarget(`unsafe task id: ${task}`) }
  return task
}

function ensureRoot(root) {
  mkdirSync(root, { recursive: true })
  // 自成忽略：主工作树 git status 不出现 .worktree 噪声，也不改受版本控制的 .gitignore。
  writeFileSync(join(root, '.gitignore'), '*\n')
}

function runSetup(command, cwd) {
  if (!command) return false
  // 子进程 stdout/stderr 都接 CLI 的 stderr (fd 2)，CLI stdout 只留给最终 JSON。
  const res = spawnSync(command, { cwd, shell: true, stdio: ['ignore', 2, 2] })
  if (res.error || res.status !== 0) {
    const code = res.error ? (res.error.errno ?? res.error.code ?? -1) : (res.status ?? -1)
    throw err('WORKTREE_SETUP_FAILED', `WORKTREE_SETUP_FAILED: setup failed in ${cwd}: ${command} (exit ${code})`, 1)
  }
  return true
}

const takenAt = p => {
  if (!existsSync(p)) return false
  try { return readdirSync(p).length > 0 } catch { return true }
}

// brief 在文件系统上只有一个合法位置：它当前归属的那棵树。
// `change create` 刚写的 brief 是未跟踪文件，而 `git worktree add` 从基线派生新树——新树里没有它，
// 于是 task set/review/commit 一律 BRIEF_NOT_FOUND（实测：内容包 L 级变更被迫放弃专属 workspace）。
// 解法是**迁移而非复制**：复制会留下两份可各自演进的受管状态（=数据分裂），比报错更糟。
const briefRel = n => join('shadow-docs', 'changes', n)
const tracked = (r, rel) => git(r, ['ls-files', '--', rel]) !== ''
function treeMap(dir) {
  const out = {}
  ;(function walk(d, prefix) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name
      if (e.isDirectory()) walk(join(d, e.name), rel)
      else out[rel] = readFileSync(join(d, e.name), 'utf8')
    }
  })(dir, '')
  return out
}
// 先复制并逐文件校验一致，再删源：迁移任何一步失败都不允许留下半个 brief。
function relocate(fromRoot, toRoot, n) {
  const rel = briefRel(n), src = join(fromRoot, rel), dst = join(toRoot, rel)
  if (!existsSync(src) || existsSync(dst)) return false
  const before = treeMap(src)
  mkdirSync(dirname(dst), { recursive: true })
  cpSync(src, dst, { recursive: true })
  if (JSON.stringify(before) !== JSON.stringify(treeMap(dst))) {
    rmSync(dst, { recursive: true, force: true })
    throw err('RELOCATION_MISMATCH', `RELOCATION_MISMATCH: brief 迁往 ${dst} 校验不一致，已回退并保留源 ${src}`, 1)
  }
  rmSync(src, { recursive: true, force: true })
  return true
}
// 定位 brief：主工作树优先，否则在登记的 worktree 里找唯一副本。
function locateRoot(r, n) {
  if (existsSync(join(r, briefRel(n)))) return r
  for (const w of list(r)) if (w.path !== r && existsSync(join(w.path, briefRel(n)))) return w.path
  throw err('BRIEF_NOT_FOUND')
}
// 归属与脏检查要排除 brief 自身：它是 CLI 管理的载体，不是用户的未提交工作
const dirtyBesidesBrief = (dir, n) => {
  const rel = briefRel(n)
  try { return git(dir, ['status', '--porcelain', '--', '.', `:(exclude)${rel}`]) !== '' } catch { return null }
}

// git worktree list --porcelain 快照；porcelain 首条即主工作区，branch 已剥 refs/heads/ 前缀。
// 行尾宽容处理:Windows 上 git 输出 CRLF,\r 若残留会挂在 path 尾使 existsSync/比较恒失败。
// 跨树定位 brief：worktree 域是唯一需要「看见别的树」的域，其余域按 cwd 所在树读写。
export function locateBrief(r, o) { const n = name(o); return brief(locateRoot(r, n), n) }

export function list(r) {
  const out = []
  let cur = null
  for (const line of git(r, ['worktree', 'list', '--porcelain']).split(/\r?\n/)) {
    if (line.startsWith('worktree ')) { if (cur) out.push(cur); cur = { path: resolve(r, line.slice(9).trim()), branch: null, detached: false } }
    else if (line.startsWith('branch ')) cur.branch = line.slice(7).trim().replace(/^refs\/heads\//, '')
    else if (line === 'detached') cur.detached = true
  }
  if (cur) out.push(cur)
  return out.map((w, i) => ({ ...w, primary: i === 0 }))
}

// 变更发现覆盖主工作树与全部 worktree：brief 迁移后若只扫主树，归属反查会失明
// （occupiedBy 认不出、同名 change 可被重复创建）。同名的活动 brief 以先找到的为准。
function activeBriefs(r) {
  const out = [], seen = new Set()
  const roots = [r, ...list(r).map(w => w.path).filter(p => p !== r && existsSync(p))]
  for (const root of roots) {
    const base = join(root, 'shadow-docs', 'changes')
    if (!existsSync(base)) continue
    for (const e of readdirSync(base, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name === 'archive' || seen.has(e.name)) continue
      try { out.push({ dir: e.name, data: brief(root, e.name).data }); seen.add(e.name) } catch { /* 解析失败目录跳过,与 conflict 同规则 */ }
    }
  }
  return out
}

function cleanIn(dir, n = null) {
  if (!existsSync(dir)) return null
  if (n) { const d = dirtyBesidesBrief(dir, n); return d === null ? null : !d }
  try { return git(dir, ['status', '--porcelain']) === '' } catch { return null }
}

// 只读检视:worktree 清单 + 归属反查 + 按 brief 复杂度评级的并行建议
export function state(r, o) {
  const n = name(o), b = locateBrief(r, o), q = repo(r)
  const actives = activeBriefs(r)
  const worktrees = list(r).map(w => ({
    path: w.path,
    branch: w.branch,
    current: canon(w.path) === canon(r),
    clean: cleanIn(w.path),
    occupiedBy: actives.find(c => (c.data.workflow?.worktree && canon(c.data.workflow.worktree) === canon(w.path)) || (c.data.branch && c.data.branch === w.branch))?.dir || null,
  }))
  const mine = b.data.workflow?.worktree
  // 路径匹配即 reuse;clean 状态只是附加情报——Windows runner 上 git status 偶发失败(防病毒/瞬锁)不得否决已有 workspace
  const hasMine = !!mine && worktrees.some(w => canon(w.path) === canon(mine) && existsSync(w.path))
  const rating = /评级:\**\s*([SML])/.exec(b.body)?.[1] || null
  const recommendation = hasMine ? 'reuse' : rating === 'L' ? 'create' : 'inline'
  const nextStep = recommendation === 'create'
    ? `worktree plan --name ${n}`
    : recommendation === 'reuse' ? `work on ${mine}` : `branch plan --name ${n}`
  return { name: n, rating, recommendation, currentBranch: q.branch, worktrees, nextStep }
}

// 创建:change 固定到 <主工作树根>/.worktree/<change-name>;task 固定到 .worktree/wt-<task-id>。
// 不接受调用方传路径；主仓库基准、目标名与 setup 声明都进入 planHash。
export function planData(r, o) {
  if (o.path !== undefined) throw invalidTarget('--path is no longer accepted for worktree plan/execute')
  const hasName = o.name !== undefined, hasTask = o.task !== undefined, hasBase = o.base !== undefined
  if (hasName && (hasTask || hasBase)) throw invalidTarget('use --name alone or --task with --base')
  if (!hasName && (!hasTask || !hasBase)) throw invalidTarget('use --name <change-name> or --task <task-id> --base <sha>')
  if (hasName && !safeSegment(o.name)) throw invalidTarget(`unsafe change name: ${o.name}`)
  if (hasTask) assertTaskId(r, o.task)

  const { main, root } = layout(r)
  const setup = projectCfg('worktree.setup') ?? null

  if (hasName) {
    const n = name(o), b = locateBrief(r, o).data
    const path = targetPath(main, root, n)
    const branch = b.branch || `${b.type}/${n}`
    const base = b.baseBranch || 'main'
    const mount = git(r, ['branch', '--list', branch]) !== ''
    const taken = takenAt(path)
    const existing = b.workflow?.worktree && existsSync(b.workflow.worktree) ? b.workflow.worktree : null
    return { mode: 'change', name: n, path, branch, base, mount, taken, existing, setup, brief: b, repo: { root: main } }
  }

  const task = o.task
  const branch = `tdd/${task}`
  let base
  try { base = git(r, ['rev-parse', '--verify', `${o.base}^{commit}`]) }
  catch { throw invalidTarget(`base commit not found: ${o.base}`) }
  const path = targetPath(main, root, `wt-${task}`)
  const mount = git(r, ['branch', '--list', branch]) !== ''
  const taken = takenAt(path)
  return { mode: 'task', task, path, branch, base, mount, taken, setup, repo: { root: main } }
}

// 输出投影不泄露 brief 全文；repo 只保留主仓库基准。nextStep 按模式生成，task 模式带显式 planHash。
export function present(x, meta = {}) {
  const { brief: _brief, ...v } = x
  v.nextStep = x.mode === 'change'
    ? `worktree execute --name ${x.name} --confirm`
    : `worktree execute --task ${x.task} --base ${x.base} --plan-hash ${meta.planHash} --confirm`
  return v
}

export function execute(r, o, x, b) {
  if (x.taken) throw err('WORKTREE_PATH_TAKEN', `WORKTREE_PATH_TAKEN: ${x.path} exists and is not empty`, 1)
  if (x.mode === 'change' && x.existing) throw err('WORKTREE_EXISTS', `WORKTREE_EXISTS: change already has a worktree at ${x.existing}; remove it first`, 1)
  ensureRoot(dirname(x.path))
  if (x.mode === 'change') {
    git(r, x.mount ? ['worktree', 'add', x.path, x.branch] : ['worktree', 'add', '-b', x.branch, x.path, x.base])
    b.data.branch = x.branch
    if (b.data.status === 'draft' || b.data.status === 'proposed') b.data.status = 'branched'
    b.data.workflow.worktree = x.path
    write(b)
    // 未跟踪的 brief 不随 worktree add 出现：从实际归属树迁移到新树，成为唯一真相。
    // linked worktree 调用时 r 不是主树，必须按 brief 归属定位来源；已跟踪（稳态）时不动。
    const rel = briefRel(b.data.name)
    const from = locateRoot(r, b.data.name)
    const relocated = existsSync(join(from, rel)) && !tracked(from, rel) ? relocate(from, x.path, b.data.name) : false
    const setupExecuted = runSetup(x.setup, x.path)
    return { mode: 'change', branch: x.branch, path: x.path, mounted: x.mount, relocated, setupExecuted }
  }
  git(r, x.mount ? ['worktree', 'add', x.path, x.branch] : ['worktree', 'add', '-b', x.branch, x.path, x.base])
  const setupExecuted = runSetup(x.setup, x.path)
  return { mode: 'task', task: x.task, branch: x.branch, path: x.path, mounted: x.mount, setupExecuted }
}

// task 清理只认已登记、直接位于主仓库 .worktree/wt-* 且当前分支为 tdd/<task> 的工作树。
function registeredTasks(r, worktreeRoot) {
  const parent = canon(worktreeRoot)
  return list(r)
    .filter(w => !w.primary && canon(dirname(w.path)) === parent && basename(w.path).startsWith('wt-'))
    .map(w => ({ task: basename(w.path).slice(3), path: w.path, branch: w.branch }))
    .filter(t => safeSegment(t.task) && t.branch === `tdd/${t.task}`)
    .sort((a, b) => a.task < b.task ? -1 : a.task > b.task ? 1 : 0)
}

// 回收 change：对象是 brief 记录的 workflow.worktree；脏工作区响亮拒绝，不做隐式删除。
export function removePlanData(r, o) {
  if (o.path !== undefined) throw invalidTarget('--path is no longer accepted for worktree remove')
  if (o.base !== undefined) throw invalidTarget('--base is not a worktree remove argument')
  const hasName = o.name !== undefined, hasTask = o.task !== undefined, allTasks = o['all-tasks'] === true
  if ([hasName, hasTask, allTasks].filter(Boolean).length !== 1) {
    throw invalidTarget('use exactly one of --name, --task <task-id>, --all-tasks')
  }
  if (hasName) {
    if (!safeSegment(o.name)) throw invalidTarget(`unsafe change name: ${o.name}`)
    const n = name(o), b = locateBrief(r, o).data
    const path = b.workflow?.worktree
    if (!path || !existsSync(path)) throw err('WORKTREE_NOT_FOUND', `WORKTREE_NOT_FOUND: ${n} has no recorded worktree${path ? ` (missing dir: ${path})` : ''}`, 1)
    // 脏判定排除 brief 本身：专属 workspace 里未提交的 brief 是 CLI 载体，不是用户改动。
    const dirty = dirtyBesidesBrief(path, n) === true
    return { mode: 'change', name: n, path, dirty, brief: b, repo: { root: layout(r).main } }
  }
  const { main, root } = layout(r)
  const all = registeredTasks(r, root)
  if (allTasks) return { mode: 'all-tasks', targets: all, repo: { root: main } }
  assertTaskId(r, o.task)
  return { mode: 'task', task: o.task, targets: all.filter(t => t.task === o.task), repo: { root: main } }
}

export function removePresent(x, meta = {}) {
  const { brief: _brief, ...v } = x
  v.nextStep = x.mode === 'change'
    ? `worktree remove execute --name ${x.name} --confirm`
    : x.mode === 'task'
      ? `worktree remove execute --task ${x.task} --plan-hash ${meta.planHash} --confirm`
      : `worktree remove execute --all-tasks --plan-hash ${meta.planHash} --confirm`
  return v
}

export function removeExecute(r, o, x, b) {
  if (x.mode !== 'change') {
    const removed = []
    for (const t of x.targets) {
      git(r, ['worktree', 'remove', '--force', t.path])
      if (git(r, ['branch', '--list', t.branch]) !== '') git(r, ['branch', '-D', t.branch])
      removed.push({ task: t.task, path: t.path, branch: t.branch })
    }
    return { mode: x.mode, ...(x.mode === 'task' ? { task: x.task } : {}), removed }
  }
  if (x.dirty) throw err('WORKTREE_DIRTY', `WORKTREE_DIRTY: ${x.path} has uncommitted changes; commit or clean it first`, 1)
  // 回收不得吞掉唯一真相：主树没有 brief 而工作树有（未提交的迁移态）时先搬回主树再删目录。
  const primary = layout(r).main
  const rel = briefRel(b.data.name)
  const relocatedBack = !existsSync(join(primary, rel)) && existsSync(join(x.path, rel))
  if (relocatedBack) relocate(x.path, primary, b.data.name)
  git(r, ['worktree', 'remove', x.path])
  const home = brief(primary, b.data.name)
  home.data.workflow.worktree = null
  write(home)
  return { mode: 'change', path: x.path, removed: true, relocatedBack }
}

import { err } from './errors.mjs'
import { cfg } from './config.mjs'

// 语言解析链：--lang > SHADOW_DEV_LANG > 项目/用户 .shadow-dev config > 系统 locale > 默认 zh。错误 code 永不本地化，只本地化提示文案。
const UI = {
  zh: {
    enter: '▶ [进场] {cmd}',
    done: '✅ [完成] {cmd} · {ms}ms',
    planHash: '   planHash: {hash}',
    next: '⤷ 下一步: {step}',
    error: '✗ {code}: {hint}',
    example: '  示例: {example}',
    version: 'ℹ shadow-dev-cli 版本 {v}',
    helpHead: 'shadow-dev 命令一览（单命令详情: shadow-dev help <命令>）',
    globals: '  全局参数: --lang zh|en（或 SHADOW_DEV_LANG）· SHADOW_DEV_QUIET=1 关闭本提示层 · 管道默认输出 JSON 契约，交互终端用 --json 显式开启',
  },
  en: {
    enter: '▶ [enter] {cmd}',
    done: '✅ [done] {cmd} · {ms}ms',
    planHash: '   planHash: {hash}',
    next: '⤷ next: {step}',
    error: '✗ {code}: {hint}',
    example: '  example: {example}',
    version: 'ℹ shadow-dev-cli version {v}',
    helpHead: 'shadow-dev commands (detail: shadow-dev help <command>)',
    globals: '  global: --lang zh|en (or SHADOW_DEV_LANG) · SHADOW_DEV_QUIET=1 silences this layer · stdout JSON is default in pipes, opt in with --json on a TTY',
  },
}

// 每个稳定 code 一句人话解释（zh/en），缺失时回退 code 本身
export const HINTS = {
  UNKNOWN_COMMAND: { zh: '未知命令；运行 shadow-dev help 查看命令目录', en: 'unknown command; run shadow-dev help for the command list' },
  INVALID_LANG: { zh: '--lang 只支持 zh 或 en', en: '--lang accepts zh or en only' },
  NOT_GIT_REPOSITORY: { zh: '当前目录不在 git 仓库内', en: 'not inside a git repository' },
  NAME_REQUIRED: { zh: '缺少必填参数（详见下列参数行与示例）', en: 'missing required argument (see flag lines below)' },
  CHANGE_EXISTS: { zh: '同名变更已存在（shadow-docs/changes/<name>）', en: 'a change with this name already exists under shadow-docs/changes' },
  AMEND_INPUT_REQUIRED: { zh: '--files 必填且不得为空（逗号分隔的文件全集，替换而非追加）', en: '--files is required and must not be empty (comma-separated full set, replacement rather than additive)' },
  BRIEF_NOT_FOUND: { zh: 'brief 不存在；先运行 shadow-dev change create --name <变更名>', en: 'brief not found; run shadow-dev change create --name <change> first' },
  BRIEF_FRONTMATTER_REQUIRED: { zh: 'brief 缺少 --- 包裹的 frontmatter', en: 'brief is missing its --- frontmatter block' },
  BODY_FILE_NOT_FOUND: { zh: '--body-file 指向的文件不存在', en: 'the --body-file path does not exist' },
  BODY_FILE_EMPTY: { zh: '--body-file 内容为空', en: 'the --body-file content is empty' },
  BODY_PARAM_CONFLICT: { zh: '--body 与 --body-file 只能二选一', en: 'pass either --body or --body-file, not both' },
  PR_PARAMS_REQUIRED: { zh: 'PR 标题与正文必须显式给出（--title 与 --body/--body-file）；CLI 不再代劳生成，也不回退变更名或一行 Closes', en: 'the PR title and body must be passed explicitly (--title plus --body/--body-file); the CLI no longer derives them from the change name or injects a one-line Closes' },
  CONFIRMATION_REQUIRED: { zh: '写操作必须显式携带 --confirm', en: 'mutating commands require --confirm' },
  PLAN_HASH_REQUIRED: { zh: '先运行同命令的 plan（planHash 会持久化进 brief），或显式传 --plan-hash', en: 'run the plan command first (its hash persists in the brief), or pass --plan-hash' },
  PLAN_HASH_INVALID: { zh: 'plan 与 execute 之间输入已变化；重新运行 plan（commit/publish/release 等参数须与 plan 完全一致）', en: 'inputs changed between plan and execute; run plan again (commit/publish/release args must match exactly)' },
  DIRTY_WORKTREE: { zh: '工作区存在业务改动；先 commit 或还原后重试', en: 'worktree has non-shadow-docs changes; commit or restore them first' },
  SYNC_NOT_FAST_FORWARD: { zh: '当前分支不是上游祖先，禁止自动合并分叉', en: 'HEAD is not an ancestor of upstream; diverged history needs manual handling' },
  GIT_FETCH_FAILED: { zh: 'git fetch 失败或超时（检查网络与凭据）', en: 'git fetch failed or timed out (check network and credentials)' },
  GIT_PUSH_FAILED: { zh: 'git push 失败或超时（检查网络与凭据）', en: 'git push failed or timed out (check network and credentials)' },
  COMMIT_INPUT_REQUIRED: { zh: '缺少 --files 或 --message（只按显式文件列表提交）', en: '--files and --message are required (explicit file lists only)' },
  UNSUPPORTED_OPERATION: { zh: '不支持 . / -A / 绝对路径等隐式或越界提交，逐个列出文件', en: 'implicit or out-of-tree paths (. , -A, absolute) are rejected; list files explicitly' },
  TASKS_NOT_COMPLETE: { zh: '任务清单未全部勾选；用 shadow-dev task set 完成后重试', en: 'task checklist incomplete; finish it with shadow-dev task set' },
  TASK_NOT_FOUND: { zh: '--task 序号超出任务清单范围', en: '--task index is beyond the task list' },
  INVALID_TASK: { zh: '参数应为 --task task-<N> 且 --state todo|done', en: 'expected --task task-<N> with --state todo|done' },
  INVALID_CONCLUSION: { zh: '--conclusion 只支持 passed 或 blocked', en: '--conclusion accepts passed or blocked' },
  INVALID_KNOWLEDGE: { zh: '--knowledge 只支持 新增|更新|废弃|无需变更', en: '--knowledge accepts 新增|更新|废弃|无需变更' },
  REVIEW_NOT_PASSED: { zh: 'review 未通过或 HEAD 已变化；重新运行 review', en: 'review not passed for this HEAD; run review again' },
  PR_NOT_MERGED: { zh: '关联 PR 尚未合并；先在 GitHub 合并再归档', en: 'the linked PR is not merged yet; merge it on GitHub first' },
  PULL_REQUEST_REQUIRED: { zh: 'brief 未关联 PR；先 publish', en: 'brief has no linked PR; run publish first' },
  ISSUE_TITLE_REQUIRED: { zh: '标题三源推导全空（--title / brief H1 / 变更名），属内部保护', en: 'title derivation exhausted (--title / brief H1 / change name); internal guard' },
  GITHUB_TOKEN_REQUIRED: { zh: '未设置 GITHUB_TOKEN/GH_TOKEN 环境变量', en: 'GITHUB_TOKEN or GH_TOKEN environment variable is required' },
  CONFIG_INVALID: { zh: '.shadow-dev/config.json 损坏或键类型不符（检查 JSON 语法与 lang/quiet/json/github.*/blog.*/worktree.setup 取值）', en: 'malformed .shadow-dev/config.json (check JSON syntax and lang/quiet/json/github.*/blog.*/worktree.setup value types)' },
  BLOG_FILE_REQUIRED: { zh: '缺少 --file（文章 markdown 路径）', en: '--file (article markdown path) is required' },
  BLOG_FILE_NOT_FOUND: { zh: '--file 指向的文章不存在', en: 'the --file article path does not exist' },
  BLOG_TITLE_REQUIRED: { zh: 'frontmatter 缺少 title，无法发布', en: 'frontmatter is missing title; cannot publish' },
  WORKTREE_TARGET_INVALID: { zh: 'worktree 目标无效：传 --name（change）或成对的 --task <task-id> --base <commit>；不接受 --path，task-id 必须是安全单段目录名', en: 'invalid worktree target: pass --name (change) or paired --task <task-id> --base <commit>; --path is not accepted, and task-id must be a safe single directory name' },
  WORKTREE_PATH_TAKEN: { zh: '目标 worktree 目录已存在且非空；先处理该目录后重试', en: 'the target worktree directory exists and is not empty; handle that directory first' },
  WORKTREE_SETUP_FAILED: { zh: '项目层 worktree.setup 执行失败（错误 message 含目标路径、命令与退出码）；工作树、分支与 brief 保留，不自动回滚', en: 'project-level worktree.setup failed (see the error message for target path, command and exit code); the worktree, branch and brief are kept, with no automatic rollback' },
  WORKTREE_EXISTS: { zh: '该变更已有记录的 worktree；先 remove 再重建', en: 'the change already has a recorded worktree; remove it first' },
  WORKTREE_NOT_FOUND: { zh: 'brief 未记录 worktree（或记录目录已丢失）', en: 'the brief records no worktree (or the recorded directory is gone)' },
  WORKTREE_DIRTY: { zh: 'worktree 有未提交改动；先在其中提交或清理，不做隐式删除', en: 'the worktree has uncommitted changes; commit or clean it inside first — nothing is deleted implicitly' },
  GITHUB_REPOSITORY_REQUIRED: { zh: '无法确定 GitHub 仓库；传 --repository 或设置 brief.github.repository', en: 'cannot resolve the GitHub repository; pass --repository or set brief.github.repository' },
  GITLAB_PROVIDER_NOT_IMPLEMENTED: { zh: 'origin 指向 GitLab 仓库；GitLab provider 尚未实现，当前仅支持 GitHub', en: 'the origin remote is a GitLab repository; the GitLab provider is not implemented yet, only GitHub is supported' },
  GITHUB_API_ERROR: { zh: 'GitHub API 返回错误', en: 'the GitHub API returned an error' },
  PR_CREATE_FAILED: { zh: '创建 PR 失败（多为分支未推送或凭据问题）', en: 'PR creation failed (branch not pushed or credential issue)' },
  API_TIMEOUT: { zh: 'GitHub API 超时（SHADOW_API_TIMEOUT_MS 可调）', en: 'GitHub API timed out (tune SHADOW_API_TIMEOUT_MS)' },
  WORKFLOW_NOT_INSTALLED: { zh: 'workflow 产物未安装；先运行 workflow plan + workflow execute', en: 'workflow artifact not installed; run workflow plan + workflow execute first' },
  ARTIFACT_INVALID: { zh: '产物缺少 marketplace.json/package.json/skills 契约文件', en: 'artifact is missing its marketplace.json/package.json/skills contract' },
  ARTIFACT_INCOMPATIBLE: { zh: '产物声明的 requiresCommands 在当前 CLI 里不存在；升级 shadow-dev 后重新 plan', en: 'the artifact declares requiresCommands this CLI does not provide; upgrade shadow-dev and plan again' },
  RELEASE_NOT_FOUND: { zh: '找不到 release 或其 tarball 资产（--release 可固定 tag）', en: 'release or its tarball asset not found (pin one with --release)' },
  DOWNLOAD_FAILED: { zh: 'release 资产下载失败（网络或 URL 形态异常）', en: 'release asset download failed (network or malformed url)' },
  NO_PREVIOUS: { zh: '没有可回滚的上一版本', en: 'no previous version available for rollback' },
  NOT_LINKED: { zh: '当前无 LINK 指针；先运行 workflow link --dir <path>', en: 'no LINK pointer; run workflow link --dir <path> first' },
  DIR_REQUIRED: { zh: '缺少 --dir（产物目录）', en: '--dir (artifact directory) is required' },
  HOST_NOT_FOUND: { zh: '没有匹配的宿主适配器，或其 skills 目录在本机不存在', en: 'no matching host adapter, or its skills dir is absent on this machine' },
  HOST_REQUIRED: { zh: '缺少 --host（unbind 需要显式宿主名）', en: '--host (explicit host name) is required for unbind' },
  UNMANAGED_TARGET: { zh: '同名目录非本工具托管，拒绝覆盖；手动移除后重试', en: 'target dirs are not managed by this tool; remove them manually first' },
  ADAPTERS_MISSING: { zh: '产物缺 adapters/（需要随产物分发描述符的 workflow 版本）', en: 'artifact lacks adapters/ (need a workflow release shipping descriptors)' },
  NOTHING_TO_UNBIND: { zh: '该宿主没有可解绑的托管 skills', en: 'no managed skills to unbind for this host' },
}

export function resolveLang(o) {
  if (o.lang !== undefined && o.lang !== 'zh' && o.lang !== 'en') throw err('INVALID_LANG', `INVALID_LANG: expected zh|en, got "${o.lang}"`, 2)
  if (o.lang) return o.lang
  const env = process.env.SHADOW_DEV_LANG
  if (env === 'zh' || env === 'en') return env
  const c = cfg('lang')
  if (c) return c
  const loc = String(process.env.LANG || process.env.LC_ALL || process.env.LC_MESSAGES || (globalThis.Intl?.DateTimeFormat?.().resolvedOptions?.().locale) || '').toLowerCase()
  if (loc.startsWith('en')) return 'en'
  return 'zh'
}

export function ui(L, key, p = {}) {
  let s = UI[L]?.[key] ?? UI.zh[key] ?? key
  for (const [k, v] of Object.entries(p)) s = s.replaceAll(`{${k}}`, String(v ?? ''))
  return s
}

export function hint(L, code) {
  const h = HINTS[code]
  return h ? h[L] : code
}

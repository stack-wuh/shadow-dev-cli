---
{
  "schema": "shadow-dev/v1",
  "name": "20261223-feature-provider-routing",
  "type": "feature",
  "scope": "cli-infrastructure",
  "status": "published",
  "baseBranch": "main",
  "branch": "feature/20261223-feature-provider-routing",
  "files": [
    "README.md",
    "lib/domains/archive.mjs",
    "lib/domains/inspect.mjs",
    "lib/domains/issue.mjs",
    "lib/domains/publish.mjs",
    "lib/domains/reconcile.mjs",
    "lib/domains/release.mjs",
    "lib/github.mjs",
    "lib/i18n.mjs",
    "lib/provider.mjs",
    "lib/providers/github.mjs",
    "lib/providers/gitlab.mjs",
    "lib/steps.mjs",
    "shadow-docs/domain.md",
    "shadow-docs/knowledge/cli-output-contract.md",
    "test/cli.test.mjs"
  ],
  "github": {
    "repository": "stack-wuh/shadow-dev-cli",
    "issue": 82,
    "issueUrl": "https://github.com/stack-wuh/shadow-dev-cli/issues/82",
    "pullRequest": 83,
    "pullRequestUrl": "https://github.com/stack-wuh/shadow-dev-cli/pull/83"
  },
  "review": {
    "conclusion": "passed",
    "verifiedCommit": "baf1a507e9117febb768091508efcabbee728d8d",
    "verifiedAt": "2026-12-23T02:55:37.803Z"
  },
  "workflow": {
    "operation": null,
    "checkpoint": "pr:83",
    "planHash": "ef7cd49db08a02b8f1017f13c26e34082b7060016f3f9502b0466c926e9e2699",
    "updatedAt": null,
    "lastError": null,
    "worktree": "D:\\works\\_worktrees\\shadow-dev-cli\\20261223-feature-provider-routing",
    "issuePlan": {
      "title": "[feature] 增加 provider 路由与 GitLab 占位响亮阻塞",
      "titleRaw": "增加 provider 路由与 GitLab 占位响亮阻塞",
      "supplement": "",
      "body": "## 动机\nshadow-dev CLI 把 GitHub 当作唯一远端：`lib/github.mjs` 的 `repository()` 只识别 `github.com[:/]` 形态的 origin remote，非 GitHub remote 直接抛 `GITHUB_REPOSITORY_REQUIRED`；`token()` 只认 `GITHUB_TOKEN/GH_TOKEN`；`api()` 只请求 `https://api.github.com`；issue / release / publish / archive / reconcile / inspect 六个域与 `lib/steps.mjs` 直接依赖该模块（`blog.mjs` 还导入其 `api`）。用户在 GitLab 仓库使用 shadow-dev 流程时，issue plan/execute、release/publish、archive 等操作全部卡死。经方案比较与用户确认采纳方案一：新增独立 provider 路由层——origin 为 GitHub 走现有 GitHub 实现（行为零变化）；origin 为 GitLab 时走独立 GitLab 占位链，响亮阻塞并返回统一错误码 `GITLAB_PROVIDER_NOT_IMPLEMENTED`，绝不回落到 GitHub API；GitLab 具体 API 实现留待后续设计。同时 workflow 仓兄弟 change `20261223-chore-harden-prompt-weight` 把提示词改为 provider 中立。本 change 只落 CLI provider 路由骨架与阻塞契约。\n\n## 引用规范\n- `shadow-docs/knowledge/cli-output-contract.md` — 当前结论：机器契约面是 stdout 单行 JSON（成功 `{ok, command, ...}`、失败 `{ok:false, error:{code,message}}`），非 TTY 恒输出、TTY 默认抑制仅 `--json`/`SHADOW_DEV_JSON=1` 开启；人读内容只走 stderr；错误 code 与 nextStep 永不本地化，语言只影响 stderr 文案；任何新增输出必须二选一（stdout JSON 视为公开 API 需测试钉住，或 stderr 人用层），禁止向 stdout 写非 JSON；测试对 stderr 文案断言必须显式钉 `--lang`。适用 scope：lib/output.mjs、lib/human.mjs、lib/i18n.mjs、lib/commands.mjs、lib/config.mjs 及新增 `GITLAB_PROVIDER_NOT_IMPLEMENTED` 错误码输出。\n- `shadow-docs/knowledge/plan-credential-chain.md` — 当前结论：`planHash = sha256(canon({command, data: norm(planData)}))`；`norm()` 剥离 plan 自身副作用（brief workflow 凭据字段与 repo 易变 worktree 快照）；带 `--name` 的域以 brief 持久化的 planHash 为准；plan 与 execute 都会重算 planData。适用 scope：各域 planData（本 change 不改变 planHash 输入边界；GitLab 占位在 planData 内抛错，不写任何持久化字段）。\n\n## 决策\n- **选型：** 方案一：新增独立 provider 目录 + 路由器——`lib/provider.mjs` 按 origin remote 风险隔离路由；`lib/providers/github.mjs` 承载现 `lib/github.mjs` 实现（原样迁入）；`lib/providers/gitlab.mjs` 为占位实现，所有方法抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`；六个 provider-aware 域与 `lib/steps.mjs` 经 `providerFor(b, r)` 取 provider 调用；`lib/github.mjs` 保留为薄再导出兼容 `blog.mjs` 等。`blog`、`workflow` 的 GitHub 专属能力不纳入路由。\n- **对比方案：**\n  - 方案二「provider 抽象 + 能力矩阵 + 命令层断言」（未选：GitLab 设计尚未展开，提前建能力矩阵过重）；\n  - 方案三「薄门面保留 github.mjs 不动」（未选：抽象薄，GitLab 落地时域代码大概率二次改造）。\n- **理由：** 用户确认方案一；目录与接口级隔离使两条链路互不影响，GitLab 未知设计锁在 `providers/gitlab.mjs` 内；GitHub 代码原样搬迁、行为零变化。\n- **provider 判定顺序（router）：** ① 读 origin remote 主机名：`github.com` → github；主机名含 `gitlab` → gitlab 占位（即使 brief.github.repository 有值也走 gitlab，避免 GitLab 仓被带入 GitHub API）；② origin 缺失或其他主机 → 若 brief.github.repository 显式有值则 github（保留既有 `--repository` 显式覆盖与既有测试夹具：本地 bare origin + brief.github.repository），否则保持既有 `GITHUB_REPOSITORY_REQUIRED` 响亮阻塞；③ 不新增 `--provider` 参数、不新增配置键。\n- **占位阻塞语义：** `err('GITLAB_PROVIDER_NOT_IMPLEMENTED', message, 1)`；message 含 origin 说明与「GitLab provider 尚未实现」中文/英文 i18n 文案；不触发 `git remote get-url` 失败重抛之外副作用；`gitlab.mjs` 内不得 import github 模块或访问网络。\n- **非目标：** 不实现任何 GitLab API 调用（issue/PR/archive/reconcile 均仅占位）；不改 `lib/domains/blog.mjs`、`lib/domains/workflow.mjs`；不改 `lib/domains/change.mjs`（`change create` 仍只把 `--repository` 写入 brief.github.repository，不调路由）；不改 `lib/commands.mjs` help 文案（避免破坏既有 help 断言）；不改版本号与 cliVersion；不修改任何业务仓库。\n\n## 任务\n### Phase 1 — provider 层骨架\n\n- [x] task-1 — `lib/providers/github.mjs` — 从 `lib/github.mjs` 原样迁入 GitHub 实现（token/api/repository/findPr/pr/ensurePr），`lib/github.mjs` 改为 `export * from './providers/github.mjs'` 薄兼容再导出\n- [x] task-2 — `lib/providers/gitlab.mjs` — 新建占位 provider：导出 token/api/repository/findPr/pr/ensurePr 同名签名，任一调用即抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`（不联网、不写盘、不引用 github 模块）\n- [x] task-3 — `lib/provider.mjs` — 新建路由：导出纯函数（如 `detectProvider(remoteUrl, briefRepo)`）与 `providerFor(b, r)`，按决策中的判定顺序返回 `lib/providers/github.mjs` 或 `lib/providers/gitlab.mjs`\n\n### Phase 2 — 域接入与文案\n\n- [x] task-4 — `lib/domains/issue.mjs`、`lib/domains/release.mjs`、`lib/domains/publish.mjs` — 经 `providerFor(b, r)` 取 repository/token/api 并调用，保持 GitHub 行为与 planHash 输入不变\n- [x] task-5 — `lib/domains/archive.mjs`、`lib/domains/reconcile.mjs`、`lib/domains/inspect.mjs`、`lib/steps.mjs` — 经 `providerFor(b, r)` 取 pr/api/ensurePr；`pushAndOpenPr` 与对应域使用同一 provider\n- [x] task-6 — `lib/i18n.mjs` — 新增 `GITLAB_PROVIDER_NOT_IMPLEMENTED` 中文/英文文案（错误 code 不本地化）\n\n### Phase 3 — 测试、文档与验证\n\n- [x] task-7 — `test/cli.test.mjs` — 追加 provider 路由断言：GitLab origin 下 issue/release/publish/archive/reconcile/inspect 任一 plan 返回 `GITLAB_PROVIDER_NOT_IMPLEMENTED`、apiStub 请求数 0、brief 未被改写；GitHub origin 与显式 brief.github.repository（本地 bare origin）仍走 GitHub 既有路径；无 remote 无 repository 仍 `GITHUB_REPOSITORY_REQUIRED`\n- [x] task-8 — `README.md`、`shadow-docs/domain.md`、`shadow-docs/knowledge/cli-output-contract.md` — 补/provider 路由与占位错误说明、登记新错误码契约\n- [x] task-9 — 验证与对账 — 运行 `npm test`（全绿）；对账 INV-1..INV-5 写入结果段\n\n完整 brief：shadow-docs/changes/20261223-feature-provider-routing/brief.md\n\n<!-- shadow-dev:issue-metadata {\"name\":\"20261223-feature-provider-routing\",\"type\":\"feature\",\"scope\":\"cli-infrastructure\",\"status\":\"branched\",\"branch\":\"feature/20261223-feature-provider-routing\",\"baseBranch\":\"main\",\"briefPath\":\"shadow-docs/changes/20261223-feature-provider-routing/brief.md\",\"cliVersion\":\"1.9.0\",\"prUrl\":null,\"issueNumber\":null} -->\n",
      "labels": []
    },
    "release": {
      "files": [
        "README.md",
        "lib/domains/archive.mjs",
        "lib/domains/inspect.mjs",
        "lib/domains/issue.mjs",
        "lib/domains/publish.mjs",
        "lib/domains/reconcile.mjs",
        "lib/domains/release.mjs",
        "lib/github.mjs",
        "lib/i18n.mjs",
        "lib/provider.mjs",
        "lib/providers/github.mjs",
        "lib/providers/gitlab.mjs",
        "lib/steps.mjs",
        "shadow-docs/changes/20261223-feature-provider-routing/brief.md",
        "shadow-docs/domain.md",
        "shadow-docs/knowledge/cli-output-contract.md",
        "test/cli.test.mjs"
      ],
      "message": "feat(provider): 增加 provider 路由与 GitLab 占位响亮阻塞",
      "title": "feat(provider): 增加 provider 路由与 GitLab 占位响亮阻塞",
      "body": "## 变更\n- 新增 `lib/provider.mjs`：`detectProvider`/`providerFor` 按 origin 与 brief 显式 repository 路由\n- GitHub 实现原样迁入 `lib/providers/github.mjs`，`lib/github.mjs` 保留薄再导出兼容 blog 等\n- 新增 `lib/providers/gitlab.mjs` 占位：任一方法抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`，不联网不写盘\n- issue/release/publish/archive/reconcile/inspect 六域与 `lib/steps.mjs` 推送建 PR 统一经 providerFor\n- `lib/i18n.mjs` 增错误码双语解释；README、domain、cli-output-contract 知识卡补契约\n\n## 影响\n- GitHub：origin 为 github.com 或显式 `brief.github.repository`（非 GitLab remote）行为不变\n- GitLab：origin 主机含 gitlab 时发请求前 exit 1，stdout 单行 JSON 报该错误码，不回落 GitHub\n- 无 remote 且无显式 repository 仍报 `GITHUB_REPOSITORY_REQUIRED`；不新增 `--provider` 或配置键\n- 明确不受影响：`lib/domains/blog.mjs`、`workflow.mjs`、`change.mjs`、`commands.mjs` help、版本号\n\n## 验证\n- Git Bash `npm test`：tests 139 / pass 139 / fail 0 / skipped 0（worktree commit baf1a50）\n- 新增 8 条用例：detectProvider 映射、GitLab origin 六域 24 组断言、零 API、brief 字节不变、回归\n- 未覆盖：GitLab 真实 API 链路未实现（仅占位）；PowerShell 默认 PATH 的既有 tar 用例受 WSL 环境影响\n\n## 关联\n- Closes #82\n- brief: shadow-docs/changes/20261223-feature-provider-routing/brief.md"
    }
  },
  "knowledge": {
    "action": "更新",
    "target": "shadow-docs/knowledge/cli-output-contract.md",
    "reason": "provider 路由契约与 GITLAB_PROVIDER_NOT_IMPLEMENTED 错误面已由 8 条新用例与 139/139 npm test 钉住，知识卡已同步更新"
  }
}
---

# 20261223-feature-provider-routing

## 动机

shadow-dev CLI 把 GitHub 当作唯一远端：`lib/github.mjs` 的 `repository()` 只识别 `github.com[:/]` 形态的 origin remote，非 GitHub remote 直接抛 `GITHUB_REPOSITORY_REQUIRED`；`token()` 只认 `GITHUB_TOKEN/GH_TOKEN`；`api()` 只请求 `https://api.github.com`；issue / release / publish / archive / reconcile / inspect 六个域与 `lib/steps.mjs` 直接依赖该模块（`blog.mjs` 还导入其 `api`）。用户在 GitLab 仓库使用 shadow-dev 流程时，issue plan/execute、release/publish、archive 等操作全部卡死。经方案比较与用户确认采纳方案一：新增独立 provider 路由层——origin 为 GitHub 走现有 GitHub 实现（行为零变化）；origin 为 GitLab 时走独立 GitLab 占位链，响亮阻塞并返回统一错误码 `GITLAB_PROVIDER_NOT_IMPLEMENTED`，绝不回落到 GitHub API；GitLab 具体 API 实现留待后续设计。同时 workflow 仓兄弟 change `20261223-chore-harden-prompt-weight` 把提示词改为 provider 中立。本 change 只落 CLI provider 路由骨架与阻塞契约。

## 复杂度评级

- **评级:** L
- **理由:** 契约变更：新增 provider 路由契约与错误码 `GITLAB_PROVIDER_NOT_IMPLEMENTED`，6 个域 + steps 的 provider 获取路径改变；触及面：核心模块迁移（lib/github.mjs → lib/providers/github.mjs）+ 新增路由与 GitLab 占位 + 域改造 + i18n + 测试 + 文档/知识卡；可发现性：GitLab 仓以前在所有操作即因 GITHUB_REPOSITORY_REQUIRED 失败，改造后错误路径分散在各域 plan 阶段，回归风险藏在非 GitHub remote 路径。
- **期望验证深度:** unit（既有 test/cli.test.mjs 全绿 + 新增 provider 路由断言）
- **取证策略:** assert-first（可构造 remote/brief 输入逐条断言 provider 选择与占位错误；断言追加进既有 `test/cli.test.mjs`，不新建第二文件）

## 领域模型

- **限界上下文:** `cli-infrastructure`（lib/、test/cli.test.mjs：命令注册、plan/execute 凭证链、输出面、git 步骤）与 `github-integration`（lib/github.mjs、lib/issue-render.mjs、issue/publish/archive 等 GitHub 域；本 change 将其远端访问收敛为 github provider 实现）。上游 `workflow-governance`（shadow-dev-workflow 技能经 `shadow-dev` 命令驱动流程）；外部系统 api.github.com 与未来 GitLab API。**反腐边界：** 本仓只定义 provider 路由与 GitLab 占位阻塞，不实现任何 GitLab API 细节、不新增 GitLab 配置键；`lib/domains/blog.mjs` 与 `lib/domains/workflow.mjs` 的真实 GitHub 专属能力（博客发布、自更新拉 GitHub Release）不纳入 provider 路由。

- **统一语言增量:**
  - **provider 路由（router）**：按仓库 origin remote 判定平台并把调用委派给对应 provider 模块的层（`lib/provider.mjs`）。
  - **provider 适配器**：实现 `token() / api() / repository() / findPr() / pr() / ensurePr()` 接口约定的模块（`lib/providers/github.mjs`、`lib/providers/gitlab.mjs`）。
  - **GitLab 占位阻塞**：`lib/providers/gitlab.mjs` 只实现接口签名，任一方法调用即抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`（响亮阻塞：非零退出、不发起网络请求、不写 brief）。

- **聚合与不变量:**
  - `INV-1 GitHub 链路零回归`：origin 为 github.com（含 `git@github.com:owner/repo.git`）或 brief.github.repository 显式指定且 origin 非 GitLab 时，provider 解析为 github；既有 `test/cli.test.mjs` 全部断言通过（`npm test` exit 0）；错误码、输出形状、brief.github.* 字段、环境变量（GITHUB_TOKEN/GH_TOKEN/SHADOW_GITHUB_API_URL/SHADOW_API_TIMEOUT_MS）与 config 键（github.apiBaseUrl/github.timeoutMs）语义不变。
  - `INV-2 GitLab 独立占位阻塞`：origin 主机名含 gitlab（如 gitlab.com 或自建 GitLab 主机）时，provider 路由解析为 gitlab 占位实现；issue/release/publish/archive/reconcile/inspect 的 plan 阶段即抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`，stdout JSON `{ok:false,error:{code:"GITLAB_PROVIDER_NOT_IMPLEMENTED",message}}` 且退出码非 0（err 默认 status 1）；不发出任何 HTTP 请求（apiStub 请求数 0）；不修改 brief 文件（内容与 planHash 不变）；即便 brief.github.repository 有值也不回退 GitHub API。
  - `INV-3 不可判定远端响亮阻塞`：origin 既非 github/gitlab 主机（含本地 bare 路径）且 brief.github.repository 为空时，保持既有 `GITHUB_REPOSITORY_REQUIRED` 非零阻塞，不回落 GitHub API；provider 判定只依赖 origin remote 与 brief，不依赖当前目录偶然状态。
  - `INV-4 provider 路由隔离`：github 与 gitlab provider 互不引用；`lib/provider.mjs` 的判定逻辑导出为可单测纯函数；github 实现只由 `lib/providers/github.mjs` 承载（`lib/github.mjs` 保留为 `export * from './providers/github.mjs'` 薄兼容再导出，供 `lib/domains/blog.mjs` 等既有导入继续工作）；`lib/steps.mjs` 的 `ensurePr` 与六个域使用同一路由结果，不得出现某域绕过路由直连 GitHub API。
  - `INV-5 输出契约与配置不变`：stdout 单行 JSON、stderr 人用层、i18n 双语（新增错误码中文/英文文案）；错误 code 永不本地化；既有 config 键、命令注册表与 `shadow-dev --help` 不破坏；其余套件（blog-publish/blog-unpublish/install）全绿。
- **领域事件:** provider 路由解析（github / gitlab）→ 决定本次 plan/execute 进入现有 GitHub 链路还是 GitLab 占位阻塞；命中 GitLab 占位 → 响亮阻塞退出（不进入任何网络写操作、不写 brief），workflow 技能据此告知用户原样报告阻塞。

## 引用规范

- `shadow-docs/knowledge/cli-output-contract.md` — 当前结论：机器契约面是 stdout 单行 JSON（成功 `{ok, command, ...}`、失败 `{ok:false, error:{code,message}}`），非 TTY 恒输出、TTY 默认抑制仅 `--json`/`SHADOW_DEV_JSON=1` 开启；人读内容只走 stderr；错误 code 与 nextStep 永不本地化，语言只影响 stderr 文案；任何新增输出必须二选一（stdout JSON 视为公开 API 需测试钉住，或 stderr 人用层），禁止向 stdout 写非 JSON；测试对 stderr 文案断言必须显式钉 `--lang`。适用 scope：lib/output.mjs、lib/human.mjs、lib/i18n.mjs、lib/commands.mjs、lib/config.mjs 及新增 `GITLAB_PROVIDER_NOT_IMPLEMENTED` 错误码输出。
- `shadow-docs/knowledge/plan-credential-chain.md` — 当前结论：`planHash = sha256(canon({command, data: norm(planData)}))`；`norm()` 剥离 plan 自身副作用（brief workflow 凭据字段与 repo 易变 worktree 快照）；带 `--name` 的域以 brief 持久化的 planHash 为准；plan 与 execute 都会重算 planData。适用 scope：各域 planData（本 change 不改变 planHash 输入边界；GitLab 占位在 planData 内抛错，不写任何持久化字段）。

## 决策

- **选型：** 方案一：新增独立 provider 目录 + 路由器——`lib/provider.mjs` 按 origin remote 风险隔离路由；`lib/providers/github.mjs` 承载现 `lib/github.mjs` 实现（原样迁入）；`lib/providers/gitlab.mjs` 为占位实现，所有方法抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`；六个 provider-aware 域与 `lib/steps.mjs` 经 `providerFor(b, r)` 取 provider 调用；`lib/github.mjs` 保留为薄再导出兼容 `blog.mjs` 等。`blog`、`workflow` 的 GitHub 专属能力不纳入路由。
- **对比方案：**
  - 方案二「provider 抽象 + 能力矩阵 + 命令层断言」（未选：GitLab 设计尚未展开，提前建能力矩阵过重）；
  - 方案三「薄门面保留 github.mjs 不动」（未选：抽象薄，GitLab 落地时域代码大概率二次改造）。
- **理由：** 用户确认方案一；目录与接口级隔离使两条链路互不影响，GitLab 未知设计锁在 `providers/gitlab.mjs` 内；GitHub 代码原样搬迁、行为零变化。
- **provider 判定顺序（router）：** ① 读 origin remote 主机名：`github.com` → github；主机名含 `gitlab` → gitlab 占位（即使 brief.github.repository 有值也走 gitlab，避免 GitLab 仓被带入 GitHub API）；② origin 缺失或其他主机 → 若 brief.github.repository 显式有值则 github（保留既有 `--repository` 显式覆盖与既有测试夹具：本地 bare origin + brief.github.repository），否则保持既有 `GITHUB_REPOSITORY_REQUIRED` 响亮阻塞；③ 不新增 `--provider` 参数、不新增配置键。
- **占位阻塞语义：** `err('GITLAB_PROVIDER_NOT_IMPLEMENTED', message, 1)`；message 含 origin 说明与「GitLab provider 尚未实现」中文/英文 i18n 文案；不触发 `git remote get-url` 失败重抛之外副作用；`gitlab.mjs` 内不得 import github 模块或访问网络。
- **非目标：** 不实现任何 GitLab API 调用（issue/PR/archive/reconcile 均仅占位）；不改 `lib/domains/blog.mjs`、`lib/domains/workflow.mjs`；不改 `lib/domains/change.mjs`（`change create` 仍只把 `--repository` 写入 brief.github.repository，不调路由）；不改 `lib/commands.mjs` help 文案（避免破坏既有 help 断言）；不改版本号与 cliVersion；不修改任何业务仓库。

## 任务

### Phase 1 — provider 层骨架

- [x] task-1 — `lib/providers/github.mjs` — 从 `lib/github.mjs` 原样迁入 GitHub 实现（token/api/repository/findPr/pr/ensurePr），`lib/github.mjs` 改为 `export * from './providers/github.mjs'` 薄兼容再导出
- [x] task-2 — `lib/providers/gitlab.mjs` — 新建占位 provider：导出 token/api/repository/findPr/pr/ensurePr 同名签名，任一调用即抛 `GITLAB_PROVIDER_NOT_IMPLEMENTED`（不联网、不写盘、不引用 github 模块）
- [x] task-3 — `lib/provider.mjs` — 新建路由：导出纯函数（如 `detectProvider(remoteUrl, briefRepo)`）与 `providerFor(b, r)`，按决策中的判定顺序返回 `lib/providers/github.mjs` 或 `lib/providers/gitlab.mjs`

### Phase 2 — 域接入与文案

- [x] task-4 — `lib/domains/issue.mjs`、`lib/domains/release.mjs`、`lib/domains/publish.mjs` — 经 `providerFor(b, r)` 取 repository/token/api 并调用，保持 GitHub 行为与 planHash 输入不变
- [x] task-5 — `lib/domains/archive.mjs`、`lib/domains/reconcile.mjs`、`lib/domains/inspect.mjs`、`lib/steps.mjs` — 经 `providerFor(b, r)` 取 pr/api/ensurePr；`pushAndOpenPr` 与对应域使用同一 provider
- [x] task-6 — `lib/i18n.mjs` — 新增 `GITLAB_PROVIDER_NOT_IMPLEMENTED` 中文/英文文案（错误 code 不本地化）

### Phase 3 — 测试、文档与验证

- [x] task-7 — `test/cli.test.mjs` — 追加 provider 路由断言：GitLab origin 下 issue/release/publish/archive/reconcile/inspect 任一 plan 返回 `GITLAB_PROVIDER_NOT_IMPLEMENTED`、apiStub 请求数 0、brief 未被改写；GitHub origin 与显式 brief.github.repository（本地 bare origin）仍走 GitHub 既有路径；无 remote 无 repository 仍 `GITHUB_REPOSITORY_REQUIRED`
- [x] task-8 — `README.md`、`shadow-docs/domain.md`、`shadow-docs/knowledge/cli-output-contract.md` — 补/provider 路由与占位错误说明、登记新错误码契约
- [x] task-9 — 验证与对账 — 运行 `npm test`（全绿）；对账 INV-1..INV-5 写入结果段

## 结果

- 实际耗时: ≈20 分钟（10:22–10:42；含 assert-first 红跑、首轮绿跑 2 处修复、Git Bash 全量复跑）
- 验证: **L 级 · assert-first · INV-1..INV-5 逐条观察点**（取证 commit `baf1a50`，2026-12-23；本仓无 `check:brief` 脚本，按下述真实命令输出人工对账）

- `INV-1 GitHub 链路零回归`：观察点：`npm test`（Git Bash：`"C:\Program Files\Git\bin\bash.exe" -lc 'npm test'`）→ `ℹ tests 139 / ℹ pass 139 / ℹ fail 0 / ℹ skipped 0`，`EXIT=0`；既有 GitHub origin（`git@github.com:...` / `https://github.com/...`）、`--repository` 覆盖、本地 bare origin + `brief.github.repository`、blog/workflow/install、config 与 `--help` 断言全部通过；`git rev-parse --short HEAD` → `baf1a50`
- `INV-2 GitLab 独立占位阻塞`：观察点：`node --test test/cli.test.mjs` 中 `GitLab origin: every routed plan command returns GITLAB_PROVIDER_NOT_IMPLEMENTED with zero API requests and untouched brief` → `✔`（22.7s）；覆盖 `git@gitlab.com:group/proj.git` 与 `https://gitlab.example.com/group/proj.git` × `brief.github.repository` 有值/为空 × issue/release/publish/reconcile/archive/pr inspect 共 24 组，每组断言退出码 1、stdout 单行 JSON `{ok:false,error:{code:"GITLAB_PROVIDER_NOT_IMPLEMENTED",message:/GitLab/i}}`、apiStub 请求数 0、brief 字节不变；`steps.pushAndOpenPr routes through providerFor and blocks GitLab before any push or PR request` → `✔`（0.57s，push 前即阻塞，分支未离开 main）；`GITLAB_PROVIDER_NOT_IMPLEMENTED keeps its machine code and has zh/en human hints` → `✔`；`git rev-parse --short HEAD` → `baf1a50`
- `INV-3 不可判定远端响亮阻塞`：观察点：`undecidable remote: no origin or a non-GitHub host without brief repository still fails GITHUB_REPOSITORY_REQUIRED` → `✔`（1.57s；origin 缺失与 `https://example.com/owner/repo.git` 两种输入均退出码 1、单行 JSON、code `GITHUB_REPOSITORY_REQUIRED`、brief 不变）；`explicit brief.github.repository keeps GitHub routing on non-GitHub remotes and without origin` → `✔`（1.57s）；`GitHub origin without brief repository resolves owner/repo from the remote` → `✔`（0.93s）；`git rev-parse --short HEAD` → `baf1a50`
- `INV-4 provider 路由隔离`：观察点：`provider isolation: GitLab placeholder does not import GitHub, GitHub provider does not reference GitLab` → `✔`；`provider routing: detectProvider maps remote host and brief repository fallback` → `✔`；`lib/providers/gitlab.mjs` 唯一 import 为 `../errors.mjs`，`Select-String` 扫 `github\.mjs|api\.github\.com|node:https|https?://` 命中 0（仅中文注释出现“GitHub”字样）；`lib/providers/github.mjs` 扫 `gitlab` 命中 0；`lib/github.mjs` 仅剩 `export * from './providers/github.mjs'`；issue/release/publish/archive/reconcile/inspect 六域与 `lib/steps.mjs` 均 `import { providerFor }`，`blog.mjs` 仍经薄再导出（非目标，未改）；`git rev-parse --short HEAD` → `baf1a50`
- `INV-5 输出契约与配置不变`：观察点：同一次 `npm test` → 含 `test/cli.test.mjs test/blog-publish.test.mjs test/blog-unpublish.test.mjs test/install.test.mjs` 四套件 `pass 139 / fail 0 / skipped 0`；新增 i18n 用例断言 stdout `error.code === "GITLAB_PROVIDER_NOT_IMPLEMENTED"` 未本地化且 zh/en 人用文案各自生效；`git diff --name-only` 未含 `lib/domains/blog.mjs`、`lib/domains/workflow.mjs`、`lib/domains/change.mjs`、`lib/commands.mjs`、`package.json`；`git rev-parse --short HEAD` → `baf1a50`

- 偏差（已修，留痕）：① `reconcile` 无 GitHub 字段可回填时不会调用任何 provider 方法，`optional=true` 路由原先直接返回 gitlab 模块会导致 repo=null 的 GitLab 用例误返 0——现 `providerFor` 在 optional 命中 gitlab 时探测 `gitlab.repository()` 响亮失败（optional 只豁免“无法判定”，不豁免“已判定但未实现”）；② `pushAndOpenPr` 在 `git push` 前先调用 `p.repository(b, r)` 确认 provider 可用，确保 GitLab 占位在任何 push/PR 写操作之前阻塞。
- 风险/未覆盖：① GitLab 真实 API 未实现（非目标，按设计仅占位）；② 环境注意：PowerShell 默认 PATH 先命中 `C:\Windows\system32\bash.exe`（WSL 无发行版），既有 `workflow release track` 用例的 `bash -c tar` 会因此报 WSL 未安装——切 Git Bash（PATH 先 `/usr/bin`）后 139/139 全绿、8 条 install 用例不再 skip，本次未改任何环境或该用例。

## 知识评估

- 预期影响: 更新 — `shadow-docs/knowledge/cli-output-contract.md` 登记 `GITLAB_PROVIDER_NOT_IMPLEMENTED` 错误码与 provider 路由（stdout 错误 JSON 契约）；`shadow-docs/domain.md` 统一语言补 provider 路由。不新增知识卡。

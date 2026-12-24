---
{
  "schema": "shadow-dev/v1",
  "name": "20261223-feature-worktree-setup-hook",
  "type": "feature",
  "scope": "cli-infrastructure",
  "status": "published",
  "baseBranch": "main",
  "branch": "feature/20261223-feature-worktree-setup-hook",
  "files": [
    "README.md",
    "cli.mjs",
    "lib/args.mjs",
    "lib/commands.mjs",
    "lib/config.mjs",
    "lib/domains/worktree.mjs",
    "lib/human.mjs",
    "lib/i18n.mjs",
    "test/cli.test.mjs"
  ],
  "github": {
    "repository": "stack-wuh/shadow-dev-cli",
    "issue": 84,
    "issueUrl": "https://github.com/stack-wuh/shadow-dev-cli/issues/84",
    "pullRequest": 85,
    "pullRequestUrl": "https://github.com/stack-wuh/shadow-dev-cli/pull/85"
  },
  "review": {
    "conclusion": "passed",
    "verifiedCommit": "bcf75142d05b4dd1633f967d655c6b6612f8fc63",
    "verifiedAt": "2026-12-24T03:30:09.801Z"
  },
  "workflow": {
    "operation": null,
    "checkpoint": "pr:85",
    "planHash": "0fbdc06c6e3a0b7d5cff0c7d1b776c3d1595e99f9a282bd7b96f9edbf9041e96",
    "updatedAt": null,
    "lastError": null,
    "worktree": "D:\\works\\shadow-dev-cli\\.worktree\\20261223-feature-worktree-setup-hook",
    "issuePlan": {
      "title": "[feature] worktree 统一收口到 CLI：固定 .worktree 根，并统一准备与清理",
      "titleRaw": null,
      "supplement": "",
      "body": "## 动机\n当前 worktree 生命周期存在两个创建入口：\n\n- CLI 的 `worktree plan/execute` 要求调用方传入 `--path`，工作树可以被创建到仓库外或任意临时目录；\n- workflow 的 `skills/shadow-dev-tdd/scripts/task-worktree` 仍直接执行 `git worktree add`，把任务工作树建在 `.tdd/wt-*`，并绕过 CLI 的路径、依赖准备与清理语义。\n\n新边界是：**工作树的创建、清理与依赖准备全部由 `shadow-dev-cli` 实现**。change 工作树统一位于 `<主仓库根>/.worktree/<change-name>`，TDD task 工作树统一位于 `<主仓库根>/.worktree/wt-<task-id>`。目录由 CLI 生成，调用方不再通过 `--path` 选位置。依赖准备仍保持通用：由项目在 `.shadow-dev/config.json` 的项目层声明 `worktree.setup` 命令，CLI 不识别具体包管理器。\n\nCLI 发布后，workflow 侧只做旧 `task-worktree` 脚本移除及技能/文档引用更新，不再保留任何创建实现。\n\n## 引用规范\n- `shadow-docs/domain.md`\n  - 当前结论: `cli-infrastructure` 负责执行层 worktree 与命令面；它是 `workflow-governance` 的上游，能力先在本仓发布再由内容包声明。\n  - 适用 scope: `lib/domains/worktree.mjs`, `lib/commands.mjs`, `cli.mjs`\n- `shadow-docs/knowledge/worktree-brief-relocation.md`\n  - 当前结论: change 模式必须在回写登记之后迁移未跟踪 brief；既有 inspect/remove 与稳态行为保持。\n  - 适用 scope: `lib/domains/worktree.mjs`, `test/cli.test.mjs`\n- `shadow-docs/knowledge/cli-output-contract.md`\n  - 当前结论: 非 TTY 单行 JSON 与错误信封可机器解析，人类日志和子进程输出不得污染 stdout；命令目录是唯一事实源。\n  - 适用 scope: `cli.mjs`, `lib/output.mjs`, `lib/human.mjs`, `lib/i18n.mjs`, `lib/commands.mjs`\n- `shadow-docs/knowledge/plan-credential-chain.md`\n  - 当前结论: 写操作必须经过 plan 并以 planHash 证明输入未变化；没有有效凭证或输入漂移的 execute 必须拒绝。\n  - 适用 scope: `lib/plan.mjs`, `cli.mjs`, `lib/domains/worktree.mjs`\n\n## 决策\n- **选型:** 在现有 `shadow-dev-cli` worktree 域内统一实现两种工作树生命周期，不新增旁路脚本。\n  1. **固定根与路径生成。** 以主工作树根为基准定位 `.worktree`。`worktree plan|execute` 移除 `--path`：change 模式用 `--name <change-name>` 生成 `.worktree/<change-name>`；task 模式用 `--task <task-id> --base <sha>` 生成 `.worktree/wt-<task-id>` 与分支 `tdd/<task-id>`。首次创建时确保 `.worktree/.gitignore` 自忽略，plan 阶段不做目录写操作。\n  2. **复用现有命令键。** `worktree plan/execute` 与 `worktree remove plan/execute` 通过目标参数区分 change 与 task，不新增 `worktree task ...` 这类命令键。change 清理参数保持 `--name`；task 清理新增 `--task <task-id>` 与 `--all-tasks`，沿用强制移除和删除 `tdd/<task-id>` 分支的语义。task 模式是 briefless 的，不写 brief；planHash 由调用方显式传入。这样下游 workflow 继续声明现有 `worktree.*` 能力键即可，不会因为新命令键造成能力声明扩散。\n  3. **依赖准备内置在创建执行中。** 两种创建模式在各自应执行的时点自动运行项目层 `worktree.setup`；未声明就跳过，不新增显式 setup 命令。setup 输出进 stderr，失败保留现场并报 `WORKTREE_SETUP_FAILED`。\n  4. **输出与错误。** plan 回显完整路径与 setup 声明；execute 成功返回路径等结果并注明 setup 是否执行；任务清理计划列出将移除的工作树与分支。所有写操作保持确认与 planHash 校验。\n- **对比方案:**\n  - **继续由调用方传 `--path`，只提示 `.worktree` 位置**：未选。不能保证所有工作树都在根下，调用方仍可分散位置。\n  - **新增一套 `worktree task` 命令实现 TDD 生命周期**：未选。命令键增多且容易再次形成两套路径与校验逻辑；在现有 worktree 域内按目标模式扩展更收敛。\n  - **继续让 workflow 的 `task-worktree` 脚本调用 git，CLI 只做提示**：未选。违反「创建实现全部归 CLI」，且依赖准备与输出契约仍会有两套。\n  - **CLI 识别包管理器，或复制/链接 `node_modules` 共享依赖**：未选。既绑定生态又引入跨 worktree 共享可变状态；由项目声明命令并由各自的包管理器利用缓存。\n- **下游 workflow 配套（发布后执行，不属于本仓实现）:** 本 CLI 变更融合并发布实际 release tag 后，`shadow-dev-workflow` 单独做引用清理：删除 `skills/shadow-dev-tdd/scripts/task-worktree`，把 `skills/shadow-dev-tdd/SKILL.md` 中的 task 工作树入口改为 CLI 的 `worktree plan|execute|remove --task` 调用，更新 `shadow-dev-apply/SKILL.md` 与 `docs/cli-guide.md` 中 `worktree plan/execute` 的签名，去掉 `--path` 并说明 `.worktree` 路径与自动 setup；`.tdd` 只保留台账职责。workflow 在此之前不得修改创建实现，也不得提前写入新参数引用。该配套不构成本 brief 的实现任务。\n- **理由:** 把创建、准备、清理收进同一个域和同一组命令，路径只有一种解析、planHash 只有一种校验、输出只有一种契约；workflow 不再拥有执行层逻辑。固定根让计划与回显中的路径确定可预测，也消除了跨入口漂移。\n\n## 任务\n### Phase 1 — 配置、路径与 worktree 域\n\n- [x] task-1 — `lib/config.mjs` — 增加项目层 `worktree.setup` 的只读访问与校验：存在时必须为非空字符串；用户层不读取；不改变既有 `cfg()` 优先级。\n- [x] task-2 — `lib/domains/worktree.mjs` — 解析主工作树根并作为 `.worktree` 基准；实现 change 与 task 两类路径、分支生成和安全校验；移除 plan/execute 的调用方路径；首次创建时确保根目录与自忽略 `.gitignore`；在 change 模式的既有回写与迁移之后、task 模式的建树之后自动执行 setup；task 清理按 `.worktree/wt-*` 范围及强制移除语义实现，保留 change remove 既有语义；更新 `inspect` 的 `nextStep`；纳入 setup 声明与任务目标关联的 planHash 校验。\n- [x] task-3 — `cli.mjs`, `lib/commands.mjs` — 调整 `worktree plan/execute` 参数定义：移除 `--path`，`--name` 与 `--task`/`--base` 互斥且必居其一；task 模式 `--base` 必填且校验提交存在；`worktree remove plan/execute` 增加 `--task` 与 `--all-tasks` 模式；沿用现有命令键，同步 help、示例与错误分流，保证旧 `--path` 调用被明确拒绝。\n- [x] task-4 — `lib/i18n.mjs` — 新增 `WORKTREE_SETUP_FAILED`、`WORKTREE_TARGET_INVALID` 的中英文提示与必要的参数模式提示；失败信息可定位路径、命令与退出码。\n\n### Phase 2 — 验证与文档\n\n- [x] task-5 — `test/cli.test.mjs` — assert-first 先写失败断言，再更新既有 worktree 测试的 `--path` 用法、`nextStep` 期望与临时路径；新增覆盖：change 与 task 路径都生成在主仓库根 `.worktree` 下且从 linked worktree 调用结果一致；`.worktree/.gitignore` 自忽略、主工作树 `git status` 无 `.worktree` 噪声且未改受控 `.gitignore`；plan 不建树不跑 setup、配置/目标改变后 execute 报 `PLAN_HASH_INVALID` 且不产生工作树；change 模式 setup 在回写迁移后于目标根执行；task 模式生成 `wt-<task>` 与 `tdd/<task>`、无 brief、显式 planHash、参数互斥与非法 task-id 被拒；两类模式无声明 no-op、setup 输出只进 stderr、stdout 保持可解析 JSON、setup 失败保留工作树与分支且报 `WORKTREE_SETUP_FAILED`；旧 `--path` 调用被拒且无副作用；task 清理按任务/全部列出并强制移除，保留 `.worktree/.gitignore`、change 工作树与 `.tdd`，不匹配历史 `.tdd/wt-*`，过期 planHash 拒绝，change remove 的脏工作树拒绝语义不回归。\n- [x] task-6 — `README.md` — 更新 `worktree plan/execute/remove` 命令表与示例：展示 change 的 `.worktree/<change-name>` 与 task 的 `.worktree/wt-<task-id>`，列出 `--task`/`--base`/`--all-tasks` 及互斥规则，说明自动 setup、自忽略目录、失败保留现场、任务清理的强制语义与旧工作树不自动迁移；移除所有 `--path` worktree 示例。\n\n### Phase 3 — 收口\n\n- [x] task-7 — `shadow-docs/changes/20261223-feature-worktree-setup-hook/brief.md` — 运行相关 CLI 探针，把真实命令、输出摘要与取证 commit 写入「结果」；按 `INV-1` 至 `INV-6` 逐条对账并记录缺口。\n\n完整 brief：shadow-docs/changes/20261223-feature-worktree-setup-hook/brief.md\n\n<!-- shadow-dev:issue-metadata {\"name\":\"20261223-feature-worktree-setup-hook\",\"type\":\"feature\",\"scope\":\"cli-infrastructure\",\"status\":\"reviewed\",\"branch\":\"feature/20261223-feature-worktree-setup-hook\",\"baseBranch\":\"main\",\"briefPath\":\"shadow-docs/changes/20261223-feature-worktree-setup-hook/brief.md\",\"cliVersion\":\"1.10.0\",\"prUrl\":null,\"issueNumber\":null} -->\n",
      "labels": [
        "feature"
      ]
    },
    "release": {
      "files": [
        "README.md",
        "cli.mjs",
        "lib/args.mjs",
        "lib/commands.mjs",
        "lib/config.mjs",
        "lib/domains/worktree.mjs",
        "lib/human.mjs",
        "lib/i18n.mjs",
        "shadow-docs/changes/20261223-feature-worktree-setup-hook/brief.md",
        "shadow-docs/knowledge/worktree-root-and-setup.md",
        "shadow-docs/menu.md",
        "test/cli.test.mjs"
      ],
      "message": "feat(worktree): 收口 worktree 生命周期并支持自动 setup",
      "title": "feat(worktree): 收口 worktree 生命周期并支持自动 setup",
      "body": "## 变更\n- 将 worktree 生命周期统一收口到 `shadow-dev-cli`：`worktree plan|execute` 移除 `--path`，所有新建工作树固定在主工作树根 `.worktree/` 下。\n- change 模式生成 `.worktree/<change-name>`；task 模式用 `--task <task-id> --base <sha>` 生成 `.worktree/wt-<task-id>` 与 `tdd/<task-id>` 分支，并显式校验 `--plan-hash`。\n- 新增项目层可选 `worktree.setup`：未声明时跳过；声明时在 change 的 brief 回写与迁移完成后、或 task 建树完成后，在目标工作树根自动执行。\n- 新增 `worktree remove plan|execute --task <task-id>` / `--all-tasks` 任务清理，只回收 `.worktree/wt-*` 任务树与对应分支。\n- 首次创建生成自忽略的 `.worktree/.gitignore`，不修改受控 `.gitignore`；同步更新命令目录、i18n、README 与测试，并新增 worktree 知识卡与 menu 路由。\n\n## 影响\n- 行为/触发面变化：旧 `worktree plan|execute --path` 调用报 `WORKTREE_TARGET_INVALID` 且无副作用；task 模式的 `worktree remove` 新增目标参数；setup 输出只进 stderr，失败报 `WORKTREE_SETUP_FAILED` 并保留现场。\n- 明确不受影响的范围：既有 `worktree.*` 命令键与 change 模式的 brief 迁移、载体豁免、`WORKTREE_DIRTY` 拒绝语义保持；历史 `.tdd/wt-*` 工作树不自动迁移；不识别包管理器，不复制或链接 `node_modules`。\n\n## 验证\n- 命令与结果：`node --test --test-name-pattern \"worktree\" --test-reporter=spec test/cli.test.mjs` 18/18 通过；Git Bash 登录 shell 中 `npm test` 147/147 通过（0 失败、0 跳过）；两处 brief 契约门 `node scripts/check-brief.mjs` 均 exit 0。\n- 未覆盖项（明说，不留空白）：未运行远端 CI 与其他 OS 矩阵；本轮完成本地验证与知识落盘。\n\n## 关联\n- Closes #84\n- brief: shadow-docs/changes/20261223-feature-worktree-setup-hook/brief.md"
    }
  },
  "knowledge": {
    "action": "新增",
    "target": "shadow-docs/knowledge/worktree-root-and-setup.md",
    "reason": "合并后重审通过：worktree 固定 .worktree 根、change/task 两种模式、项目层 setup 自动执行与任务清理范围已由 18 项 worktree 定向测试、147 项全量测试与两项 brief 契约门验证，成为 worktree 域长期契约，release 阶段按此候选路径新建卡片并加入 menu 路由。"
  }
}
---

# worktree 统一收口到 CLI：固定 .worktree 根，并统一准备与清理

## 动机

当前 worktree 生命周期存在两个创建入口：

- CLI 的 `worktree plan/execute` 要求调用方传入 `--path`，工作树可以被创建到仓库外或任意临时目录；
- workflow 的 `skills/shadow-dev-tdd/scripts/task-worktree` 仍直接执行 `git worktree add`，把任务工作树建在 `.tdd/wt-*`，并绕过 CLI 的路径、依赖准备与清理语义。

新边界是：**工作树的创建、清理与依赖准备全部由 `shadow-dev-cli` 实现**。change 工作树统一位于 `<主仓库根>/.worktree/<change-name>`，TDD task 工作树统一位于 `<主仓库根>/.worktree/wt-<task-id>`。目录由 CLI 生成，调用方不再通过 `--path` 选位置。依赖准备仍保持通用：由项目在 `.shadow-dev/config.json` 的项目层声明 `worktree.setup` 命令，CLI 不识别具体包管理器。

CLI 发布后，workflow 侧只做旧 `task-worktree` 脚本移除及技能/文档引用更新，不再保留任何创建实现。

## 复杂度评级

- **评级:** L
- **理由:** 改变既有 `worktree plan/execute` 的公开参数与路径语义，新增 task 目标的创建与清理模式，改变创建后的执行顺序与失败语义，并触及配置、worktree 域、命令目录、i18n、测试与 README。
- **期望验证深度:** unit
- **取证策略:** assert-first

## 领域模型

- **限界上下文:** `cli-infrastructure` — CLI 负责 brief 生命周期、工作树生命周期与执行边界。**反腐边界:** worktree 域决定目录、校验目标并执行项目声明的 setup 命令；不感知包管理器，不复制、链接依赖目录，不解析 TDD 台账。workflow 只是上游能力的消费方。
- **统一语言增量:** **worktree 根**——主仓库主工作树根下的 `.worktree` 目录；**change 工作树**——`<主仓库根>/.worktree/<change-name>`；**task 工作树**——`<主仓库根>/.worktree/wt-<task-id>`，对应本地分支 `tdd/<task-id>`；**依赖准备（setup）**——项目层 `worktree.setup` 声明的命令，由 CLI 在目标工作树根目录执行。
- **聚合与不变量:**
  - `INV-1 WorktreeRootLayout`：所有新建工作树固定在主工作树根 `.worktree` 下，change 与 task 分别生成 `<主仓库根>/.worktree/<change-name>` 与 `<主仓库根>/.worktree/wt-<task-id>`。主仓库根取仓库的主工作树根；从 linked worktree 内调用也必须落到主仓库根，不嵌套在该 linked 根下。创建前确保 `.worktree` 存在，且其中有自忽略 `.worktree/.gitignore`（内容 `*`，沿用 `.tdd` 的模式）；不修改受版本控制的 `.gitignore`。`worktree plan/execute` 不再接受 `--path`，旧调用必须被拒绝。历史遗留工作树不自动迁移。
  - `INV-2 WorktreeModesAndPlan`：现有命令键 `worktree.plan`、`worktree.execute`、`worktree.remove.plan`、`worktree.remove.execute` 保持不变，只扩展目标模式参数。`worktree plan|execute` 必须且只能选择：`--name <change-name>`（change 模式）或 `--task <task-id> --base <sha>`（task 模式）；`--task` 与 `--base` 互斥于 `--name`。task-id 必须是安全的单段目录名，路径计算后校验确实落在 `.worktree` 内。task 模式创建本地分支 `tdd/<task-id>`，不读取或写入 brief。所有 `plan` 只读、不创建目录、不运行 setup；返回含路径、分支、setup 是否声明在内的确定性 plan 数据及 planHash。task 模式没有 brief 可持久化凭证，执行时必须显式传入 plan 返回的 `--plan-hash`；输入或项目配置改变时，execute 在创建任何工作树之前以 `PLAN_HASH_INVALID` 拒绝。
  - `INV-3 WorktreeSetupContract`：`worktree.setup` 只从 `.shadow-dev/config.json` 的项目层读取；声明时必须是非空字符串；CLI 不自动探测、推断或替换包管理器命令。未声明或只在用户级配置出现时不执行任何准备命令。两类新建模式都按同一规则执行该配置，不新增独立 setup 子命令。
  - `INV-4 WorktreeSetupExecution`：change 模式先按 `INV-1` 准备根并创建或挂载工作树，再完成既有 brief 回写与迁移，最后才在目标工作树根目录执行 setup；task 模式在建出 `wt-<task-id>` 后直接在目标根执行 setup。setup 的 stdout 与 stderr 都转发到 CLI 的 stderr；CLI 的 stdout 只输出一个合法结果（非 TTY 下为单行 JSON），成功结果包含工作树路径与 setup 是否执行。无声明时跳过 setup，创建仍成功。setup 失败或启动失败时命令非零退出并报 `WORKTREE_SETUP_FAILED`，错误包含目标路径、命令与退出码；已创建的工作树、分支与 brief 保留，不自动回滚。
  - `INV-5 TaskWorktreeCleanup`：`worktree remove plan|execute` 的 change 模式继续使用 `--name`，保持 brief 迁移与脏工作树拒绝语义；新增 task 清理模式 `--task <task-id>` 与 `--all-tasks`（二者互斥，也不能与 `--name` 同时使用）。task 清理只匹配已登记且位于当前主仓库根 `.worktree/wt-*` 下的任务工作树及对应 `tdd/<task-id>` 分支，沿用旧任务清理的强制移除语义；单个 task 不存在是成功 no-op，`--all-tasks` 只处理现存任务工作树。它不得删除 `.worktree` 根、`.worktree/.gitignore`、`.worktree/<change-name>` 形式的 change 工作树或 `.tdd` 台账，也不匹配历史 `.tdd/wt-*`。清理同样先 plan、再以 `--plan-hash` 与 `--confirm` 执行；目标集合变化时拒绝执行。
  - `INV-6 WorktreeFailureOutput`：`worktree plan` 与 `inspect` 不运行 setup、不创建根目录；`worktree execute` 与 `worktree remove execute` 缺少 `--confirm` 时按既有 `CONFIRMATION_REQUIRED` 拒绝。无效或越出 `.worktree` 的目标、非主仓库根的解析目标返回 `WORKTREE_TARGET_INVALID`；既有路径占用、已存在、脏工作树等错误继续沿用对应错误码。任何失败都不得污染 stdout 的 JSON 结果。

## 引用规范

- `shadow-docs/domain.md`
  - 当前结论: `cli-infrastructure` 负责执行层 worktree 与命令面；它是 `workflow-governance` 的上游，能力先在本仓发布再由内容包声明。
  - 适用 scope: `lib/domains/worktree.mjs`, `lib/commands.mjs`, `cli.mjs`
- `shadow-docs/knowledge/worktree-brief-relocation.md`
  - 当前结论: change 模式必须在回写登记之后迁移未跟踪 brief；既有 inspect/remove 与稳态行为保持。
  - 适用 scope: `lib/domains/worktree.mjs`, `test/cli.test.mjs`
- `shadow-docs/knowledge/cli-output-contract.md`
  - 当前结论: 非 TTY 单行 JSON 与错误信封可机器解析，人类日志和子进程输出不得污染 stdout；命令目录是唯一事实源。
  - 适用 scope: `cli.mjs`, `lib/output.mjs`, `lib/human.mjs`, `lib/i18n.mjs`, `lib/commands.mjs`
- `shadow-docs/knowledge/plan-credential-chain.md`
  - 当前结论: 写操作必须经过 plan 并以 planHash 证明输入未变化；没有有效凭证或输入漂移的 execute 必须拒绝。
  - 适用 scope: `lib/plan.mjs`, `cli.mjs`, `lib/domains/worktree.mjs`

## 决策

- **选型:** 在现有 `shadow-dev-cli` worktree 域内统一实现两种工作树生命周期，不新增旁路脚本。
  1. **固定根与路径生成。** 以主工作树根为基准定位 `.worktree`。`worktree plan|execute` 移除 `--path`：change 模式用 `--name <change-name>` 生成 `.worktree/<change-name>`；task 模式用 `--task <task-id> --base <sha>` 生成 `.worktree/wt-<task-id>` 与分支 `tdd/<task-id>`。首次创建时确保 `.worktree/.gitignore` 自忽略，plan 阶段不做目录写操作。
  2. **复用现有命令键。** `worktree plan/execute` 与 `worktree remove plan/execute` 通过目标参数区分 change 与 task，不新增 `worktree task ...` 这类命令键。change 清理参数保持 `--name`；task 清理新增 `--task <task-id>` 与 `--all-tasks`，沿用强制移除和删除 `tdd/<task-id>` 分支的语义。task 模式是 briefless 的，不写 brief；planHash 由调用方显式传入。这样下游 workflow 继续声明现有 `worktree.*` 能力键即可，不会因为新命令键造成能力声明扩散。
  3. **依赖准备内置在创建执行中。** 两种创建模式在各自应执行的时点自动运行项目层 `worktree.setup`；未声明就跳过，不新增显式 setup 命令。setup 输出进 stderr，失败保留现场并报 `WORKTREE_SETUP_FAILED`。
  4. **输出与错误。** plan 回显完整路径与 setup 声明；execute 成功返回路径等结果并注明 setup 是否执行；任务清理计划列出将移除的工作树与分支。所有写操作保持确认与 planHash 校验。
- **对比方案:**
  - **继续由调用方传 `--path`，只提示 `.worktree` 位置**：未选。不能保证所有工作树都在根下，调用方仍可分散位置。
  - **新增一套 `worktree task` 命令实现 TDD 生命周期**：未选。命令键增多且容易再次形成两套路径与校验逻辑；在现有 worktree 域内按目标模式扩展更收敛。
  - **继续让 workflow 的 `task-worktree` 脚本调用 git，CLI 只做提示**：未选。违反「创建实现全部归 CLI」，且依赖准备与输出契约仍会有两套。
  - **CLI 识别包管理器，或复制/链接 `node_modules` 共享依赖**：未选。既绑定生态又引入跨 worktree 共享可变状态；由项目声明命令并由各自的包管理器利用缓存。
- **下游 workflow 配套（发布后执行，不属于本仓实现）:** 本 CLI 变更融合并发布实际 release tag 后，`shadow-dev-workflow` 单独做引用清理：删除 `skills/shadow-dev-tdd/scripts/task-worktree`，把 `skills/shadow-dev-tdd/SKILL.md` 中的 task 工作树入口改为 CLI 的 `worktree plan|execute|remove --task` 调用，更新 `shadow-dev-apply/SKILL.md` 与 `docs/cli-guide.md` 中 `worktree plan/execute` 的签名，去掉 `--path` 并说明 `.worktree` 路径与自动 setup；`.tdd` 只保留台账职责。workflow 在此之前不得修改创建实现，也不得提前写入新参数引用。该配套不构成本 brief 的实现任务。
- **理由:** 把创建、准备、清理收进同一个域和同一组命令，路径只有一种解析、planHash 只有一种校验、输出只有一种契约；workflow 不再拥有执行层逻辑。固定根让计划与回显中的路径确定可预测，也消除了跨入口漂移。

## 任务

### Phase 1 — 配置、路径与 worktree 域

- [x] task-1 — `lib/config.mjs` — 增加项目层 `worktree.setup` 的只读访问与校验：存在时必须为非空字符串；用户层不读取；不改变既有 `cfg()` 优先级。
- [x] task-2 — `lib/domains/worktree.mjs` — 解析主工作树根并作为 `.worktree` 基准；实现 change 与 task 两类路径、分支生成和安全校验；移除 plan/execute 的调用方路径；首次创建时确保根目录与自忽略 `.gitignore`；在 change 模式的既有回写与迁移之后、task 模式的建树之后自动执行 setup；task 清理按 `.worktree/wt-*` 范围及强制移除语义实现，保留 change remove 既有语义；更新 `inspect` 的 `nextStep`；纳入 setup 声明与任务目标关联的 planHash 校验。
- [x] task-3 — `cli.mjs`, `lib/commands.mjs` — 调整 `worktree plan/execute` 参数定义：移除 `--path`，`--name` 与 `--task`/`--base` 互斥且必居其一；task 模式 `--base` 必填且校验提交存在；`worktree remove plan/execute` 增加 `--task` 与 `--all-tasks` 模式；沿用现有命令键，同步 help、示例与错误分流，保证旧 `--path` 调用被明确拒绝。
- [x] task-4 — `lib/i18n.mjs` — 新增 `WORKTREE_SETUP_FAILED`、`WORKTREE_TARGET_INVALID` 的中英文提示与必要的参数模式提示；失败信息可定位路径、命令与退出码。

### Phase 2 — 验证与文档

- [x] task-5 — `test/cli.test.mjs` — assert-first 先写失败断言，再更新既有 worktree 测试的 `--path` 用法、`nextStep` 期望与临时路径；新增覆盖：change 与 task 路径都生成在主仓库根 `.worktree` 下且从 linked worktree 调用结果一致；`.worktree/.gitignore` 自忽略、主工作树 `git status` 无 `.worktree` 噪声且未改受控 `.gitignore`；plan 不建树不跑 setup、配置/目标改变后 execute 报 `PLAN_HASH_INVALID` 且不产生工作树；change 模式 setup 在回写迁移后于目标根执行；task 模式生成 `wt-<task>` 与 `tdd/<task>`、无 brief、显式 planHash、参数互斥与非法 task-id 被拒；两类模式无声明 no-op、setup 输出只进 stderr、stdout 保持可解析 JSON、setup 失败保留工作树与分支且报 `WORKTREE_SETUP_FAILED`；旧 `--path` 调用被拒且无副作用；task 清理按任务/全部列出并强制移除，保留 `.worktree/.gitignore`、change 工作树与 `.tdd`，不匹配历史 `.tdd/wt-*`，过期 planHash 拒绝，change remove 的脏工作树拒绝语义不回归。
- [x] task-6 — `README.md` — 更新 `worktree plan/execute/remove` 命令表与示例：展示 change 的 `.worktree/<change-name>` 与 task 的 `.worktree/wt-<task-id>`，列出 `--task`/`--base`/`--all-tasks` 及互斥规则，说明自动 setup、自忽略目录、失败保留现场、任务清理的强制语义与旧工作树不自动迁移；移除所有 `--path` worktree 示例。

### Phase 3 — 收口

- [x] task-7 — `shadow-docs/changes/20261223-feature-worktree-setup-hook/brief.md` — 运行相关 CLI 探针，把真实命令、输出摘要与取证 commit 写入「结果」；按 `INV-1` 至 `INV-6` 逐条对账并记录缺口。

## 结果

- 实际耗时: 约 35 分钟（2026-12-23 17:43–18:18，含全量测试）
- 验证: 定向 `node --test --test-name-pattern "worktree" --test-reporter=spec test/cli.test.mjs` → 18 pass / 0 fail（duration 60135ms）；全量 `npm test` → 147 tests / 138 pass / 1 fail / 8 skipped（duration 264859ms）。唯一 fail 为实施前基线已存在的 `workflow release track resolves latest release and downloads the asset via the API`（Windows bash/tar 路径环境问题，非本变更范围）；全部 worktree 用例通过。`node --check` 覆盖 8 个修改脚本并通过，`git diff --check` 无输出。
- 取证 commit: `bcf75142d05b4dd1633f967d655c6b6612f8fc63`（当前 HEAD；本变更实现留在工作区，待 review）
- 门禁: `node D:\works\shadow-dev-workflow\scripts\check-brief.mjs --root <worktree>` → 本 brief 解析通过（评级 L、status branched、不变量 6、对账 n/a）；整仓退出码 1，因 2 个未改动的历史 brief 存在 4 项既有 fail（`20261010-feature-brief-scope-amend`: MISSING_DOMAIN_MODEL、ASSERT_FIRST_NEEDS_L；`20261010-fix-worktree-uncommitted-brief`: EMPTY_INV_LIST、MISSING_EVIDENCE_STRATEGY），与本变更无关。

| 不变量 | 观察点 |
| --- | --- |
| INV-1 | 观察点：`worktree: linked checkout resolves change and task targets under the main root`、`worktree: execute creates a new worktree with derived branch and writes back the brief`、`worktree: task plan is read-only and execute requires its explicit plan hash` 均通过 → change/task 目标都落在主仓库根 `.worktree/` 下，`.worktree/.gitignore` 自忽略且主树 `git status` 干净、受控 `.gitignore` 未改（定向 18/18 pass）。 |
| INV-2 | 观察点：`worktree: rejects --path, invalid targets and unsafe task ids without side effects`、`worktree: task plan is read-only and execute requires its explicit plan hash` 通过；`node cli.mjs help worktree --json` 返回 5 个既有 `worktree.*` 命令键（inspect/plan/execute/remove.plan/remove.execute）与新模式参数 → 旧 `--path` 调用报 `WORKTREE_TARGET_INVALID` 无副作用，task 模式需要显式 planHash，plan 不建目录。 |
| INV-3 | 观察点：`worktree: setup is project-only, validated and runs after brief relocation`、`worktree: task plan hash binds target and setup config; task setup runs in the task root` 通过 → 项目层非法 setup 报 `CONFIG_INVALID`，用户层同键被忽略，setup 声明进入 plan 数据，配置变化后旧 planHash 报 `PLAN_HASH_INVALID`。 |
| INV-4 | 观察点：`worktree: setup is project-only, validated and runs after brief relocation`、`worktree: task plan hash binds target and setup config; task setup runs in the task root`、`worktree: setup failure keeps worktree, branch and relocated brief with actionable error` 通过 → 无配置 no-op；子进程在当前工作树根执行；setup 输出只出现在 stderr、stdout JSON 仍可解析；失败报 `WORKTREE_SETUP_FAILED` 并保留工作树、分支与已迁移 brief（无自动回滚）。 |
| INV-5 | 观察点：`worktree: task cleanup removes only registered .worktree/wt-* tasks and their branches`、`worktree: remove rejects mixed/invalid targets and requires confirmation`、`worktree: remove refuses a dirty worktree with WORKTREE_DIRTY` 通过 → 清理只匹配当前主仓库根 `.worktree/wt-*` 且分支为 `tdd/<task>` 的已登记任务，保留 `.worktree` 根、`.gitignore`、change 工作树与 `.tdd`，不匹配历史 `.tdd/wt-*`；change 脏工作树拒绝语义不回归。 |
| INV-6 | 观察点：`worktree: rejects --path, invalid targets and unsafe task ids without side effects`、`worktree: setup failure keeps worktree, branch and relocated brief with actionable error`、`worktree: remove rejects mixed/invalid targets and requires confirmation` 通过 → 缺 confirm/无效目标/目标混用/过期 hash/非法 task-id 都在写盘前报稳定错误；失败路径 stdout 保持可解析 JSON，setup 输出只进 stderr。 |

- 证据缺口: 全量回归 `npm test` 本地结果 147 tests / 138 pass / 1 fail / 8 skipped（duration 264859ms，超过 60s）；唯一 fail 为实施前基线已存在的 `workflow release track resolves latest release and downloads the asset via the API`（Windows bash/tar 路径环境问题，非本变更范围）；8 skipped 未逐项归因。上述基线归因仅说明失败不是本变更引入，不解除回归探针门槛，本机结果仍未全绿。
- 补充观察点: 在 Linux CI 运行 `npm test`，要求全量回归通过（0 fail；记录 skipped 数量与原因），并回填 CI run 链接与 job 名；该项待执行，取得结果前保留上述证据缺口。
- 下游 workflow 的旧 `task-worktree` 与技能调用方更新按 brief 约定留待 CLI 发布后单独处理。

## 知识评估

- **预期影响:** 新增（review 阶段决定是否落地）
- **候选卡片:** `shadow-docs/knowledge/worktree-root-and-setup.md`
- **理由:** 「主仓库 `.worktree` 固定根、change/task 两种目标模式、项目层 setup 自动执行、任务清理范围、失败保留现场」会成为 worktree 域的长期契约，并替代旧 `.tdd/wt-*` 与自由 `--path` 的心智模型；propose 阶段只提出候选，不写 Knowledge。

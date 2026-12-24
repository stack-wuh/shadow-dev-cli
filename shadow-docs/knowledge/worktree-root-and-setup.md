---
title: worktree 固定 .worktree 根、双模式生命周期与项目层 setup
domain: cli-infrastructure
keywords: [worktree, .worktree, worktree.setup, 依赖准备, 固定根, change 工作树, task 工作树, wt-, tdd/, 任务清理, WORKTREE_TARGET_INVALID, WORKTREE_SETUP_FAILED, PLAN_HASH_INVALID]
scope: [lib/domains/worktree.mjs, lib/config.mjs, lib/commands.mjs, cli.mjs, test/cli.test.mjs]
status: active
source:
  - changes/20261223-feature-worktree-setup-hook/brief.md
verified: 2026-12-24
verified-depth: unit
verified-scope: 18 项 worktree 定向测试与 147 项全量测试全绿；review 重新验收确认两处 brief 契约门 exit 0（本机 Git Bash，2026-12-24）
---

# worktree 固定 .worktree 根、双模式生命周期与项目层 setup

## 当前结论

所有新建工作树由 `shadow-dev-cli` 创建，根固定为**主工作树根**下的 `.worktree/`，从 linked worktree 内调用也按主工作树根解析。change 工作树路径为 `<主仓库根>/.worktree/<change-name>`，task 工作树路径为 `<主仓库根>/.worktree/wt-<task-id>`，对应本地分支 `tdd/<task-id>`。

`worktree plan|execute` 不再接受 `--path`，调用方必须且只能选择 `--name <change-name>`（change 模式）或 `--task <task-id> --base <sha>`（task 模式）；`--name` 与 `--task`/`--base` 互斥，`--task` 与 `--base` 必须成对。task 模式不读写 brief，没有 brief 可持久化凭证，execute 必须显式传入 plan 输出的 `--plan-hash`。

首次创建时生成自忽略的 `.worktree/.gitignore`（内容 `*`，沿用 `.tdd` 的模式），不修改受版本控制的 `.gitignore`；`plan` 与 `inspect` 不创建目录、不运行 setup。历史 `.tdd/wt-*` 或其他旧工作树不自动迁移。

`worktree.setup` 只从项目 `.shadow-dev/config.json` 的项目层读取，声明时必须是非空字符串；用户层同键忽略。CLI 不探测、推断或替换包管理器命令。未声明时跳过准备；声明时在 change 模式的 brief 回写与迁移完成后、或 task 模式建树完成后，以目标工作树根为 cwd 自动执行。setup 的 stdout 与 stderr 均转发 CLI 的 stderr，stdout 保持单行 JSON；失败报 `WORKTREE_SETUP_FAILED`，保留工作树、分支与 brief，不自动回滚。

任务清理使用 `worktree remove plan|execute --task <task-id>` 或 `--all-tasks`，并与 `--name` 互斥。它只匹配当前主仓库根 `.worktree/wt-*` 且分支为 `tdd/<task-id>` 的已登记任务工作树，沿用强制移除与删除分支语义；不删 `.worktree` 根、`.worktree/.gitignore`、change 工作树或 `.tdd` 台账，也不匹配历史 `.tdd/wt-*`。单个 task 不存在是成功 no-op；清理目标集合变化时以 `PLAN_HASH_INVALID` 拒绝执行。

## 执行约束

- 改 worktree 域时以主工作树根为唯一基准；不得重新引入 `--path`、按 cwd 自适应根目录、旧 `.tdd/wt-*` 兼容或自动迁移。
- change 与 task 模式及其 remove 目标必须互斥校验；task-id 只允许安全单段目录名。所有写操作先 `plan`，必须通过 planHash 与 `--confirm` 校验；无效或越出 `.worktree` 的目标报 `WORKTREE_TARGET_INVALID`，且不得污染 stdout 的 JSON。
- 依赖准备只能由项目层 `worktree.setup` 声明，不替项目猜测包管理器，不复制或链接 `node_modules`，不新增独立 setup 子命令。
- setup 只能在建树与 change 的既有回写、迁移之后运行；失败必须保留工作树、分支与 brief 并输出可定位的路径、命令、退出码。
- `worktree remove` 的 change 模式保持 brief 载体豁免与脏工作树拒绝语义；task 清理不得删除 change 工作树、`.worktree` 根或 `.tdd` 台账。

## 适用边界

适用于本仓 `lib/domains/worktree.mjs` 管理的 change 工作树与 TDD task 工作树生命周期，以及依赖该 CLI 的上游内容包。不适用于历史 `.tdd/wt-*` 路径、旧 `--path` 调用、外部工作树管理器或包管理器自身的缓存策略。未声明 `worktree.setup` 时 CLI 不提供默认依赖安装命令。

## 验证方式

- `node --test --test-name-pattern "worktree" --test-reporter=spec test/cli.test.mjs` 全绿（当前 18 项）。
- 在 Git Bash 登录 shell 中运行 `npm test` 全量回归全绿（当前 147 项）。
- `node scripts/check-brief.mjs`：目标 brief 与两处契约门均 exit 0（workflow 侧门禁命令，目标 `--root` 指向本仓 worktree）。
- 只读探针：`shadow-dev worktree plan --task <task-id> --base <sha>` 只返回计划且不建目录；`worktree plan --path <任意路径>` 报 `WORKTREE_TARGET_INVALID` 且无副作用。

## 关联知识

- [brief 随专属 workspace 迁移与归属树](worktree-brief-relocation.md)
- [plan/execute 凭证链与哈希边界](plan-credential-chain.md)
- [CLI 双通道输出契约](cli-output-contract.md)

# shadow-dev-cli 项目菜单

> 项目级 Knowledge 路由，叠加在通用 `menu.md` 之上。

## 路由规则

| 技术域 | 关键词 | 应查阅 |
|--------|--------|--------|
| brief 读写 | brief frontmatter 行尾 CRLF autocrlf BRIEF_FRONTMATTER_REQUIRED planHash amend 扩面 scope 修订 未声明文件 conflict 失明 | knowledge/brief-frontmatter-crlf.md |
| CLI 输出面 | stdout stderr JSON 契约 语言 i18n 本地化 nextStep help 提示 QUIET --full 概览 摘要 减噪 TTY --json SHADOW_DEV_JSON | knowledge/cli-output-contract.md |
| plan/execute 凭证 | planHash hash 漂移 norm changedFiles 脏工作区 porcelain trim 凭证链 | knowledge/plan-credential-chain.md |
| 安装与分发 | install 安装器 shim 指针文件 LINK CURRENT 双轨 回滚 插件钩子 tarball Git Bash PowerShell requiresCommands 能力契约 missingCommands ARTIFACT_INCOMPATIBLE 版本错位 | knowledge/install-distribution.md |
| issue 正文结构 | issue 正文 渲染器 issue-render issuePlan metadata 机器通道 bodySha256 sections 前缀 最小投影 统一结构 | knowledge/issue-body-contract.md |
| brief 与 workspace 归属 | worktree 专属工作区 并行 workspace brief 迁移 relocate relocatedBack 未跟踪 唯一真相 状态分裂 归属树 载体豁免 WORKTREE_DIRTY BRIEF_NOT_FOUND | knowledge/worktree-brief-relocation.md |
| worktree 固定根与 setup | worktree .worktree 固定根 change 工作树 task 工作树 wt- tdd/ 依赖准备 worktree.setup 自动 setup --task --base --all-tasks 任务清理 WORKTREE_TARGET_INVALID WORKTREE_SETUP_FAILED PLAN_HASH_INVALID | knowledge/worktree-root-and-setup.md |
| brief 最终态提交 | 零 dirty 最终态 补提交 briefCommit pushed 空提交 archive push 断点续跑 | knowledge/brief-state-commit.md |
| 视频配音 TTS | TTS 语音合成 配音 音频 音色 qwen-audio-3.0-tts-plus Token Plan sk-sp- 百炼 DashScope SpeechSynthesizer longanhuan final.wav WAV 头 采样率 分段 InvalidApiKey | knowledge/qwen-tts-voiceover.md |

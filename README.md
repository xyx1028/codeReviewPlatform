# CodeReview Platform

**[English documentation](README.en.md) | 简体中文**

### AI Code Review & Requirements Traceability with Multi-Agent Workflows

**A self-hostable AI code review platform for requirement-to-code consistency analysis, exact-commit review, evidence-backed findings, and runtime observability.**

面向研发团队的 AI 代码评审与需求一致性分析平台：将需求、精确 Commit 快照、AI 评审、人工确认和运行监控串成一条可追溯链路，并通过独立 Worker 执行分析任务。

Built with **React, TypeScript, Vite, Supabase, DeepSeek Harness ACP, Git, and Model Context Protocol (MCP)**. Designed for teams that need **automated code review, requirements traceability, multi-agent analysis, self-hosted LLM workflows, and auditable engineering evidence**.

> 当前仓库尚未声明开源 LICENSE。公开查看不等于获得重新分发或商用授权，详见[许可证](#许可证)。

## 目录

- [为什么选择它](#为什么选择它)
- [核心能力](#核心能力)
- [系统架构](#系统架构)
- [快速开始](#快速开始)
- [配置说明](#配置说明)
- [可选集成与二开边界](#可选集成与二开边界)
- [构建与验证](#构建与验证)
- [安全与数据边界](#安全与数据边界)
- [FAQ](#faq)

## 为什么选择它

- **Evidence-backed AI review**：评审结论关联需求、代码证据和精确 Commit，而不是只输出一段无法复核的建议。
- **Requirement-to-code traceability**：冻结需求正文、附件和代码快照，支持人工确认、报告导出与历史追溯。
- **Multi-agent workflows**：通过 DeepSeek Harness ACP 编排根评审 Agent 及研究、实现、批判等子 Agent。
- **Self-hosted and credential-aware**：Supabase 可本地或私有部署，模型密钥存入 Vault，浏览器不接触 service-role key。
- **Runtime observability**：从批次下钻到 Job、Task、Attempt 和 Agent Tree，展示真实运行事实而非模拟进度。
- **Extensible by design**：支持受管 Skill Bundle、远程 MCP、可配置代码仓库和独立 Worker。

## 核心能力

| 能力 | 说明 |
|---|---|
| 需求与代码一致性评审 | 冻结需求正文、附件和 Commit 快照，生成带证据的评审结论，支持人工确认与报告导出 |
| 多智能体 AI Worker | 支持会话恢复、预算控制、能力熔断和运行失败后的明确状态 |
| 真实运行监控 | 展示后端事实事件、Agent 树、工具调用、耗时、错误与降级原因 |
| 受管 Skill Bundle | ZIP 预检、三层 Hash 校验、不可变版本发布和 Worker 共享缓存 |
| 产品代码问答 | 在选定的仓库与精确 Commit 范围内检索代码并保留证据 |
| 远程 MCP | 通过 Streamable HTTP 提交和核对需求评审，沿用平台账号权限 |
| 账号与权限 | 邮箱账号、管理员能力、用户管理，以及可选的微信扫码登录／绑定 |

## 系统架构

```text
React Browser
  ├─ Supabase Auth / Data API / Storage / Edge Functions
  ├─ Optional requirement-provider integration
  └─ Review, monitoring, skills, models and user administration

Independent Worker
  ├─ Claim jobs and freeze exact Commit snapshots
  ├─ Execute the DeepSeek Harness ACP agent tree
  ├─ Persist resumable sessions on protected storage
  └─ Submit results through controlled RPC

Remote MCP (optional)
  └─ Use the publishable/anon key and platform user JWT; never expose service-role credentials
```

### 技术栈与目录

- **Frontend**：React 19、TypeScript 6、Vite 8、Ant Design、TanStack Query
- **Backend**：Supabase Postgres、Auth、Storage、Edge Functions、Vault
- **Agent runtime**：Node.js 24+、DeepSeek Harness ACP
- **Validation**：Vitest、Oxlint、Docker Compose

| 路径 | 职责 |
|---|---|
| `src/` | React 页面、组件、Hooks 与前端业务逻辑 |
| `worker/` | 独立分析 Worker、Harness 插件、测试与运维手册 |
| `supabase/` | 数据库迁移、SQL 回归测试和 Edge Functions |
| `mcp/code-review-mcp/` | 可选的远程 MCP 服务及测试 |
| `deploy/supabase-selfhost/` | 高级 Linux 自部署、发布、备份和恢复脚本 |
| `scripts/` | 配置生成、构建校验、只读诊断和运维辅助脚本 |

精确依赖版本以根目录及 MCP 子项目的 `package-lock.json` 为准。

## 快速开始

目标：在本地使用 Supabase 启动完整平台，并连接部署方自己的 Git 仓库与模型服务。

### 1. 准备环境

| 依赖 | 检查命令 | 说明 |
|---|---|---|
| Node.js ≥ 24 | `node --version` | `package.json` 已声明 `engines` |
| npm | `npm --version` | 使用锁文件安装依赖 |
| Git | `git --version` | Worker 获取精确 Commit 快照 |
| ripgrep | `rg --version` | Worker 代码检索前置依赖 |
| Docker | `docker version` | 运行本地 Supabase 或容器 Worker |
| Supabase CLI | `supabase --version` | 本仓库本地启动流程实际验证版本为 **2.117.0**；其他主版本请先核对命令行为 |

### 2. 安装依赖

```bash
npm ci
npm --prefix mcp/code-review-mcp ci
```

两个工作区都必须按各自锁文件安装。不要使用 `--force` 绕过依赖错误。

### 3. 配置自己的代码仓库

复制公开模板并编辑本地配置：

```bash
cp repositories.config.example.json repositories.config.json
```

模板见 [repositories.config.example.json](repositories.config.example.json)：

```json
{
  "gitBaseUrl": "https://git.example.com",
  "repositories": [
    { "name": "sample-app", "project": "your-group/your-repository" }
  ]
}
```

- `gitBaseUrl`：Git 服务的 HTTP(S) origin，不包含路径、凭据或 Token。
- `name`：平台内唯一的小写仓库标识，用于目录、快照和数据库记录。
- `project`：Git 服务上的完整项目路径，不要额外添加 `.git`。
- 当前可选评审分支为 `feature_dev`、`feature_sit`、`release`，默认 `release`；目标仓库至少需要准备其中一个分支。

然后生成 Worker、前端和数据库使用的同一份白名单：

```bash
npm run repositories:apply
```

该命令会：

1. 更新 Worker 和前端中明确标记的生成区；
2. 通过 Supabase CLI 新建一个时间戳迁移，不改写历史迁移；
3. 生成同名 SQL 自检，验证目录、项目路径和数据库约束一致。

**首次本地启动前执行即可。** 已初始化的环境需要按正常迁移流程应用生成文件；不要直接把已有业务库重置为测试数据。

### 4. 启动本地 Supabase

```bash
supabase start
```

首次启动会应用全部迁移，并通过 `supabase/seed.sql` 创建一个仅限本地的管理员：

- 地址：`admin@local.test`
- 密码：`Admin123456`

该账号只用于本地开发。需要重新初始化本地数据库时，明确执行：

```bash
supabase db reset --local
```

本地默认 API 地址为 `http://localhost:54321`。使用以下命令查看当前地址和密钥：

```bash
supabase status -o env
```

不要把本地默认密钥用于生产，也不要把本地开发栈直接暴露到公共网络。

### 5. 配置浏览器端

```bash
cp .env.example .env.local
```

至少填写：

```dotenv
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=<Publishable 或 Anon Key>
```

`VITE_*` 和 `public/runtime-config.js` 都会发送到浏览器，只能放公开配置。不得放入 service-role key、数据库密码、Git Token 或模型 API Key。

### 6. 配置并启动 Worker

复制本地直跑模板：

```bash
cp worker.local.env.example worker.local.env
```

填写 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`。模板已把锁、会话和缓存目录设为项目内的 `.worker/`，不需要系统级 `/workspace` 权限。

```bash
set -a && . worker.local.env && set +a
npm run worker:dev
```

`worker:dev` 与 `worker:start` 都不会自动加载 env 文件，必须先导出变量。生产构建使用：

```bash
npm run worker:build
npm run worker:start
```

> Worker 启动后会领取待处理任务并可能消耗模型额度。只连接专用开发／测试环境，不要在未确认任务和预算时直接连接生产数据库。

容器 Worker 使用另一份模板：

```bash
cp .docker/worker.env.example .docker/worker.env
chmod 600 .docker/worker.env
docker compose -f docker-compose.worker.yml up -d --scale worker=4
```

完整变量说明见 [worker/OPERATIONS.md](worker/OPERATIONS.md)。

### 7. 启动前端并使用

```bash
npm run dev
```

打开 `http://localhost:5173`，使用本地管理员登录。执行 AI 评审前，还需要在管理员模型配置中添加一个可用的模型端点和 API Key；项目不附带托管模型或免费额度。

## 配置说明

| 配置位置 | 用途 | 是否可公开 |
|---|---|---|
| `repositories.config.example.json` | 纯占位的仓库配置模板 | 可以 |
| `repositories.config.json` | 本地真实 Git origin、仓库标识和项目路径 | 真实文件不入库 |
| `.env.local` | 浏览器公开 Supabase 配置 | 真实文件不入库 |
| `worker.local.env` | 本地 Worker 的服务端密钥与目录 | 真实文件不入库 |
| `.docker/worker.env` | 容器 Worker 凭据和运行参数 | 真实文件不入库 |
| `mcp/code-review-mcp/.env` | 可选 MCP 账号与访问凭证 | 真实文件不入库 |
| `public/runtime-config.js` | 自部署浏览器运行时公开配置 | 不得包含秘密 |

高级 Linux 发布默认读取当前工作树的 `origin` 和 `release` 分支；fork 或其他分支可通过 `CRP_RELEASE_EXPECTED_ORIGIN`、`CRP_RELEASE_BRANCH` 显式覆盖。容器镜像通过 `--image` 指定，不要求使用原始项目的镜像仓库。

## 可选集成与二开边界

### 用户故事／需求系统

平台核心评审不依赖某个特定需求系统。手工或文件导入可用于独立部署；Linky 实时查询、冻结和 MCP 核对属于现有的一种上游实现。

如果需要接入其他用户故事、需求管理或项目管理系统，需要按该系统 API 做二次开发。没有配置对应地址时，应保持相关同步关闭，而不是请求示例地址。

### Git 托管平台增强能力

固定仓库白名单和 HTTP(S) clone 是核心边界。MR 元数据、用户身份反查等增强能力目前按 GitLab API 实现；接入其他平台时需要适配对应 API，不能仅更换页面名称就认为已经兼容。

### 微信登录

微信扫码登录需要部署方自己的开放平台应用、回调地址和凭据。未配置时保持 `VITE_WECHAT_LOGIN_ENABLED=false`，邮箱账号流程不受影响。

### 远程 MCP

```bash
cp mcp/code-review-mcp/.env.example mcp/code-review-mcp/.env
chmod 600 mcp/code-review-mcp/.env
npm run mcp:start
```

详见 [远程 MCP 配置](mcp/code-review-mcp/README.md)。

## 构建与验证

```bash
npm run lint
npm run web:typecheck
npm run worker:typecheck
npm test
npm run mcp:test

npm run build
npm run build:selfhost
npm run worker:build
```

数据库回归测试需要独立的本地 Supabase 数据库，执行方法和安全约束见 [supabase/tests/README.md](supabase/tests/README.md)。不要用生产库运行清库、重置或回归脚本。

常用只读诊断命令：

```bash
npm run monitor:attempt -- --task <task_id> --format md
npm run monitor:trend -- --since 30d
npm run monitor:findings -- --since 7d
```

更多文档：

- [Worker 运维手册](worker/OPERATIONS.md)
- [自部署与统一发布](deploy/supabase-selfhost/README.md)
- [Harness ACP 能力契约](worker/harness/code-review-acp/README.md)
- [模型管理 Edge Function](supabase/functions/admin-model-config/README.md)
- [Skill Bundle 管理 Edge Function](supabase/functions/skill-bundle-admin/README.md)
- [微信认证 Edge Function](supabase/functions/wechat-auth/README.md)

## 安全与数据边界

- 前端只使用 Publishable／Anon Key；service-role key 仅注入 Worker 或受控诊断进程。
- 模型 API Key 通过管理员页面写入 Supabase Vault，不写入前端、普通业务表或日志。
- Git 凭据、MCP 平台账号和调用令牌只放本地／部署环境文件。
- Session、需求附件、代码快照和运行事件可能包含敏感源码或业务信息，应设置权限、加密、保留期和清理策略。
- 测试 Excel、截图和其他示例资料只能使用虚构数据，不得包含真实业务或人员信息。

## FAQ

### 没有模型服务能否启动？

可以启动、登录和使用不调用模型的功能。执行 AI 评审或代码问答前，必须配置自己的模型端点和密钥。

### 不配 Linky 能否使用？

可以。Linky 是可选上游集成；独立部署可使用现有手工／文件导入路径。其他需求系统需要二次开发适配。

### 修改仓库配置后为什么还要生成迁移？

Worker 和数据库共同约束可评审仓库。生成迁移可以避免一边改了、另一边没改，导致快照数量或项目路径在运行时不一致。生成区之外的代码不会被配置命令改写。

### 可以直接把本地 Supabase 开到公网吗？

不建议。本地默认密钥、Studio、Mailpit 和调试服务只用于开发。公开部署请使用独立密钥、访问控制、TLS 和经过评审的自部署拓扑。

## 公开发布前检查

1. 检查当前文件及 Git 历史是否含真实业务资料、人员信息、内部地址或凭据。
2. 执行 `git ls-files -ci --exclude-standard`，结果应为空；忽略规则不能替代既有跟踪文件清理。
3. 在全新副本中执行安装、测试、构建和本地启动，不依赖已有 `node_modules`。
4. 轮换所有曾经暴露的真实密钥。当前文件脱敏不会清除旧提交、fork、标签或已下载副本。
5. 明确第三方组件和项目本身的发布授权。

## 许可证

仓库根目录当前未声明开源许可证。未经权利人明确授权，不应公开分发本工程或第三方 Skill 内容；重新分发时应保留各第三方组件原有的许可证和版权声明。

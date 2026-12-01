# 代码评审平台（CodeReview Platform）

面向企业内部研发流程的 AI 代码评审与需求一致性分析平台。平台将需求、代码快照、AI 评审、人工确认和运行监控串成一条可追溯链路，并通过独立 Worker 执行分析任务。

> **归档边界：**本仓库包含公司内网地址、运维记录、历史需求资料和部分真实界面截图，只应上传至经过授权的内部私有仓库。公开分发前必须另行完成业务数据、人员信息、第三方许可证和完整 Git 历史清理。

## 核心能力

- **需求与代码一致性评审**：冻结需求正文、附件和精确 Commit 快照，生成带证据的评审结论，支持人工确认与报告导出。
- **多智能体 AI Worker**：基于 DeepSeek Harness ACP 执行根评审 Agent 与研究、实现、批判等子 Agent，支持会话恢复、预算控制和能力熔断。
- **真实运行监控**：从批次逐层下钻到 Job、Task、Attempt 和 Agent Tree，展示后端事实事件，不伪造运行进度。
- **受管 Skill Bundle**：支持 ZIP 预检、三层 Hash 校验、不可变版本发布和 Worker 共享缓存。
- **Linky 需求集成**：看板实时查询，正式导入由 Worker 冻结正文与附件，避免浏览器直接改写评审输入。
- **远程 MCP**：通过 Streamable HTTP 提交和核对需求评审，沿用平台账号权限，不向客户端暴露服务端密钥。
- **账号体系**：支持邮箱账号、管理员管理和微信扫码登录／绑定。

## 系统组成

```text
React 浏览器端
  ├─ Supabase Auth / Data API / Storage / Edge Functions
  ├─ Linky 实时只读查询（需要公司内网或 VPN）
  └─ 平台页面：批次、评审、监控、技能、模型与用户管理

独立 Worker
  ├─ 领取数据库任务并冻结精确 Commit 快照
  ├─ 执行 Harness ACP 多智能体评审
  ├─ 上报运行事实、保存加密卷中的 Session JSONL
  └─ 通过受控 RPC 提交结果

远程 MCP（独立进程或容器）
  └─ 使用 anon key + 平台账号 JWT 调用既有 RPC，不使用 service-role key
```

## 技术栈

- Node.js 24、TypeScript 6
- React 19、Vite 8、Ant Design 6、TanStack Query
- Supabase Postgres、Auth、Storage、Edge Functions、Vault
- DeepSeek Harness ACP
- Vitest、Oxlint、Docker Compose

精确依赖版本以 `package-lock.json` 和 `mcp/code-review-mcp/package-lock.json` 为准。

## 目录说明

| 路径 | 内容 |
|---|---|
| `src/` | React 页面、组件、Hooks 与前端业务逻辑 |
| `worker/` | 独立分析 Worker、Harness 插件、测试与运维手册 |
| `supabase/` | 数据库迁移、数据库回归测试和 Edge Functions |
| `mcp/code-review-mcp/` | 远程 MCP 服务及测试 |
| `deploy/supabase-selfhost/` | 公司 Linux 自部署、发布、备份和恢复脚本 |
| `scripts/` | 构建校验、只读诊断、本地代理和运维辅助脚本 |
| `skill/` | 随项目留存的 Agent Skill 参考资料 |
| `需求开发评审一致性平台/` | 各版本方案、操作记录和历史测试资料；属于设计快照，不代表当前实现 |
| `.codex/`、`.kiro/` | 需要保留并纳入版本管理的项目级 Agent 配置 |

`deepseekharness/` 是本机参考检出，仅供阅读源码；实际构建依赖来自 npm registry（`@deepseek-ai/*` 系列 npm 包）。`dist/`、`dist-worker/`、`outputs/`、`tmp/`、`artifacts/` 等生成物不进入 Git。另：`AGENTS.md` 是写给 AI 编码助手的项目规则文件，人类开发者以上文和 [worker/OPERATIONS.md](worker/OPERATIONS.md) 为准。

## 前置依赖

| 依赖 | 检查命令 | 用途 |
|---|---|---|
| Node.js ≥ 24 | `node --version` | 前端构建与 Worker 运行；仓库按 Node 24 开发与测试，`package.json` 的 `engines` 已声明 |
| npm | `npm --version` | 安装依赖与执行脚本 |
| git | `git --version` | 冻结精确 Commit 快照（Worker 前置检查项，见 [worker/OPERATIONS.md](worker/OPERATIONS.md) §4） |
| ripgrep | `rg --version` | Worker 前置检查项（[worker/OPERATIONS.md](worker/OPERATIONS.md) §4） |
| Docker | `docker --version` | 本地 Supabase 栈与 Worker 容器部署 |
| Supabase CLI | `supabase --version` | 本地 Supabase 栈、`db reset` 与数据库回归测试 |

## 本地启动

### 1. 安装依赖

```bash
npm ci
npm --prefix mcp/code-review-mcp ci
```

### 2. 启动本地 Supabase 栈（可选）

不连接云端 Supabase 项目时，可用 Supabase CLI 在本地起一套完整栈（Postgres、Auth、Storage、Edge Functions）：

```bash
supabase start
supabase db reset
```

`supabase db reset` 会通过 `supabase/config.toml` 的 `[db.seed]` 自动执行 `supabase/seed.sql`，预置一个本地管理员：`admin@local.test` / `Admin123456`。seed 是幂等的，可重复 reset，已存在时只刷新密码与角色，不产生重复用户；它仅本地生效，不会被 `supabase db push` 推送到云端。

本地 API 网关地址为 Supabase CLI 默认的 `http://localhost:54321`（`supabase/config.toml` 未覆盖端口，仓库内本地脚本与测试也统一使用该地址）；Auth 的 `site_url` 已指向 Vite 默认的 `http://localhost:5173`。前端接入本地栈只需：

```dotenv
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=<supabase status 输出的 anon key>
```

anon key（以及 Worker 用的 service role key）用 `supabase status` 或 `supabase status -o env` 查看。这样无需云端项目即可在本地跑通前端。

### 3. 配置浏览器端

```bash
cp .env.example .env.local
```

至少填写：

```dotenv
VITE_SUPABASE_URL=<Supabase 项目 URL；本地栈按上一节填 http://localhost:54321>
VITE_SUPABASE_ANON_KEY=<Publishable 或 Anon Key>
```

`VITE_*` 和 `public/runtime-config.js` 的内容都会发送到浏览器，只能放公开配置。不得放入 service-role key、数据库密码、GitLab Token 或模型 API Key。

```bash
npm run dev
```

### 4. 配置并启动 Worker

`npm run worker:dev`（tsx）与 `npm run worker:start`（node）都**不会自动加载任何 .env 文件**，必须先把变量导出到进程环境；其中 `SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`、`WORKER_ID` 为必填（`worker/src/config.ts` 启动即校验，缺任何一个直接报错）。`.docker/worker.env` 仅供 docker compose 使用，本机直跑不要依赖它。

连接本地 Supabase 栈直跑：

```bash
export SUPABASE_URL=http://localhost:54321
export SUPABASE_SERVICE_ROLE_KEY=<supabase status 输出的 service role key>
export WORKER_ID=dev-local
npm run worker:dev
```

或把变量写进一个本地 env 文件，用 `set -a` 统一导入后构建运行：

```bash
set -a && . worker.local.env && set +a
npm run worker:build
npm run worker:start
```

完整变量说明见 [worker/OPERATIONS.md](worker/OPERATIONS.md)。容器部署使用（此时才需要复制 `.docker/worker.env`）：

```bash
cp .docker/worker.env.example .docker/worker.env
chmod 600 .docker/worker.env
docker compose -f docker-compose.worker.yml up -d --scale worker=4
```

> **注意：**Worker 启动后会领取待处理任务并消耗模型额度。只连接专用开发／测试环境，不要在未确认任务和预算时直接连接生产数据库。

### 5. 启动远程 MCP（可选）

```bash
cp mcp/code-review-mcp/.env.example mcp/code-review-mcp/.env
chmod 600 mcp/code-review-mcp/.env
npm run mcp:start
```

配置和安全模型见 [mcp/code-review-mcp/README.md](mcp/code-review-mcp/README.md)。

## 构建与验证

```bash
npm run lint                 # Oxlint
npm run web:typecheck        # 前端及前端测试类型检查
npm run worker:typecheck     # Worker 及 Worker 测试类型检查
npm test                     # 全部 Vitest 与 Harness manifest 校验
npm run mcp:test             # MCP 独立测试
npm run version:check -- <最终执行方案路径>  # 版本变更时检查展示同步

npm run build                # 前端生产构建
npm run build:selfhost       # 自部署前端构建
npm run worker:build         # Worker 构建到 dist-worker/
```

数据库回归测试需要独立的本地 Supabase 数据库，执行方法和安全约束见 [supabase/tests/README.md](supabase/tests/README.md)。不要用生产库运行清库、重置或回归脚本。

常用只读诊断命令：

```bash
npm run monitor:attempt -- --task <task_id> --format md
npm run monitor:trend -- --since 30d
npm run monitor:findings -- --since 7d
```

这些命令默认读取本地 Supabase；远端诊断需要显式参数和独立授权。

## 密钥与数据安全

- 前端只使用 Publishable／Anon Key；service-role key 仅注入 Worker 或受控诊断进程。
- 模型 API Key 通过管理员页面写入 Supabase Vault，不写入前端、Worker 长期 env、普通业务表或日志。
- GitLab 凭据、MCP 平台账号和调用令牌只放本地／部署环境文件；真实 env 文件由 `.gitignore` 排除。
- Session、需求附件、代码快照和运行事件都可能含敏感源码或业务信息，应按运维手册设置权限、加密、保留期和清理策略。
- `.dockerignore` 会排除真实 env、数据库备份、历史资料、本机生成物和参考检出，避免它们进入构建上下文。
- 历史文档中的测试 Excel 与截图可能包含真实业务或人员信息，只能在授权范围内保存和共享。

## 文档入口

- [Worker 运维手册](worker/OPERATIONS.md)
- [公司 Linux 发布说明](Linux发布说明.md)
- [自部署与统一发布](deploy/supabase-selfhost/README.md)
- [远程 MCP 配置](mcp/code-review-mcp/README.md)
- [Harness ACP 能力契约](worker/harness/code-review-acp/README.md)
- [数据库测试说明](supabase/tests/README.md)
- [模型管理 Edge Function](supabase/functions/admin-model-config/README.md)
- [Skill Bundle 管理 Edge Function](supabase/functions/skill-bundle-admin/README.md)
- [微信认证 Edge Function](supabase/functions/wechat-auth/README.md)

`需求开发评审一致性平台/` 下的版本文档用于追溯设计决策。若历史文档与当前代码、迁移或运维手册不一致，以当前实现为准。

## 封存前检查

1. 确认目标为授权的内部私有仓库，并检查协作者、令牌和 CI 变量的访问范围。
2. 执行 `git status --short`，逐项审阅变更；确认 `.env`、数据库备份、生成物和个人文件未被加入。
3. 执行 `git ls-files -ci --exclude-standard`，结果应为空；忽略规则不能替代对既有跟踪文件的清理。
4. 运行上述构建、测试、lint 和 `npm audit`，保留实际执行结果，不把历史文档中的通过记录当作本次验证。
5. **轮换所有曾经写入文档、聊天、日志或 Git 的真实密钥。**当前文件脱敏不会清除 Git 历史；若历史含真实秘密，封存时应使用干净历史的新仓库，或在明确授权下完成历史重写并复核全部引用。

## 分发与许可证

仓库根目录当前未声明开源许可证。未经权利人明确授权，不应公开分发本工程、历史业务资料或第三方 Skill 内容；内部封存也应保留各第三方组件原有的许可证和版权声明。

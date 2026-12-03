# FIRST-DEPLOY.md：首次全新自部署固化步骤

本文把**首次全新自部署**（Supabase 官方 compose 起栈、生成密钥、`.env` 准备、账号初始化）的完整步骤固化为当前文档，取代原先指向历史版本快照目录（`需求开发评审一致性平台/V1.48-内网自部署Supabase/`）的引用链。日常发布、Linky 地址修正、Edge Functions 缓存镜像重建等**非首次**操作仍以本目录 [README.md](README.md) 为准。

来源：V1.48 最终执行方案的 §6、§7、§9.B–E 与 §10.2 本机演练实测结论，叠加本目录现有模板与脚本。本文只写**配置文件位置和字段名，不含任何密钥明文**。

## 0. 前置条件

- 目标 Linux 服务器已确认：IP、发行版、CPU 架构、资源、部署权限、Docker Engine/Compose、内网 DNS 与证书、Linky/GitLab/模型连通性。
- **Docker Compose ≥ 2.24.4**（`docker-compose.crp.yml` 的 `ports: !override` 依赖它；版本不够时端口会合并而不是替换，数据库入口会照旧暴露）。先跑只读自检：

```bash
bash deploy/supabase-selfhost/scripts/preflight.sh
```

- 建议 Supabase 单独参考官方推荐 4 核 / 8 GB+ RAM / 80 GB+ SSD；与 Worker 同机时额外评估。

目录布局（公司 Linux 现行约定；V1.48 方案原文以 `/srv/crp` 为占位）：

```text
/home/deployer/crp/
  app/                 # 本项目代码（release 分支）
  supabase/           # 官方发行版 + .env（含密钥）+ functions + volumes
  web/                 # 前端运行时配置 runtime-config.js
  backups/             # 备份暂存，另复制到独立位置
```

秘密和数据位于服务器，不提交 Git；可复用模板在 `deploy/supabase-selfhost/`，只含占位值。

## 1. 官方发行版与密钥生成（起栈前）

锁定官方版本 `self-hosted/v0.8.2`，不要默认拉 `latest`；记录 `.supabase-version`：

```bash
cd /home/deployer/crp
git clone --depth 1 --filter=blob:none --sparse --branch self-hosted/v0.8.2 \
  https://github.com/supabase/supabase.git supabase-source
git -C supabase-source sparse-checkout set docker
mkdir supabase
cp -R supabase-source/docker/. supabase/
cd supabase
cp .env.example .env
sh utils/generate-keys.sh
sh utils/add-new-auth-keys.sh
```

两个密钥脚本会向 `.env` 写入 JWT/Vault/legacy key 等约 70 个键（`POSTGRES_PASSWORD`、`ANON_KEY`、`SERVICE_ROLE_KEY`、`JWT_SECRET`、`VAULT_ENC_KEY` 等），输出可能含秘密，不向聊天或提交日志转发。离线环境从公司仓库（KCR）或离线包准备相应镜像。

## 2. 合并非秘密 `.env` 与覆盖层，起栈

新实例 `.env` 的非秘密部分按模板 `deploy/supabase-selfhost/env/supabase.env.nonsecret.example` 合并，关键字段：

```dotenv
COMPOSE_PROJECT_NAME=crp-selfhost
COMPOSE_FILE=docker-compose.yml:docker-compose.crp.yml
SUPABASE_PUBLIC_URL=https://<公司实际 Supabase 域名>
API_EXTERNAL_URL=https://<公司实际 Supabase 域名>   # 是基址，不带 /auth/v1
SITE_URL=https://<公司实际平台前端域名>
ADDITIONAL_REDIRECT_URLS=
POOLER_TENANT_ID=crp-selfhost
POSTGRES_PORT=5432
POOLER_PROXY_PORT_TRANSACTION=6543
```

`docker-compose.crp.yml`（本目录覆盖层）做三件事：把 api-gw / supavisor / db 三个宿主机端口收到 `127.0.0.1`（54341 / 54342 / 54343）、给网关加别名 `crp-supabase-api`、把 `functions` 固定到公司缓存镜像。

起栈与验收：

```bash
sh run.sh start            # 或 docker compose up -d
docker compose ps          # 11 个服务应全部 healthy

# 健康检查必须带 apikey：Envoy 对 /auth/v1/* 统一要求 apikey，不带的话返回 401
ANON=$(grep '^ANON_KEY=' .env | cut -d= -f2-)
curl --fail -H "apikey: $ANON" http://127.0.0.1:54341/auth/v1/health

# 预期：/ 返回 401（Studio 的 basic auth）；/rest/v1/ 不带 key 返回 401
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:54341/
```

`docker compose config` 的完整输出会展开秘密，不得外传。

首次部署前执行 `cp repositories.config.example.json repositories.config.json`，编辑本地配置，再执行 `npm run repositories:apply`，
让 Worker、前端和数据库使用同一份仓库白名单。脚本会生成新的迁移和对应 SQL 自检。

发布脚本默认读取当前工作树的 `origin` 和 `release` 分支；其他 fork 或分支可用
`CRP_RELEASE_EXPECTED_ORIGIN`、`CRP_RELEASE_BRANCH` 覆盖。

## 3. 数据库迁移与 Edge Functions 文件

迁移用 `deploy/supabase-selfhost/scripts/apply-migrations.sh`（临时检出 GitLab `release` 的 `supabase/`，先 `--dry-run` 预览、`--apply` 执行；它会同步变更的 Function 目录、重启容器并测试两个必需函数）。若手动直连 pooler，注意两条实测结论：

- `POSTGRES_PASSWORD` 必须百分号编码再拼进 `--db-url`；
- 必须显式 `sslmode=disable`（自部署 pooler 不支持 TLS）：

```bash
PGPW='<.env 里的 POSTGRES_PASSWORD>'
ENC=$(node -e "process.stdout.write(encodeURIComponent(process.argv[1]))" "$PGPW")
export INTERNAL_DB_URL="postgresql://postgres.<POOLER_TENANT_ID>:${ENC}@127.0.0.1:54342/postgres?sslmode=disable"
```

不使用 `--include-seed`，不执行 `db reset`；`supabase/seed.sql` 是本地测试种子，不能复制其账号到正式环境。首次部署后核对 `supabase/migrations/` 全部迁移已应用（V1.48 本机演练实测 108 个迁移、PostgreSQL 17.6、`pgcrypto` 与 `supabase_vault` 就位；当前仓库迁移数以 `supabase/migrations/` 实际为准）。

## 4. Edge Functions：离线缓存镜像

受限网络中的 Linux 不需要在 Function 启动或首次调用时访问 `jsr.io`、`esm.sh`、npmjs。
构建与 Compose 必须通过同一个 `CRP_EDGE_RUNTIME_IMAGE` 指定包含标签的预热镜像：

```text
CRP_EDGE_RUNTIME_IMAGE=registry.example.com/your-team/supabase-edge-runtime:edge-runtime-v1.76.2-crp-r3
```

首次在 Linux 使用此镜像：

```bash
export CRP_EDGE_RUNTIME_IMAGE=registry.example.com/your-team/supabase-edge-runtime:edge-runtime-v1.76.2-crp-r3
cd /home/deployer/crp/supabase
docker compose pull functions
docker compose up -d --no-deps --force-recreate functions
docker compose ps functions
```

这只重建 Functions 容器，不执行数据库迁移，也不影响其他 Supabase 服务。新增 Function 或新增/升级远程依赖时才需要重建缓存镜像（见 [README.md](README.md) 的「离线 Edge Functions 镜像」一节）。Functions 运行时变量按 V1.48 方案 §7.4 配置并明确注入 functions 容器；不能通过关闭所有鉴权来处理不兼容。

## 5. 账号初始化

`DISABLE_SIGNUP=true` 时自助注册会被拒（实测 422）。预置账号用 service-role 走 `POST /auth/v1/admin/users`（带 `"email_confirm": true`），再由第一个账号调平台 `claim_initial_admin` 升为 ADMIN；触发器会为新账号建 `user_profile`，默认角色 REVIEWER。

- 管理员、普通用户、MCP 专用 REVIEWER 账号均用新随机密码，经安全渠道单独交付，不写入本文或仓库；
- MCP 系统账号（`crp-mcp-system@internal.invalid`）及调用凭证由 `deploy/supabase-selfhost/scripts/bootstrap-mcp.py` 在 `release.sh --apply` 时自动初始化（写入权限 0600 的本地文件；不重复创建、不覆盖既有自定义账号；service-role key 仅用于宿主机初始化进程，不进 MCP 配置）；
- 模型、模型密钥（经 `admin-model-config` 写入 Vault）、Git 身份、技能随后在平台内重新配置；不导入旧 Vault 密文。

## 6. Web / Worker / MCP 容器

CI 每个 release 只构建一个统一应用镜像；Linux 用同一镜像分别启动 Worker、Web 和 MCP。前端运行时配置文件（`/home/deployer/crp/web/runtime-config.js`，只读挂载进 Web 容器）只能写公开值：正式 Supabase HTTPS 地址与 `.env` 中的 `ANON_KEY`；绝不能放 service-role key、数据库密码、GitLab Token 或模型 API key。首次创建浏览器配置后用同一个 `CRP_APP_IMAGE` 部署：

```bash
mkdir -p /home/deployer/crp/web
cp deploy/supabase-selfhost/env/frontend.runtime-config.js.example \
  /home/deployer/crp/web/runtime-config.js
chmod 644 /home/deployer/crp/web/runtime-config.js
# 编辑该文件：填正式 Supabase HTTPS 地址与 .env 中的 ANON_KEY

export CRP_APP_IMAGE='mirrors.example.com/example/code-review-platform@sha256:<digest>'
export CRP_WEB_RUNTIME_CONFIG=/home/deployer/crp/web/runtime-config.js

docker compose -p crp-selfhost-web -f deploy/supabase-selfhost/docker-compose.web.yml up -d
WORKER_ENV_FILE=.docker/worker.selfhost.env \
  docker compose -p crp-selfhost-worker \
    -f docker-compose.worker.yml \
    -f deploy/supabase-selfhost/worker.override.yml \
    -f deploy/supabase-selfhost/worker.image.yml \
    up -d --no-build --scale worker=1
```

Worker 的 `.docker/worker.selfhost.env` 按 `deploy/supabase-selfhost/env/worker.selfhost.env.example` 填：`SUPABASE_URL=http://crp-supabase-api:8000`（容器经共享网络 `crp-selfhost-net` 访问网关别名，不要用 Mac 的 `host.docker.internal`）、`SUPABASE_SERVICE_ROLE_KEY` 及 GitLab/Linky 相关参数。首次自部署 1 副本；后续日常发布、排空与默认 4 副本并发 2 的编排见 [README.md](README.md)「日常发布」。

MCP：容器形态用 `docker-compose.mcp.yml`（仅回环暴露 8848，`.docker/mcp.selfhost.env` 按 `env/mcp.container.env.example` 填）；宿主机 systemd 形态用 `systemd/crp-mcp.service`（`EnvironmentFile` 读环境文件）。对外 Nginx `/mcp` 转发另行配置。

## 7. 首次部署验收与备份

- 公司浏览器能以 HTTPS 域名登录平台；深链接（`/batches/<id>/...`）可直接打开；文件签名下载为外部地址（不含内部主机名）。
- 普通账号不能越权；模型管理、文件上传下载、技能发布可用。
- Linux Worker 完成一条真实需求评审（会消耗模型额度，需在验收中安排），结果与代码证据落库可读。
- 备份与恢复验证一次（备份/恢复必须用 `supabase_admin`，自部署里 `postgres` 不是 superuser）：

```bash
sudo -u crp bash deploy/supabase-selfhost/scripts/backup.sh
# 把 /srv/crp/backups/<时间戳>/ 复制到独立位置（含密钥，按密钥对待）
bash deploy/supabase-selfhost/scripts/restore-verify.sh /srv/crp/backups/<时间戳>
```

- 服务器重启后全部服务能自行恢复（Docker Engine 自启动 + 容器 restart 策略 / MCP systemd）。

完整逐条验收清单见 V1.48 方案 §10.4；当前 Linux 的已执行状态以实际发布日志为准。

## 安全红线

- 所有密钥（`.env`、`worker.selfhost.env`、`mcp.selfhost.env`、`runtime-config.js` 中出现的）只存在于目标服务器，权限收紧，不提交 Git、不进镜像、不贴聊天。
- 浏览器和 MCP 客户端配置只拿公开值（anon key、域名、访问令牌）。
- 任何停止命令不得携带 `-v`；不执行 `db reset`；不对旧公网/本地开发数据操作。

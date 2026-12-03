# CodeReview Platform

### AI Code Review & Requirements Traceability with Multi-Agent Workflows

**[简体中文](README.md) | English**

**A self-hostable AI code review platform for requirement-to-code consistency analysis, exact-commit review, evidence-backed findings, and runtime observability.**

CodeReview Platform connects requirements, exact Commit snapshots, AI review, human confirmation, and operational monitoring in one traceable workflow. An independent Worker executes analysis jobs without exposing service-role credentials to the browser.

Built with **React, TypeScript, Vite, Supabase, DeepSeek Harness ACP, Git, and Model Context Protocol (MCP)**. It is designed for teams that need **automated code review, requirements traceability, multi-agent analysis, self-hosted LLM workflows, and auditable engineering evidence**.

> No open-source license is currently declared. Public visibility does not grant redistribution or commercial-use rights. See [License](#license).

## Contents

- [Why CodeReview Platform](#why-codereview-platform)
- [Features](#features)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Optional Integrations and Customization](#optional-integrations-and-customization)
- [Build and Verification](#build-and-verification)
- [Security and Data Boundaries](#security-and-data-boundaries)
- [FAQ](#faq)

## Why CodeReview Platform

- **Evidence-backed AI review**: findings are linked to requirements, code evidence, and exact Commits rather than unsupported suggestions.
- **Requirement-to-code traceability**: requirement content, attachments, and repository snapshots are frozen for reproducible review and reporting.
- **Multi-agent workflows**: DeepSeek Harness ACP orchestrates a root reviewer and research, implementation, and critic subagents.
- **Self-hosted and credential-aware**: Supabase can run locally or privately, model secrets are stored in Vault, and browsers never receive service-role keys.
- **Runtime observability**: inspect batches, Jobs, Tasks, Attempts, agent trees, tool calls, errors, and degradation reasons using factual events.
- **Extensible by design**: managed Skill Bundles, optional remote MCP, configurable repository catalogs, and an independent Worker.

## Features

| Feature | Description |
|---|---|
| Requirement-to-code consistency review | Freeze requirement content, attachments, and exact Commit snapshots; produce evidence-backed conclusions and exportable reports |
| Multi-agent AI Worker | Session recovery, budget controls, capability breakers, and explicit terminal states |
| Runtime monitoring | Factual events, agent trees, tool calls, timing, errors, and degradation reasons |
| Managed Skill Bundles | ZIP preflight, three-layer hash validation, immutable versions, and a shared Worker cache |
| Code Q&A | Search selected repositories at exact Commits while preserving evidence |
| Remote MCP | Optional Streamable HTTP integration using platform identities and controlled RPC |
| Accounts and permissions | Email accounts, administration, user management, and optional WeChat login/binding |

## Architecture

```text
React Browser
  ├─ Supabase Auth / Data API / Storage / Edge Functions
  ├─ Optional requirement-provider integration
  └─ Review, monitoring, skills, models, and user administration

Independent Worker
  ├─ Claim jobs and freeze exact Commit snapshots
  ├─ Execute the DeepSeek Harness ACP agent tree
  ├─ Persist resumable sessions on protected storage
  └─ Submit results through controlled RPC

Remote MCP (optional)
  └─ Use a publishable/anon key and platform user JWT; never expose service-role credentials
```

### Stack and Project Layout

- **Frontend**: React 19, TypeScript 6, Vite 8, Ant Design, TanStack Query
- **Backend**: Supabase Postgres, Auth, Storage, Edge Functions, Vault
- **Agent runtime**: Node.js 24+, DeepSeek Harness ACP
- **Validation**: Vitest, Oxlint, Docker Compose

| Path | Responsibility |
|---|---|
| `src/` | React pages, components, hooks, and frontend logic |
| `worker/` | Independent Worker, Harness plugins, tests, and operations guide |
| `supabase/` | Migrations, SQL regression tests, and Edge Functions |
| `mcp/code-review-mcp/` | Optional remote MCP service and tests |
| `deploy/supabase-selfhost/` | Advanced Linux self-hosting, release, backup, and recovery scripts |
| `scripts/` | Configuration generation, build verification, diagnostics, and operations helpers |

Exact dependency versions are pinned by the root and MCP `package-lock.json` files.

## Quick Start

The goal is a complete local deployment using your own Git repositories and model endpoint.

### 1. Prerequisites

| Dependency | Check command | Notes |
|---|---|---|
| Node.js ≥ 24 | `node --version` | Declared in `package.json` engines |
| npm | `npm --version` | Installs dependencies from lockfiles |
| Git | `git --version` | Required for exact Commit snapshots |
| ripgrep | `rg --version` | Required by Worker code search |
| Docker | `docker version` | Runs local Supabase or containerized Workers |
| Supabase CLI | `supabase --version` | The documented local flow has been verified with **2.117.0**; review command behavior before using another major version |

### 2. Install Dependencies

```bash
npm ci
npm --prefix mcp/code-review-mcp ci
```

Install both workspaces from their own lockfiles. Do not hide dependency errors with `--force`.

### 3. Configure Your Repositories

Copy the public placeholder template to create a local configuration:

```bash
cp repositories.config.example.json repositories.config.json
```

Edit `repositories.config.json`:

```json
{
  "gitBaseUrl": "https://git.example.com",
  "repositories": [
    { "name": "sample-app", "project": "your-group/your-repository" }
  ]
}
```

- `gitBaseUrl`: the HTTP(S) origin of your Git service, without a path, credentials, or token.
- `name`: a unique lowercase platform identifier used in directories, snapshots, and database records.
- `project`: the full project path on the Git service; do not append `.git`.
- Available review branches are currently `feature_dev`, `feature_sit`, and `release`, with `release` as the default. Prepare at least one of them in each target repository.

Generate a consistent Worker, frontend, and database catalog:

```bash
npm run repositories:apply
```

This command:

1. Updates only explicitly marked generated areas in the Worker and frontend.
2. Uses the Supabase CLI to create a new timestamped migration instead of modifying historical migrations.
3. Generates a matching SQL self-test for repository names, project paths, and database constraints.

Run it before the first local start. For an existing environment, apply the generated migration through the normal migration process. Never reset an existing business database merely to apply this configuration.

### 4. Start Local Supabase

```bash
supabase start
```

The first start applies all migrations and `supabase/seed.sql`, creating a local-only administrator:

- Email: `admin@local.test`
- Password: `Admin123456`

Use this account only for local development. To deliberately recreate the local database, run:

```bash
supabase db reset --local
```

The default local API URL is `http://localhost:54321`. Display the current URL and keys with:

```bash
supabase status -o env
```

Never use local default keys in production or expose the development stack directly to a public network.

### 5. Configure the Browser

```bash
cp .env.example .env.local
```

Set at least:

```dotenv
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=<Publishable or Anon Key>
```

`VITE_*` values and `public/runtime-config.js` are sent to browsers. Never place service-role keys, database passwords, Git tokens, or model API keys in them.

### 6. Configure and Start the Worker

Copy the local template:

```bash
cp worker.local.env.example worker.local.env
```

Fill `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The template stores locks, sessions, and caches under the project-local `.worker/` directory, so system-level `/workspace` permissions are not required.

```bash
set -a && . worker.local.env && set +a
npm run worker:dev
```

Neither `worker:dev` nor `worker:start` automatically loads env files; export them first. For a production build:

```bash
npm run worker:build
npm run worker:start
```

> A running Worker can claim pending jobs and consume model credits. Connect only to a dedicated development/test environment unless task volume and budget have been reviewed.

For a containerized Worker, use the separate Docker template:

```bash
cp .docker/worker.env.example .docker/worker.env
chmod 600 .docker/worker.env
docker compose -f docker-compose.worker.yml up -d --scale worker=4
```

See [worker/OPERATIONS.md](worker/OPERATIONS.md) for the full configuration reference.

### 7. Start the Frontend

```bash
npm run dev
```

Open `http://localhost:5173` and sign in with the local administrator. Before running AI review, add a working model endpoint and API key through the administration UI. The project does not include a hosted model or free model credits.

## Configuration

| File | Purpose | Safe to publish? |
|---|---|---|
| `repositories.config.example.json` | Placeholder repository configuration template | Yes |
| `repositories.config.json` | Local Git origin, repository identifiers, and project paths | The real file is ignored |
| `.env.local` | Public browser Supabase configuration | The real file is ignored |
| `worker.local.env` | Local Worker secrets and writable directories | The real file is ignored |
| `.docker/worker.env` | Container Worker credentials and runtime options | The real file is ignored |
| `mcp/code-review-mcp/.env` | Optional MCP account and caller credentials | The real file is ignored |
| `public/runtime-config.js` | Public runtime settings for self-hosted browsers | Never include secrets |

Advanced Linux release scripts read the current worktree's `origin` and the `release` branch by default. Override them for a fork or another branch with `CRP_RELEASE_EXPECTED_ORIGIN` and `CRP_RELEASE_BRANCH`. Specify the application image with `--image`; the original project's image registry is not required.

For restricted networks, the Edge Functions pre-warming build and Compose deployment share the same full `CRP_EDGE_RUNTIME_IMAGE` value, including its tag. The image must actually be built with the current Function dependencies; an unconfigured placeholder is not a working offline image.

## Optional Integrations and Customization

### User Stories and Requirement Systems

The core review workflow does not require a particular requirement-management service. Existing manual/file import paths can be used for an independent deployment. Linky live queries, freezing, and MCP verification are one existing upstream implementation.

Integrating another user-story, requirement-management, or project-management system requires custom development against that system's API. When no provider is configured, related synchronization remains disabled and no request is sent to a placeholder address.

### Git Hosting Enhancements

The fixed repository catalog and HTTP(S) cloning form the core boundary. MR metadata and identity-discovery enhancements currently use GitLab APIs. Another hosting platform requires an API adapter; changing a UI label does not make it compatible.

### WeChat Login

WeChat login requires your own Open Platform application, callback URLs, and credentials. Leave `VITE_WECHAT_LOGIN_ENABLED=false` when it is not configured; email account flows remain available.

### Remote MCP

```bash
cp mcp/code-review-mcp/.env.example mcp/code-review-mcp/.env
chmod 600 mcp/code-review-mcp/.env
npm run mcp:start
```

See [mcp/code-review-mcp/README.md](mcp/code-review-mcp/README.md).

## Build and Verification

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

Database regression tests require an isolated local Supabase database. See [supabase/tests/README.md](supabase/tests/README.md) for execution and safety constraints. Never run cleanup, reset, or regression scripts against production.

Read-only diagnostics:

```bash
npm run monitor:attempt -- --task <task_id> --format md
npm run monitor:trend -- --since 30d
npm run monitor:findings -- --since 7d
```

Additional references:

- [Worker operations](worker/OPERATIONS.md)
- [Self-hosting and release](deploy/supabase-selfhost/README.md)
- [Harness ACP capability contract](worker/harness/code-review-acp/README.md)
- [Model administration Edge Function](supabase/functions/admin-model-config/README.md)
- [Skill Bundle administration Edge Function](supabase/functions/skill-bundle-admin/README.md)
- [WeChat authentication Edge Function](supabase/functions/wechat-auth/README.md)

## Security and Data Boundaries

- Browsers use only Publishable/Anon Keys; service-role keys are restricted to the Worker or controlled diagnostic processes.
- Model API keys are written to Supabase Vault through the administration UI, not frontend code, ordinary business tables, or logs.
- Git credentials, MCP accounts, and caller tokens belong in local/deployment environment files.
- Sessions, requirement attachments, code snapshots, and runtime events may contain sensitive source or business data. Configure access control, encryption, retention, and cleanup accordingly.
- Test spreadsheets, screenshots, and sample documents must contain fictional data only.

## FAQ

### Can I start without a model service?

Yes. You can start the platform, sign in, and use features that do not invoke a model. AI review and code Q&A require your own working model endpoint and credentials.

### Is Linky required?

No. Linky is an optional upstream integration. Existing manual/file import paths remain available for independent deployments. Other requirement systems require custom adapters.

### Why does repository configuration generate a migration?

The Worker and database jointly enforce the reviewable repository catalog. Generating a migration prevents one side from changing without the other, which would otherwise cause snapshot-count or project-path failures during review. The configuration command does not modify code outside marked generated areas.

### Can the local Supabase stack be exposed publicly?

It is not recommended. Local default keys, Studio, Mailpit, and diagnostic services are for development only. A public deployment needs independent credentials, access control, TLS, and a reviewed self-hosting topology.

## Public Release Checklist

1. Check current files and Git history for real business material, personal information, internal addresses, or credentials.
2. Run `git ls-files -ci --exclude-standard`; the result should be empty. Ignore rules do not replace cleanup of already tracked files.
3. Install, test, build, and start from a fresh copy without relying on an existing `node_modules`.
4. Rotate any real credentials that were previously exposed. Current-file redaction does not clean old commits, forks, tags, or downloaded copies.
5. Confirm distribution rights for third-party components and the project itself.

## License

No open-source license is currently declared. Do not redistribute the project or third-party Skill content without explicit authorization from the rights holders. Preserve the original license and copyright notices of third-party components when redistribution is authorized.

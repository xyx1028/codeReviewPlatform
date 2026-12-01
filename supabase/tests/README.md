# supabase/tests

数据库最终态回归测试（纯 SQL，不依赖 pgTAP）。这些脚本面向全部迁移应用完成后的最终 schema，而不是各迁移刚落地时的历史中间态。当前 `supabase/migrations/` 共有 111 个迁移：编号系列（`0001`..`0041`）41 个，加时间戳系列 70 个，最新迁移为 `20261020075636_admin_reset_user_password.sql`。`supabase/tests/` 共有 71 个 `*_test.sql`：`0019` 按历史排除规则跳过（见下），`20261004182525_acceptance_review_crlf_test.sql` 绑定 V1.43 迁移会话执行（见下），面向最终 schema 独立执行的是其余 69 个。

## 测试文件

编号系列：

- `0010_ai_automation_mvp_test.sql`：最终 schema 下 AI 自动化基础链路——模型快照、ACP 建单、准备、四仓快照、canonical task claim、claim token 与密钥读取。
- `0017_agent_execution_engine_test.sql`：claim-token/attempt fencing，Agent commit、fail、retry、finalize 及正式结果落库。
- `0018_execution_engine_admin_actor_test.sql`：删除执行方式切换入口后，`admin_get_model_secret_id` 的显式 actor、无 JWT service-role 调用和角色权限。
- `0019_single_harness_execution_test.sql`：**历史文件，已不在常规执行清单内，不要修改它。**
  它写在 `0031` 之前，用裸 `insert into public.analysis_job (...)`（不带
  `capability_policy_snapshot`）造 fixture；`0031` 给该表加了
  `freeze_v4_job_manifest_and_policy_hash` 这个 `before insert` 触发器后，这种造法会以
  `V4_CAPABILITY_POLICY_MISSING` 中止。文件保持原样作为当时那一版契约的记录，它覆盖的
  最终态断言由 `0031_manifest_freeze_and_worker_overview_test.sql` 用 0031 之后仍然成立的
  fixture 方式重新覆盖。
- `0020_remove_model_provider_test.sql`：最终模型表无 provider/engine/prompt，provider-free create/update 签名、显式 actor 权限、快照字段和默认请求预算 `120`。
- `0027_v4_harness_all_capabilities_test.sql`：V4 全能力默认开启契约——`policy_version = 4` 任务领取、能力 policy 默认全开、Agent Tree 新表（`analysis_agent_node`/`analysis_tool_audit`/`analysis_permission_decision`/`analysis_session_checkpoint`/`analysis_artifact`）的约束与 RLS、Session checkpoint 只存 locator/hash 不存原文；`0028`、`0029` 的相关契约也在此断言。
- `0031_manifest_freeze_and_worker_overview_test.sql`：`0031` 的冻结契约——缺 `capability_policy_snapshot` 的插入 fail closed、冻结后 manifest/policy hash/`execution_engine` 不可变、claim 创建的 run 继承 Job 冻结的 policy hash，并接续覆盖 `0019` 中与 fixture 造法无关的最终态断言与 Worker 三阶段总览。
- `0032_analysis_runtime_monitoring_test.sql`：V1.5 真实运行监控台契约——事件表幂等、Job/Task 分层 fencing、payload allowlist、活动投影单调与 correlation 配对、`analysis_agent_run_rollup` 归因等式、诊断 RPC 权限与 DTO 敏感键名扫描、单页上限与跨运行趋势可用性。
- `0037_admin_configurable_v4_capability_policy_test.sql`：ADMIN 可配置资源限额、权限、审计与 frozen Job 不变回归。

时间戳系列（与同名迁移对应）：

- `20260917030000_model_connectivity_test_queue_test.sql`：V1.7 模型连接测试队列的权限、fencing、密钥读取与安全投影契约。
- `20260917100000_managed_dsh_skill_bundles_test.sql`：V1.6 受管 DSH Skill Bundle 契约——发布后对象与 version 行不可覆盖、新 Job 冻结全部已发布 Bundle 的 locator/hash/manifest、三层 hash 与 TypeScript 侧逐字一致、超目录上限 fail closed。
- `20260917130000_model_network_access_mode_test.sql`：V1.7 阶段二 `network_access_mode`（DIRECT/HOST_PROXY、随 Job 冻结进 `model_snapshot`、审计逐字段 diff）契约。
- `20260917142829_review_skill_delete_test.sql`：删除技能的契约，以拒绝路径为主——非管理员不能删、不存在的技能返回 `SKILL_NOT_FOUND`、草稿可删、被引用的按语义拒绝。
- `20260917143802_configurable_skill_catalog_limits_test.sql`：V1.8 技能目录容量上限平台级可配置契约（出厂默认、`skill_bundle_limits()` 读配置表、`admin_update_skill_catalog_limits` 区间校验）。
- `20260917143803_fix_run_rollup_null_events_reported_test.sql`：`compute_analysis_run_rollup` 的零行 `SELECT INTO` 不得把 NOT NULL 列写成 NULL（否则 rollup 永久卡死）。
- `20260917143805_reclaim_requires_two_stale_heartbeats_test.sql`：`reclaim_stale_story_task_leases` 必须两条心跳同时陈旧才接管在途 attempt。
- `20260917143806_session_resume_across_attempts_test.sql`：V1.9 Session 续跑真正可用——checkpoint 前缀 + 跨 attempt 恢复候选不为空。
- `20260917143807_resume_cross_attempt_opt_in_test.sql`：跨 attempt 恢复必须显式 opt-in（V1.9 混跑保护，防止旧 Worker 被历史 checkpoint 毒死）。
- `20260917143808_freeze_parallel_task_ceiling_test.sql`：V1.9.1 并发闸门 = least(Job 冻结上限, 实时闸门)。
- `20260917143809_trend_model_latency_per_request_test.sql`：V1.9.1 趋势报表的"每次模型请求"口径（单请求延迟可见）。
- `20260918050615_admin_delete_user_test.sql`：V1.10 管理员删除用户——不级联删业务历史、稳定错误码、审计保留。
- `20260919063330_story_commit_attribution_foundation_test.sql`：V1.11 需求提交归属数据库基础层回归。
- `20260919072610_story_commit_attribution_integration_test.sql`：V1.11 需求提交归属主链集成回归。
- `20260919074759_story_commit_attribution_worker_contract_test.sql`：V1.11 Worker 与数据库的最终契约回归。
- `20260919075449_v4_harness_manifest_r3_test.sql`：V1.11 正式模型工具所需 Harness manifest 与数据库 RPC 契约。
- `20260919084211_gitlab_mr_enrichment_test.sql`：MR enrichment RPC 只授予 service-role、`analysis_repository_merge_request` 快照表的写入权限与"不可用状态不伪造空 MR 事实"。（推断）
- `20260919085502_trusted_attribution_rule_simulation_test.sql`：V1.11 归属规则可信数据库安全契约模拟回归。
- `20260919090402_attribution_rule_draft_save_contract_test.sql`：V1.11 归属规则草稿保存白名单收敛。
- `20260919095911_attempt_scope_security_and_manifest_replay_test.sql`：V1.11 终审独立性的关键数据库回归（attempt 范围安全与 manifest 重放）。
- `20260919100930_scope_identity_rpc_contract_test.sql`：scope 身份 RPC（邮箱发现入队、领取与候选管理）的契约与权限。（推断）
- `20260919133549_git_identity_admin_entry_test.sql`：管理员维护 Git 身份入口 RPC 的权限与脱敏返回。（推断）
- `20260920022754_self_service_git_identity_test.sql`：`upsert_my_git_identity_from_email` 的业务语义（只写 UNVERIFIED、越权拒绝、乐观锁、停用保留历史）；权限面由 `20260920045313` 的迁移测试覆盖。
- `20260920023955_append_only_audit_actor_nullify_test.sql`：审计表 append-only——直接 UPDATE 与改指向 actor 均被 `APPEND_ONLY_RECORD_IMMUTABLE` 拒绝。（推断）
- `20260920032058_git_email_discovery_from_gitlab_username_test.sql`：从 GitLab 用户名发起邮箱发现——用户名校验返回稳定错误码、入队幂等。（推断）
- `20260920045313_git_email_manual_entry_revoked_test.sql`：手输邮箱路径对普通成员已在权限层面关闭（不是靠前端隐藏）。
- `20260920051006_self_service_developer_profile_rename_test.sql`：成员自助改名——身份行缺失返回 `DEVELOPER_IDENTITY_NOT_FOUND`、显示名单一来源；该函数自 `20260920052256` 起仅 service-role 可调。
- `20260920052256_identity_name_single_source_test.sql`：身份姓名单一来源——profile 显示名与 developer_identity 一致。
- `20260920053820_self_service_git_identity_edit_delete_test.sql`：自助 Git 身份编辑与删除——未进分析快照的可真删、已被 Job 冻结的只能停用。（推断）
- `20260920060736_author_alias_normalization_trigger_test.sql`：`author_name_aliases` 触发器规范化——去空白、丢空串、去重。（推断）
- `20260920061119_author_alias_empty_array_not_null_test.sql`：清空别名时写入空数组而非 NULL 的约束。（推断）
- `20260921021837_git_email_candidate_commit_attribution_test.sql`：V1.13.1 候选归属依据（`match_reason`）与剔除数（`excluded_candidate_count`）。
- `20260922130617_analysis_job_cancel_and_batch_delete_test.sql`：V1.15 Job 级停止 + 批次删除。
- `20260923045903_runtime_monitoring_story_commit_tool_names_test.sql`：V1.11 四个 Story 提交工具进入运行监控词表，`tool_name` 不再被 payload 函数静默丢弃。
- `20260923085908_git_identity_plaintext_email_test.sql`：Git 身份明文邮箱——约束只放行规范化邮箱、触发器按指纹补明文、显式写入不被覆盖、读取口带 `author_email` 且指纹仍是唯一匹配键。
- `20260924034553_skill_ai_optimization_model_and_diff_test.sql`：V1.19 技能 AI 优化两个迁移的契约——建表、基础 RPC、模型快照/证据与 diff 取数。
- `20260924050153_skill_ai_optimization_full_bundle_test.sql`：V1.19 第三段契约——证据里的任务批次身份、模型重写次数、diff 取数的脚本标记。
- `20260924051800_linky_story_direct_import_test.sql`：V1.20 `review_story` 的结构化列、需求附件表、Storage 策略、需求上下文（含 Excel 回退）。
- `20260924061500_linky_live_board_and_batch_import_test.sql`：V1.20 批次导入单的权限、fencing、逐条提交与批次状态推进。
- `20260924064449_reviewed_repository_whitelist_add_kwork_server_test.sql`：受评审仓库白名单扩到 5 个之后的数据库契约。
- `20260924080010_linky_import_allow_title_only_test.sql`：只有标题的需求也允许导入——正文空落 null、附件形状非法只丢弃附件行、编号与单据两道门禁保留。
- `20260924082700_story_requirement_context_full_fields_test.sql`：V1.21 需求全量上下文冻结函数——LINKY 全部需求字段进 `requirement_context`、`source_fields` 按来源分流。
- `20260924095026_skill_ai_optimization_require_review_results_test.sql`：V1.22 技能 AI 优化证据门禁——被引用 Job 必须产出过 `ai_review_result`。
- `20260924102123_skill_ai_optimization_output_budget_test.sql`：V1.22b 模型输出上限随请求冻结（`max_output_tokens` 与 Worker 发送值一致）。
- `20260924104500_code_qa_conversation_test.sql`：V1.23 产品代码问答——会话归属、同一会话单轮在飞、`commit_sha` 只冻结一次等门禁与队列语义。
- `20260924111603_code_qa_skill_catalog_test.sql`：V1.23b 技能状态过滤修正 + Worker 侧当前技能目录通道。
- `20260924113303_code_qa_model_selection_test.sql`：V1.23c 问答模型选型改为"平台实际在跑的那个"。
- `20260924120657_code_qa_multi_repository_test.sql`：V1.23d 一个会话挂多个仓库——去重、排序、非法集合拒绝、逐仓冻结 commit。
- `20260925022240_admin_manual_email_confirmation_test.sql`：V1.24 管理员手动确认待验证邮箱。
- `20260925022517_fix_admin_manual_email_confirmation_test.sql`：回归 `admin_confirm_user_email` 的 UPDATE 限定 `auth.users.id`，不与 OUT 列 `id` 冲突。
- `20260926010207_code_qa_conversation_model_selection_test.sql`：代码问答会话级模型选择契约（V1.27）。（推断）
- `20260926070711_code_qa_conversation_pinning_test.sql`：代码问答会话置顶契约（V1.30）。（推断）
- `20260927045147_linky_import_auto_enqueue_analysis_test.sql`：Linky 导入后自动入队分析任务（含分析前需求冻结）的契约（V1.31）。（推断）
- `20260927102351_retry_failed_linky_analysis_import_test.sql`：失败的需求准备/导入重试契约（V1.32）。（推断）
- `20260927114745_code_evidence_short_summary_test.sql`：代码证据短概述的列与函数来源契约（V1.34）。（推断）
- `20260927144815_analysis_detail_structured_items_test.sql`：分析详情结构化条目（`implemented_content` 等数组列及其校验）契约（V1.36）。（推断）
- `20260927145201_fix_analysis_detail_items_validator_test.sql`：分析详情条目校验器修正的回归。（推断）
- `20261004182525_acceptance_review_crlf_test.sql`：V1.43 迁移伴生验证——`patch_review_function` 处理 CRLF 与缺失锚点防护。**必须在应用 `20261004182525` 迁移的同一个 psql 会话中紧随执行**（迁移安装的 `pg_temp.patch_review_function` 只存在于那个会话），因此不在下文的最终态独立执行循环里。
- `20261004182525_acceptance_review_workflow_test.sql`：V1.43 验收评审工作流（验收点建单、领取与结果落库）契约。（推断）
- `20261020045257_allow_duplicate_week_code_test.sql`：允许 `week_code` 重复——唯一约束改为非唯一索引的契约。（推断）
- `20261020052658_batch_list_workspace_names_test.sql`：批次列表返回项目组名（已冻结、仅导入单、无项目组、跨组四类场景）。（推断）
- `20261020075636_admin_reset_user_password_test.sql`：V1.65 管理员代重置用户密码。

带「推断」标注的条目：测试文件自身没有用途注释，用途按同名迁移与断言体推断。
测试文件名沿用对应迁移编号/时间戳，属于迁移历史标识，不表示当前存在多种执行方式。
历史测试文件一旦落库就不再修改：schema 演进使某个历史 fixture 造法失效时，新增测试文件承接它的最终态断言，并在上面标注被谁接续。

每个文件均满足（`20261004182525_acceptance_review_crlf_test.sql` 例外见其条目）：

- 自带 `\set ON_ERROR_STOP on`，任一断言失败立即终止；
- 单个 `BEGIN ... ROLLBACK`，正常结束不留下测试数据；
- 使用独立固定 UUID/周次命名空间；
- 通过 `pg_temp.assert*` 与异常子事务断言，不需要 pgTAP；
- 成功时的输出标记形式**不统一**：一部分以 `select 'ALL_..._PASSED'` 输出、一部分用 `raise notice`、还有相当数量静默结束；失败判定以 psql `ON_ERROR_STOP` 的退出码为准，不要依赖成功标记文本。

## 本地执行

前置条件：本地 Supabase 已启动；使用库属主（通常 `postgres`）连接，因为测试会写 `auth.users`、检查 catalog，并用 `SET LOCAL ROLE` 探测 `authenticated` / `service_role` 权限。

重建本地数据库：

```bash
supabase db reset --no-seed
```

预期迁移为编号系列 `0001`..`0041` 加时间戳系列共 111 个，顺序执行到最新的 `20261020075636_admin_reset_user_password.sql`。不要对 linked/远端项目执行 reset、push 或测试脚本，也不要为了测试停止本地 Supabase。

### 方式一：宿主机 `psql`

```bash
export TEST_DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres'

for t in supabase/tests/*_test.sql
do
  case "$t" in
    # 0019 是历史文件：0031 的触发器使其裸 insert fixture 失效，见上文说明。
    supabase/tests/0019_single_harness_execution_test.sql) continue ;;
    # CRLF 伴生验证依赖 V1.43 迁移会话内的 pg_temp helper，无法在最终态独立执行。
    supabase/tests/20261004182525_acceptance_review_crlf_test.sql) continue ;;
  esac
  psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$t" || exit 1
done
```

循环覆盖其余 69 个测试文件（71 个减去 0019 与 CRLF 伴生文件）。任一文件断言失败时 psql 以非零退出码结束，`|| exit 1` 使循环立即中止。

若本地端口或密码不同，以 `supabase status` 显示的本地数据库连接信息为准。

### 方式二：本地 Supabase 数据库容器

macOS 未安装 `psql` 时可直接使用本地数据库容器：

```bash
for t in supabase/tests/*_test.sql
do
  case "$t" in
    # 0019 是历史文件：0031 的触发器使其裸 insert fixture 失效，见上文说明。
    supabase/tests/0019_single_harness_execution_test.sql) continue ;;
    # CRLF 伴生验证依赖 V1.43 迁移会话内的 pg_temp helper，无法在最终态独立执行。
    supabase/tests/20261004182525_acceptance_review_crlf_test.sql) continue ;;
  esac
  docker exec -i supabase_db_codeReviewPlatform \
    psql -v ON_ERROR_STOP=1 -U postgres -d postgres < "$t" || exit 1
done
```

若项目目录名不同，先通过 `docker ps --format '{{.Names}}'` 确认实际 `supabase_db_*` 容器名。

### 成功判定

各测试的成功标记形式不统一（`select 'ALL_..._PASSED'`、`raise notice` 或静默结束），所以**不要**用固定的一份"预期成功标记清单"核对；统一以 `-v ON_ERROR_STOP=1` 下 psql 的退出码为准——循环跑完零退出即全部通过。

`0019_single_harness_execution_test.sql` 不在执行清单里：见上文「测试文件」一节的说明。
`20261004182525_acceptance_review_crlf_test.sql` 只在应用 V1.43 迁移的同一会话中执行，属一次性伴生验证，不进入日常回归。
历史测试文件与历史迁移一样不修改；契约变化通过新增测试文件承接。

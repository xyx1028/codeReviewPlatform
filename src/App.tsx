import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SidebarPageTitle } from './components/SidebarPageTitle'
import { PRODUCT_VERSION } from './lib/product-version'
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  BookOutlined,
  CloudServerOutlined,
  ClusterOutlined,
  DownloadOutlined,
  FileSearchOutlined,
  HistoryOutlined,
  MenuOutlined,
  CloseOutlined,
  RadarChartOutlined,
  SlidersOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import type { Session } from '@supabase/supabase-js'
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Layout,
  List,
  Menu,
  Modal,
  Popover,
  Popconfirm,
  Progress,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Upload,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { LinkyStoryPicker } from './components/linky/LinkyStoryPicker'
import { groupImportFailures } from './components/linky/import-failures'
// V1.69：评审报告下载复用 V1.20 已经写好并测过的「全选当前筛选结果」三态逻辑。
import { selectAllState, toggleSelectAllFiltered } from './components/linky/story-selection'
import {
  buildReportMeta,
  buildReviewReports,
  downloadReviewReportsZip,
  reportScopeLabel,
} from './lib/review-report'
// V1.71：完成度的唯一口径，列表 / 详情 / 报告三处共用。
import {
  acceptanceCompleteness,
  completenessBand,
  completenessBandOptions,
  completenessTagColor,
  completenessTone,
  completenessTooltip,
  type AcceptanceCompleteness,
} from './lib/acceptance-completeness'
import { StoryBoardPage } from './pages/StoryBoardPage'
// V1.23：产品代码问答首页。default export（页面内部自成一体，没有对外的子组件）。
import CodeQaPage from './pages/CodeQaPage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adminDeleteUser,
  adminGetUserDeletionImpact,
  adminListUsers,
  adminUpdateUserRole,
  adminConfirmUserEmail,
  adminResetUserPassword,
  adminCreateModelConfig,
  adminDeleteModelConfig,
  adminListModelConfigs,
  adminSetModelEnabled,
  enqueueModelConnectivityTest,
  getModelConnectivityTest,
  adminUpdateModelConfig,
  attributionRulesApi,
  AuthActionError,
  claimInitialAdmin,
  completeBatch,
  consumeWechatAuthError,
  confirmAiResultImport,
  describeLinkyError,
  getLatestLinkyBatchImport,
  requestLinkyBatchImportForAnalysis,
  retryLinkyBatchImportForAnalysis,
  listReviewStoryAttachments,
  createBatch,
  deleteBatch,
  enqueueAnalysisJob,
  getBatch,
  findImportFileByHash,
  getBatchWorkspace,
  getLatestAnalysisJob,
  getMyProfile,
  getSession,
  listAiImports,
  listAnalysisStoryTasks,
  listBatches,
  listEnabledModelConfigs,
  listModelDisplayNames,
  listOperationLogs,
  listRepositorySnapshots,
  listStories,
  onAuthChange,
  reopenBatch,
  requestJobCancel,
  retryAnalysisJob,
  saveHumanReview,
  setBatchDefaultBranch,
  setBatchModel,
  resendSignUpEmail,
  requestPasswordReset,
  completePasswordReset,
  PasswordResetSignOutError,
  clearLocalAuthSession,
  signIn,
  signOut,
  signUp,
  startWechatSignIn,
  uploadBatchFile,
  wechatLoginEnabled,
} from './lib/api'
import type { CreateBatchInput, ModelConfigInput } from './lib/api'
import {
  clearRecoveryFlow,
  getRecoveryLanding,
  isRecoveryFlow,
  RESET_PASSWORD_PATH,
} from './lib/password-recovery'
import {
  describeAdminPasswordResetError,
  generateTemporaryPassword,
  validateTemporaryPassword,
} from './lib/admin-password-reset'
import type { LinkyBatchImportRequest } from './types'
import { downloadAiTemplate, parseAiWorkbook, templateVersion } from './lib/excel'
import { parseBaselineCommit } from './lib/baseline'
import { hashFile } from './lib/hash'
import {
  clearPendingLinkyAnalysisSelection,
  getPendingLinkyAnalysisSelection,
  setPendingLinkyAnalysisSelection,
} from './lib/linky-analysis-selection'
import { aiVerdictLabels, aiVerdictOptions, analysisJobStatusLabels, batchStatusLabels, humanReviewLabels, humanReviewOptions, resolveAnalysisError, storyTaskStatusLabels } from './lib/labels'
import { buildUserDeletionView, describeUserDeletionError } from './lib/user-deletion'
import { aiFillPrompt } from './lib/prompt'
import { AcceptanceReviewCard } from './components/AcceptanceReviewCard'
import { WorkerManagementPage } from './pages/WorkerManagementPage'
import { RuntimeMonitoringPage } from './pages/RuntimeMonitoringPage'
import { AgentRunDetailPage } from './pages/AgentRunDetailPage'
import { HarnessPolicyPage } from './pages/HarnessPolicyPage'
import { SkillManagementPage } from './pages/SkillManagementPage'
import { AttributionRuleManagementPage } from './pages/AttributionRuleManagementPage'
import { GitIdentityManagementPage } from './pages/GitIdentityManagementPage'
import { ProfilePage } from './pages/ProfilePage'
import { supabaseConfigured } from './lib/supabase'
import {
  buildWorkspaceFilters,
  matchesWorkspaceFilter,
  normalizeWorkspaceNames,
} from './components/batches/workspace-column'
import type {
  AdminUserListItem,
  AdminPasswordResetResult,
  AiImportRecord,
  AiModelConfigSummary,
  ModelConnectivityTest,
  ModelNetworkAccessMode,
  AiReviewResult,
  AiVerdict,
  AnalysisJob,
  AnalysisRepositorySnapshot,
  AnalysisStoryTaskWithStory,
  BaselineCommit,
  BatchOperationLogWithBatch,
  BatchStatus,
  BatchWorkspace,
  DefaultBranch,
  HumanReviewResult,
  ReviewBatch,
  ReviewBatchListItem,
  ReviewStory,
  UserRole,
  ValidationIssue,
} from './types'
import './App.css'

const { Content, Sider } = Layout
const { Title, Text, Paragraph } = Typography

const APP_SIDER_WIDTH = 264

type AiResultMode = 'auto' | 'manual'

/**
 * 两种 AI 结果来源的文案集中放在这里，供尚未锁定结果时的处理方式选择器复用。
 */
const AI_RESULT_MODES: Record<AiResultMode, { title: string; description: string; steps: string }> = {
  auto: {
    title: '自动 AI 分析',
    description: '平台自动准备代码、检索需求并生成分析结果',
    steps: '冻结代码快照 → 逐需求 Agent 审核 → 结论写回批次',
  },
  manual: {
    title: '人工手动 AI 分析',
    description: '下载模板交给外部 AI 填写，再上传校验并导入',
    steps: '下载模板 → 外部 AI 填写 → 上传校验 → 确认导入',
  },
}

const AI_RESULT_MODE_LIST = (Object.keys(AI_RESULT_MODES) as AiResultMode[]).map((value) => ({
  value,
  ...AI_RESULT_MODES[value],
}))

const defaultBranchOptions: { value: DefaultBranch; label: DefaultBranch }[] = [
  { value: 'feature_dev', label: 'feature_dev' },
  { value: 'feature_sit', label: 'feature_sit' },
  { value: 'release', label: 'release' },
]

function isSupportedDefaultBranch(branch: string | null): branch is DefaultBranch {
  return branch === 'feature_dev' || branch === 'feature_sit' || branch === 'release'
}

// 发布周期：年/月/日三个下拉拼接为 YYYYMMDD（例如 20260918）
type WeekCodeParts = { year?: number; month?: number; day?: number }

type CreateBatchFormValues = Omit<CreateBatchInput, 'week_code'> & { week_code_parts?: WeekCodeParts }

const WEEK_CODE_YEAR_BACK = 2
const WEEK_CODE_YEAR_FORWARD = 3

function pad2(value: number) {
  return String(value).padStart(2, '0')
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function buildWeekCode(parts: WeekCodeParts) {
  const { year, month, day } = parts
  if (!year || !month || !day) return undefined
  return `${year}${pad2(month)}${pad2(day)}`
}

// 发布周期默认值：当天。每次打开弹窗时重新计算，避免页面长时间不刷新导致跨天后仍是旧日期。
function getTodayWeekCodeParts(): WeekCodeParts {
  const today = new Date()
  return { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() }
}

function WeekCodeSelect({
  value,
  onChange,
  disabled,
}: {
  value?: WeekCodeParts
  onChange?: (next: WeekCodeParts) => void
  disabled?: boolean
}) {
  const parts = value ?? {}

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    const years: number[] = []
    for (let year = currentYear - WEEK_CODE_YEAR_BACK; year <= currentYear + WEEK_CODE_YEAR_FORWARD; year += 1) {
      years.push(year)
    }
    return years.map((year) => ({ value: year, label: `${year} 年` }))
  }, [])

  const monthOptions = useMemo(
    () => Array.from({ length: 12 }, (_item, index) => ({ value: index + 1, label: `${index + 1} 月` })),
    [],
  )

  const dayOptions = useMemo(() => {
    const total = parts.year && parts.month ? daysInMonth(parts.year, parts.month) : 31
    return Array.from({ length: total }, (_item, index) => ({ value: index + 1, label: `${index + 1} 日` }))
  }, [parts.year, parts.month])

  const update = (next: WeekCodeParts) => {
    // 切换年月后如果原来的日期不存在（例如 2 月 30 日），清空日选择。
    const maxDay = next.year && next.month ? daysInMonth(next.year, next.month) : 31
    const normalized: WeekCodeParts = next.day && next.day > maxDay ? { ...next, day: undefined } : next
    onChange?.(normalized)
  }

  return (
    <Space.Compact block>
      <Select
        placeholder="年"
        className="week-code-select-year"
        disabled={disabled}
        value={parts.year}
        options={yearOptions}
        onChange={(year: number) => update({ ...parts, year })}
      />
      <Select
        placeholder="月"
        className="week-code-select-part"
        disabled={disabled}
        value={parts.month}
        options={monthOptions}
        onChange={(month: number) => update({ ...parts, month })}
      />
      <Select
        placeholder="日"
        className="week-code-select-part"
        disabled={disabled}
        value={parts.day}
        options={dayOptions}
        onChange={(day: number) => update({ ...parts, day })}
      />
    </Space.Compact>
  )
}

function issueColor(level: ValidationIssue['level']) {
  if (level === 'error') return 'red'
  if (level === 'warning') return 'gold'
  return 'blue'
}

function statusColor(status: BatchStatus) {
  if (status === 'COMPLETED') return 'green'
  if (status === 'REVIEWING') return 'blue'
  if (status === 'WAITING_AI_RESULT') return 'gold'
  return 'default'
}

function hasErrors(issues: ValidationIssue[]) {
  return issues.some((issue) => issue.level === 'error')
}

function getUserDisplayName(displayName: string | null | undefined, email: string | null | undefined) {
  const normalizedName = displayName?.trim()
  if (normalizedName) return normalizedName
  if (email?.endsWith('@wechat.invalid')) return '微信用户'
  return email?.split('@')[0] || '用户'
}

function useBatchWorkspace(batchId: string | undefined) {
  return useQuery({
    queryKey: ['batch-workspace', batchId],
    enabled: Boolean(batchId),
    queryFn: () => getBatchWorkspace(batchId!),
  })
}

function useModelDisplayNameMap(enabled = true) {
  const modelNamesQuery = useQuery({
    queryKey: ['model-display-names'],
    queryFn: listModelDisplayNames,
    enabled,
  })
  return useMemo(() => {
    const map = new Map<string, string>()
    for (const model of modelNamesQuery.data ?? []) map.set(model.id, model.display_name)
    return map
  }, [modelNamesQuery.data])
}

function SetupPage() {
  return (
    <main className="center-page">
      <Card className="setup-card">
        <Title level={2}>代码评审平台</Title>
        <Alert
          type="warning"
          showIcon
          title="缺少 Supabase 环境变量"
          description="本地开发请填写 .env.local；公司自部署请填写 runtime-config.js 中的 Supabase 浏览器地址和 anon key。数据库初始化 SQL 位于 supabase/migrations/0001_review_platform.sql。"
        />
      </Card>
    </main>
  )
}

function AuthPageLayout({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <main className="center-page auth-page">
      <Card className="auth-card" bordered={false}>
        <div className="auth-brand">
          <span className="auth-brand-mark">AI</span>
          <div>
            <Text strong>代码评审平台</Text>
            <div className="auth-brand-caption">需求与代码的一致性质量门户</div>
          </div>
        </div>
        <div className="auth-heading">
          <Title level={2}>{title}</Title>
          <Paragraph type="secondary">{description}</Paragraph>
        </div>
        {children}
      </Card>
    </main>
  )
}

/**
 * 带冷却倒计时的邮件重发按钮。
 *
 * GoTrue 对同一邮箱的发信有 60 秒冷却，前端同步一个倒计时：既挡住连点（连点只会换来一串报错），
 * 也让用户知道还要等多久，而不是对着一个「点了没反应」的按钮猜。
 */
function EmailCooldownButton({
  send,
  idleLabel,
  cooldownLabel,
  successMessage,
  initialCooldown = 0,
  block,
}: {
  send: () => Promise<void>
  idleLabel: string
  cooldownLabel: (seconds: number) => string
  successMessage: string
  initialCooldown?: number
  block?: boolean
}) {
  const { message } = AntApp.useApp()
  const [seconds, setSeconds] = useState(initialCooldown)

  useEffect(() => {
    if (seconds <= 0) return
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])

  const mutation = useMutation({
    mutationFn: send,
    onSuccess: () => {
      message.success(successMessage)
      setSeconds(60)
    },
    onError: (error) => message.error(error.message),
  })

  return (
    <Button
      block={block}
      disabled={seconds > 0}
      loading={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      {seconds > 0 ? cooldownLabel(seconds) : idleLabel}
    </Button>
  )
}

function ResendConfirmationButton({ email, initialCooldown = 0, block }: { email: string; initialCooldown?: number; block?: boolean }) {
  return (
    <EmailCooldownButton
      send={() => resendSignUpEmail(email)}
      idleLabel="重新发送验证邮件"
      cooldownLabel={(seconds) => `重新发送验证邮件（${seconds}s）`}
      successMessage="验证邮件已重新发送，请查收（记得看一下垃圾邮件箱）"
      initialCooldown={initialCooldown}
      block={block}
    />
  )
}

function LoginPage() {
  const [wechatError] = useState(consumeWechatAuthError)
  const { message } = AntApp.useApp()
  // 只有确认是「邮箱没验证」才亮重发入口：密码错、账号不存在等情况给重发按钮属于误导。
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (values: { email: string; password: string }) => signIn(values.email, values.password),
    onSuccess: () => {
      setUnconfirmedEmail(null)
      message.success('登录成功')
    },
    onError: (error, values) => {
      message.error(error.message)
      setUnconfirmedEmail(error instanceof AuthActionError && error.code === 'email_not_confirmed' ? values.email : null)
    },
  })

  return (
    <AuthPageLayout title="欢迎登录" description="使用你的邮箱账号进入评审工作台">
      {wechatError ? <Alert className="auth-alert" type="error" showIcon title={wechatError} /> : null}
      {unconfirmedEmail ? (
        <Alert
          className="auth-alert"
          type="warning"
          showIcon
          title="邮箱还没验证"
          description={(
            <div className="auth-alert-body">
              <Text type="secondary">
                验证邮件发到了 {unconfirmedEmail}，链接 24 小时内有效。没收到就翻一下垃圾邮件箱，或者重新发一封。
              </Text>
              <ResendConfirmationButton email={unconfirmedEmail} />
            </div>
          )}
        />
      ) : null}
      <Form layout="vertical" requiredMark={false} onFinish={(values) => mutation.mutate(values)}>
        <Form.Item name="email" label="邮箱" rules={[{ required: true, type: 'email', message: '请输入有效邮箱' }]}>
          <Input size="large" autoComplete="email" placeholder="name@example.com" />
        </Form.Item>
        <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
          <Input.Password size="large" autoComplete="current-password" placeholder="请输入密码" />
        </Form.Item>
        <div className="auth-row-end">
          <Link to="/forgot-password">忘记密码？</Link>
        </div>
        <Button className="auth-submit" type="primary" size="large" block htmlType="submit" loading={mutation.isPending}>
          登录
        </Button>
      </Form>
      <div className="auth-switch">
        <Text type="secondary">还没有账号？</Text>
        <Link to="/register">立即注册</Link>
      </div>
      {wechatLoginEnabled ? (
        <>
          <Divider plain>其他登录方式</Divider>
          <Button size="large" block onClick={() => startWechatSignIn().catch((error: Error) => message.error(error.message))}>
            微信扫码登录
          </Button>
          <Paragraph className="auth-hint" type="secondary">
            已有邮箱账号请先用邮箱登录，再到个人中心绑定微信，避免创建新账号。
          </Paragraph>
        </>
      ) : null}
    </AuthPageLayout>
  )
}

function RegisterPage() {
  const { message } = AntApp.useApp()
  const navigate = useNavigate()
  /**
   * 注册成功后停在结果页而不是立刻跳登录页。
   *
   * 原来是弹一条 toast 然后 replace 到 /login，提示三秒就消失，用户没记住要去收邮件、
   * 更没有重发的入口，邮件一丢就只能靠「再注册一次」自救。
   */
  const [result, setResult] = useState<{ email: string; alreadyRegistered: boolean } | null>(null)
  const mutation = useMutation({
    mutationFn: (values: { email: string; password: string; confirmPassword: string }) => signUp(values.email, values.password),
    onSuccess: async (data, values) => {
      // 关闭邮箱确认时 GoTrue 会自动创建 session；清掉本浏览器会话后，仍按原流程回到登录页。
      if (!data.needsEmailConfirmation) {
        await clearLocalAuthSession()
        message.success('注册成功，请使用新账号登录')
        navigate('/login', { replace: true })
        return
      }
      setResult({ email: values.email, alreadyRegistered: data.alreadyRegistered })
    },
    onError: (error) => message.error(error.message),
  })

  if (result) {
    return (
      <AuthPageLayout
        title={result.alreadyRegistered ? '这个邮箱已注册过' : '验证邮件已发送'}
        description={result.alreadyRegistered ? '按下面的说明处理即可' : '完成邮箱验证后就能登录了'}
      >
        <Alert
          className="auth-alert"
          type={result.alreadyRegistered ? 'warning' : 'success'}
          showIcon
          title={result.email}
          description={result.alreadyRegistered
            ? '如果当时没完成验证，我们已经重新发了一封验证邮件；如果早就验证过了，直接返回登录即可。'
            : '点开邮件里的验证链接即可完成注册，链接 24 小时内有效。没收到先翻一下垃圾邮件箱。'}
        />
        <ResendConfirmationButton email={result.email} initialCooldown={60} block />
        <div className="auth-switch">
          <Text type="secondary">验证完成后</Text>
          <Link to="/login">返回登录</Link>
        </div>
      </AuthPageLayout>
    )
  }

  return (
    <AuthPageLayout title="创建账号" description="注册邮箱账号，开始使用代码一致性评审平台">
      <Form layout="vertical" requiredMark={false} onFinish={(values) => mutation.mutate(values)}>
        <Form.Item name="email" label="邮箱" rules={[{ required: true, type: 'email', message: '请输入有效邮箱' }]}>
          <Input size="large" autoComplete="email" placeholder="name@example.com" />
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          rules={[
            { required: true, message: '请输入密码' },
            { min: 6, message: '密码至少需要 6 个字符' },
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" placeholder="至少 6 个字符" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="确认密码"
          dependencies={['password']}
          rules={[
            { required: true, message: '请再次输入密码' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) return Promise.resolve()
                return Promise.reject(new Error('两次输入的密码不一致'))
              },
            }),
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" placeholder="再次输入密码" />
        </Form.Item>
        <Button className="auth-submit" type="primary" size="large" block htmlType="submit" loading={mutation.isPending}>
          注册
        </Button>
      </Form>
      <div className="auth-switch">
        <Text type="secondary">已有账号？</Text>
        <Link to="/login">返回登录</Link>
      </div>
    </AuthPageLayout>
  )
}

/**
 * 发起找回密码。
 *
 * 文案刻意不说"邮件已发给你"：GoTrue 对未注册邮箱同样返回成功（防账号枚举），
 * 前端拿不到"这个邮箱存不存在"，所以只能说"如果已注册"。反过来，发送**失败**
 * （没配 SMTP、超额、频率限制）必须把真实原因显示出来，不能停在一个假的成功页。
 */
export function ForgotPasswordPage() {
  const { message } = AntApp.useApp()
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (values: { email: string }) => requestPasswordReset(values.email),
    onSuccess: (_data, values) => setSubmittedEmail(values.email),
    onError: (error) => message.error(error.message),
  })

  if (submittedEmail) {
    return (
      <AuthPageLayout title="重置邮件已发出" description="按邮件里的链接设置新密码">
        <Alert
          className="auth-alert"
          type="success"
          showIcon
          title={submittedEmail}
          description="如果这个邮箱已经注册过，你会收到一封重置密码邮件，链接 1 小时内有效。没收到先翻一下垃圾邮件箱。"
        />
        <EmailCooldownButton
          send={() => requestPasswordReset(submittedEmail)}
          idleLabel="重新发送重置邮件"
          cooldownLabel={(seconds) => `重新发送重置邮件（${seconds}s）`}
          successMessage="重置邮件已重新发送，请查收"
          initialCooldown={60}
          block
        />
        <div className="auth-switch">
          <Text type="secondary">设置完新密码后</Text>
          <Link to="/login">返回登录</Link>
        </div>
      </AuthPageLayout>
    )
  }

  return (
    <AuthPageLayout title="找回密码" description="填写注册邮箱，我们发一封重置密码邮件给你">
      <Form layout="vertical" requiredMark={false} onFinish={(values) => mutation.mutate(values)}>
        <Form.Item name="email" label="邮箱" rules={[{ required: true, type: 'email', message: '请输入有效邮箱' }]}>
          <Input size="large" autoComplete="email" placeholder="name@example.com" />
        </Form.Item>
        <Button className="auth-submit" type="primary" size="large" block htmlType="submit" loading={mutation.isPending}>
          发送重置邮件
        </Button>
      </Form>
      <Paragraph className="auth-hint" type="secondary">
        用微信扫码注册的账号没有邮箱密码，直接用微信扫码登录即可；需要邮箱登录请在个人中心绑定。
      </Paragraph>
      <div className="auth-switch">
        <Text type="secondary">想起来了？</Text>
        <Link to="/login">返回登录</Link>
      </div>
    </AuthPageLayout>
  )
}

/**
 * 重置密码落地页。
 *
 * 四种状态都是真实事实的投影，不猜：
 * - 链接带错误参数（过期/用过）→ 只给重新发起的入口，不画一个提交必然失败的表单；
 * - 没有恢复会话 → 说链接无效，而不是让用户对着表单反复试；
 * - 有恢复会话 → 设置新密码；
 * - 已设置成功 → 停在结果页由用户点「返回登录」，不自动跳转。自动跳转会和会话被吊销的
 *   时机赛跑，用户来不及看到"全部设备已退出"这件事。
 */
export function ResetPasswordPage({ hasSession }: { hasSession: boolean }) {
  const { message } = AntApp.useApp()
  const navigate = useNavigate()
  // 落地信息在模块加载时就抄下来了，这里固定住：后续清标记不应该改变本页已经展示的结论。
  const [landing] = useState(getRecoveryLanding)
  const [result, setResult] = useState<{ otherSessionsRevoked: boolean } | null>(null)

  const leaveRecovery = async () => {
    clearRecoveryFlow()
    try {
      await clearLocalAuthSession()
    } catch {
      // 会话可能已经被服务端吊销，本地清理失败不影响回登录页。
    }
    navigate('/login', { replace: true })
  }

  const mutation = useMutation({
    mutationFn: (values: { password: string; confirmPassword: string }) => completePasswordReset(values.password),
    onSuccess: () => setResult({ otherSessionsRevoked: true }),
    onError: (error) => {
      // 密码其实已经改成功了，只是退出其它会话失败 —— 这时让用户去重置一遍是错的。
      if (error instanceof PasswordResetSignOutError) {
        message.warning(error.message)
        setResult({ otherSessionsRevoked: false })
        return
      }
      message.error(error.message)
    },
  })

  if (result) {
    return (
      <AuthPageLayout title="密码已重置" description="请用新密码重新登录">
        <Alert
          className="auth-alert"
          type="success"
          showIcon
          title="新密码已生效"
          description={result.otherSessionsRevoked
            ? '为防止旧密码泄露，这个账号在所有设备上的登录状态都已退出，请用新密码重新登录。'
            : '新密码已生效。退出其它设备会话时出错，请手动在其它设备上重新登录。'}
        />
        <Button className="auth-submit" type="primary" size="large" block onClick={() => { void leaveRecovery() }}>
          返回登录
        </Button>
      </AuthPageLayout>
    )
  }

  if (landing.error || !hasSession) {
    return (
      <AuthPageLayout title="重置链接不可用" description="重新发起一次就好">
        <Alert
          className="auth-alert"
          type="error"
          showIcon
          title={landing.error ?? '没有找到有效的重置链接'}
          description="重置链接只能用一次、且有有效期。请重新发起找回密码，并直接点开最新那封邮件里的链接。"
        />
        <Link to="/forgot-password">
          <Button className="auth-submit" type="primary" size="large" block>
            重新发起找回密码
          </Button>
        </Link>
        <div className="auth-switch">
          <Text type="secondary">想直接登录？</Text>
          <Link to="/login">返回登录</Link>
        </div>
      </AuthPageLayout>
    )
  }

  return (
    <AuthPageLayout title="设置新密码" description="设置完成后所有设备都需要用新密码重新登录">
      <Form layout="vertical" requiredMark={false} onFinish={(values) => mutation.mutate(values)}>
        <Form.Item
          name="password"
          label="新密码"
          rules={[
            { required: true, message: '请输入新密码' },
            { min: 6, message: '密码至少需要 6 个字符' },
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" placeholder="至少 6 个字符" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="确认新密码"
          dependencies={['password']}
          rules={[
            { required: true, message: '请再次输入新密码' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) return Promise.resolve()
                return Promise.reject(new Error('两次输入的密码不一致'))
              },
            }),
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" placeholder="再次输入新密码" />
        </Form.Item>
        <Button className="auth-submit" type="primary" size="large" block htmlType="submit" loading={mutation.isPending}>
          设置新密码
        </Button>
      </Form>
      <div className="auth-switch">
        <Text type="secondary">不想改了？</Text>
        <Button type="link" onClick={() => { void leaveRecovery() }}>放弃并返回登录</Button>
      </div>
    </AuthPageLayout>
  )
}

/**
 * 未登录（或处于密码恢复流）时的路由。
 *
 * `pinned` 为真表示手上这个会话是一封重置邮件换来的：此时除了重置页哪儿都不能去 ——
 * 否则"点一下邮件链接就直接进了工作台"，邮箱就等于密码。
 */
function AuthRoutes({ hasSession = false, recovery = false }: { hasSession?: boolean; recovery?: boolean } = {}) {
  const pinned = recovery && hasSession
  const guard = (element: ReactNode) => (pinned ? <Navigate to={RESET_PASSWORD_PATH} replace /> : element)
  return (
    <Routes>
      <Route path="/login" element={guard(<LoginPage />)} />
      <Route path="/register" element={guard(<RegisterPage />)} />
      <Route path="/forgot-password" element={guard(<ForgotPasswordPage />)} />
      <Route path={RESET_PASSWORD_PATH} element={<ResetPasswordPage hasSession={hasSession} />} />
      <Route path="*" element={<Navigate to={pinned ? RESET_PASSWORD_PATH : '/login'} replace />} />
    </Routes>
  )
}

function Shell({ session }: { session: Session }) {
  const location = useLocation()
  const { message } = AntApp.useApp()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [openMenuKeys, setOpenMenuKeys] = useState<string[]>([])
  const [versionModalOpen, setVersionModalOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  const [mobileNavState, setMobileNavState] = useState(() => ({ open: false, path: location.pathname }))
  const mobileNavOpen = mobileNavState.open && mobileNavState.path === location.pathname
  const setMobileNavOpen = (open: boolean) => setMobileNavState({ open, path: location.pathname })
  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)')
    const update = () => {
      setIsMobile(media.matches)
      if (!media.matches) setMobileNavState((current) => ({ ...current, open: false }))
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!mobileNavOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavState((current) => ({ ...current, open: false }))
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [mobileNavOpen])
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: getMyProfile })
  const claimAdminMutation = useMutation({
    mutationFn: claimInitialAdmin,
    onSuccess: () => {
      message.success('已成为初始管理员')
      queryClient.invalidateQueries({ queryKey: ['my-profile'] })
    },
    onError: (error) => message.error(error.message),
  })
  const logoutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => navigate('/'),
    onError: (error) => message.error(error.message),
  })

  const role = profileQuery.data?.role
  const isCodeQaRoute = location.pathname.startsWith('/ask')

  const isAdmin = role === 'ADMIN'
  const isWechatOnly = session.user.email?.endsWith('@wechat.invalid') ?? false
  const accountLabel = getUserDisplayName(profileQuery.data?.display_name, session.user.email)
  const canCreateBatch = role === 'ADMIN' || role === 'REVIEWER'
  const canManageBatch = (batch: ReviewBatch) => role === 'ADMIN' || (role === 'REVIEWER' && batch.created_by === session.user.id)
  const selectedKey = location.pathname.startsWith('/ask')
    ? '/ask'
    : location.pathname.startsWith('/stories')
    ? '/stories'
    : location.pathname.startsWith('/profile')
    ? '/profile'
    : location.pathname.startsWith('/users')
      ? '/users'
      : location.pathname.startsWith('/monitoring')
        ? '/monitoring'
        : location.pathname.startsWith('/workers')
          ? '/workers'
          : location.pathname.startsWith('/harness-policy')
            ? '/harness-policy'
            : location.pathname.startsWith('/attribution-rules')
              ? '/attribution-rules'
              : location.pathname.startsWith('/skills')
                ? '/skills'
              : location.pathname.startsWith('/models')
              ? '/models'
              : location.pathname.startsWith('/model-operation-log')
                ? '/model-operation-log'
                : location.pathname.startsWith('/operation-log')
                  ? '/operation-log'
                  : '/batches'
  const reviewLogMenuItems = [
    { key: '/operation-log', icon: <HistoryOutlined />, label: <Link to="/operation-log">代码评审操作日志</Link> },
    ...(isAdmin ? [{ key: '/model-operation-log', icon: <HistoryOutlined />, label: <Link to="/model-operation-log">模型操作日志</Link> }] : []),
  ]
  const reviewMenuItems = [
    { key: '/batches', icon: <FileSearchOutlined />, label: <Link to="/batches">代码评审</Link> },
    // V1.20：用户故事看板。三种角色都能看（VIEWER 只读），刷新与导入由 RPC 门禁裁决。
    { key: '/stories', icon: <BookOutlined />, label: <Link to="/stories">用户故事</Link> },
    // 导航仅 ADMIN 显示，但这不是安全边界：服务端 ensure_admin() 才是。
    ...(isAdmin ? [{ key: '/monitoring', icon: <RadarChartOutlined />, label: <Link to="/monitoring">Agent 运行监控</Link> }] : []),
    ...(isAdmin ? [{ key: '/workers', icon: <ClusterOutlined />, label: <Link to="/workers">调度中心</Link> }] : []),
    ...(isAdmin ? [{ key: '/harness-policy', icon: <SlidersOutlined />, label: <Link to="/harness-policy">默认能力策略</Link> }] : []),
    ...(isAdmin ? [{ key: '/attribution-rules', icon: <ApartmentOutlined />, label: <Link to="/attribution-rules">归属规则</Link> }] : []),
    ...(isAdmin ? [{ key: '/skills', icon: <ThunderboltOutlined />, label: <Link to="/skills">技能</Link> }] : []),
    ...(isAdmin ? [{ key: '/models', icon: <CloudServerOutlined />, label: <Link to="/models">模型管理</Link> }] : []),
    // Git 身份由每个人在「个人中心」自助维护；这里只保留管理员的全员总览与冲突处置。
    ...(isAdmin ? [{ key: '/users', icon: <TeamOutlined />, label: <Link to="/users">用户管理</Link> }] : []),
  ]
  const activeMenuItems = reviewMenuItems
  const renderAccountMenu = (node: ReactNode) => isMobile ? node : createPortal(node, document.body)

  return (
    <Layout className={mobileNavOpen ? 'app-shell app-shell--mobile-nav-open' : 'app-shell'}>
      <header className="app-mobile-header">
        <Button
          type="text"
          className="app-mobile-menu-button"
          icon={<MenuOutlined />}
          aria-label="打开导航菜单"
          aria-expanded={mobileNavOpen}
          aria-controls="app-navigation"
          onClick={() => setMobileNavOpen(true)}
        />
        <span className="app-sider-brand-mark" aria-hidden="true">审</span>
        <span className="app-mobile-header-title">代码评审平台</span>
      </header>
      {mobileNavOpen ? (
        <button
          type="button"
          className="app-mobile-nav-backdrop"
          aria-label="关闭导航菜单"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}
      <Layout>
        <Sider
          id="app-navigation"
          width={APP_SIDER_WIDTH}
          aria-label="平台导航"
          aria-hidden={isMobile && !mobileNavOpen}
          inert={isMobile && !mobileNavOpen}
          className={isCodeQaRoute ? 'app-sider app-sider--code-qa app-sider--product' : 'app-sider app-sider--review'}
        >
          <div className="app-sider-brand" aria-label="代码评审平台">
            <span className="app-sider-brand-mark" aria-hidden="true">审</span>
            <div className="app-sider-brand-copy">
              <Text className="app-sider-brand-name">代码评审平台</Text>
              <Text className="app-sider-brand-caption">需求与代码一致性</Text>
            </div>
            <Button
              type="text"
              className="app-mobile-close-button"
              icon={<CloseOutlined />}
              aria-label="关闭导航菜单"
              onClick={() => setMobileNavOpen(false)}
            />
          </div>
          <div className="app-workspace-tabs" role="tablist" aria-label="平台模块">
            <Button
              type="text"
              className={isCodeQaRoute ? 'app-workspace-tab app-workspace-tab-active' : 'app-workspace-tab'}
              role="tab"
              aria-selected={isCodeQaRoute}
              onClick={() => navigate('/ask')}
            >
              产品
            </Button>
            <Button
              type="text"
              className={!isCodeQaRoute ? 'app-workspace-tab app-workspace-tab-active' : 'app-workspace-tab'}
              role="tab"
              aria-selected={!isCodeQaRoute}
              onClick={() => navigate('/batches')}
            >
              评审
            </Button>
          </div>
          {!isCodeQaRoute ? (
            <>
              <Menu
                key="review-navigation"
                className="app-workspace-menu"
                mode="inline"
                triggerSubMenuAction="click"
                selectedKeys={[selectedKey]}
                openKeys={openMenuKeys}
                onOpenChange={setOpenMenuKeys}
                items={activeMenuItems}
              />
              <section className="app-review-log-group" aria-label="日志">
                <Text className="app-review-log-title">日志</Text>
                <Menu
                  key="review-log-navigation"
                  className="app-review-log-menu"
                  mode="inline"
                  triggerSubMenuAction="click"
                  selectedKeys={[selectedKey]}
                  openKeys={openMenuKeys}
                  onOpenChange={setOpenMenuKeys}
                  items={reviewLogMenuItems}
                />
              </section>
            </>
          ) : null}
          {renderAccountMenu(
            <div
              className="app-account-menu"
              style={{
                position: isMobile ? 'absolute' : 'fixed',
                zIndex: 10,
                bottom: 0,
                left: 0,
                width: APP_SIDER_WIDTH,
                height: 36,
                minHeight: 36,
                maxHeight: 36,
                boxSizing: 'border-box',
                padding: '3px 14px 6px',
                overflow: 'hidden',
                background: '#f2f2f5',
                borderTop: 0,
              }}
            >
            <Popover
              placement="topLeft"
              trigger="click"
              content={(
                <div className="app-account-popover">
                  <Button type="text" onClick={() => navigate('/profile')}>个人中心</Button>
                  <Button type="text" onClick={() => setVersionModalOpen(true)}>查看当前版本</Button>
                  {role === 'REVIEWER' ? (
                    <Button
                      type="text"
                      onClick={() => claimAdminMutation.mutate()}
                      loading={claimAdminMutation.isPending}
                    >
                      申领管理员
                    </Button>
                  ) : null}
                  <Divider className="app-account-popover-divider" />
                  <Button
                    danger
                    type="text"
                    onClick={() => logoutMutation.mutate()}
                    loading={logoutMutation.isPending}
                  >
                    退出登录
                  </Button>
                </div>
              )}
            >
              <Button
                type="text"
                className="app-account-summary"
                aria-label="打开账号菜单"
                style={{ height: 30, minHeight: 30, padding: '2px 4px', gap: 6, borderRadius: 7 }}
              >
                <span
                  className="app-account-avatar"
                  aria-hidden="true"
                  style={{
                    width: 18,
                    height: 18,
                    flex: '0 0 18px',
                    color: '#777781',
                    fontSize: 9,
                    lineHeight: '18px',
                    background: '#dedee3',
                  }}
                >
                  {accountLabel.trim().charAt(0).toUpperCase()}
                </span>
                <span className="app-account-details" style={{ gap: 4 }}>
                  <Text className="app-account-name" ellipsis style={{ fontSize: 12, lineHeight: '16px' }}>
                    {accountLabel}
                  </Text>
                  <Tag
                    className="app-account-role"
                    style={{
                      padding: '0 4px',
                      color: '#9565df',
                      fontSize: 10,
                      lineHeight: '15px',
                      background: '#f3edff',
                      border: 0,
                      borderRadius: 5,
                    }}
                  >
                    {role ?? '未配置角色'}
                  </Tag>
                </span>
              </Button>
            </Popover>
            </div>,
          )}
        </Sider>
        <Content className="app-content">
          <Routes>
            {/* V1.23：登录后默认落在代码问答。它是产品经理进平台的第一个动作，
                而评审批次是评审者的工作台 —— 两类角色的首页不该是同一个。 */}
            <Route path="/" element={<Navigate to="/ask" replace />} />
            <Route
              path="/ask"
              element={
                <CodeQaPage
                  isMobile={isMobile}
                  mobileNavOpen={mobileNavOpen}
                  closeMobileNav={() => setMobileNavOpen(false)}
                />
              }
            />
            <Route path="/batches" element={<BatchesPage canCreateBatch={canCreateBatch} canManageBatch={canManageBatch} />} />
            <Route path="/stories" element={<StoryBoardPage />} />
            <Route path="/operation-log" element={<OperationLogPage scope="batch" />} />
            <Route path="/model-operation-log" element={<OperationLogPage scope="model" isAdmin={isAdmin} />} />
            <Route
              path="/profile"
              element={(
                <ProfilePage
                  email={isWechatOnly ? null : (session.user.email ?? null)}
                  displayName={profileQuery.data?.display_name ?? null}
                  role={role}
                />
              )}
            />
            <Route path="/monitoring" element={<RuntimeMonitoringPage isAdmin={isAdmin} />} />
            <Route path="/workers" element={<WorkerManagementPage isAdmin={isAdmin} />} />
            <Route path="/harness-policy" element={<HarnessPolicyPage isAdmin={isAdmin} />} />
            <Route path="/attribution-rules" element={<AttributionRuleManagementPage isAdmin={isAdmin} api={attributionRulesApi} />} />
            {/* 旧入口保留成跳转：每个人自己的 Git 身份现在在个人中心维护。 */}
            <Route path="/git-identities" element={<Navigate to="/profile" replace />} />
            <Route path="/skills" element={<SkillManagementPage isAdmin={isAdmin} />} />
            <Route path="/models" element={<ModelConfigPage isAdmin={isAdmin} />} />
            <Route
              path="/users"
              element={<UsersManagementPage isAdmin={isAdmin} />}
            />
            <Route path="/batches/:batchId/*" element={<BatchPage canManageBatch={canManageBatch} />} />
            <Route path="*" element={<Navigate to="/ask" replace />} />
          </Routes>
          <Modal
            open={versionModalOpen}
            title="当前版本"
            footer={null}
            onCancel={() => setVersionModalOpen(false)}
          >
            <Space direction="vertical" size={4}>
              <Text strong>代码评审平台</Text>
              <Text>当前版本：{PRODUCT_VERSION}</Text>
            </Space>
          </Modal>
        </Content>
      </Layout>
    </Layout>
  )
}

/**
 * 模型页只管"接入"：端点、密钥、并发闸门、平台侧超时和 token 窗口。
 *
 * Agent 的请求预算（总量、根/子 Agent、重试、压缩、Ralph 轮次）不在这里：
 * 它们属于 V4 能力策略，唯一入口是「默认能力策略」页，保存后随新建 Job 冻结。
 * 早先这里也有重试和压缩两项，和策略页写的是同一列，后保存的会覆盖先保存的。
 */
interface ModelFormValues {
  display_name: string
  base_url: string
  model_name: string
  /**
   * 网络类型。决定 Worker 直连还是经宿主机本机代理访问该模型（V1.7 阶段二）。
   *
   * 它取代了在代理侧维护目标域名白名单的做法：新增内网模型只需在这里选一次，
   * 不用再改代理配置并重启服务。
   */
  network_access_mode: ModelNetworkAccessMode
  max_parallel_tasks: number
  request_timeout_seconds: number
  context_window: number
  max_output_tokens: number
  api_key?: string
}

function ModelConfigPage({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient()
  const { message, modal } = AntApp.useApp()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AiModelConfigSummary | null>(null)
  // 当前正在观察的连接测试。结果只从查询缓存读取，不镜像进 state：镜像会让"排队中→
  // 测试中→终态"这条状态机同时存在两份真相，刷新页面后还会显示已经过期的旧结论。
  const [watchedTest, setWatchedTest] = useState<{ modelId: string; testId: string } | null>(null)
  const [form] = Form.useForm<ModelFormValues>()

  const testQuery = useQuery({
    queryKey: ['model-connectivity-test', watchedTest?.testId],
    enabled: Boolean(watchedTest?.testId),
    queryFn: () => getModelConnectivityTest(watchedTest!.testId),
    refetchInterval: (query) => {
      const status = (query.state.data as ModelConnectivityTest | undefined)?.status
      // 终态停止轮询：否则一次点击会一直向数据库发请求。
      return status === 'SUCCEEDED' || status === 'FAILED' ? false : 1000
    },
  })

  const modelsQuery = useQuery({ queryKey: ['admin-model-configs'], enabled: isAdmin, queryFn: adminListModelConfigs })

  const upsertMutation = useMutation({
    mutationFn: async (values: ModelFormValues) => {
      const payload: ModelConfigInput = {
        display_name: values.display_name.trim(),
        base_url: values.base_url.trim(),
        model_name: values.model_name.trim(),
        max_parallel_tasks: values.max_parallel_tasks,
        request_timeout_ms: Math.round(values.request_timeout_seconds * 1000),
        context_window: values.context_window,
        max_output_tokens: values.max_output_tokens,
        network_access_mode: values.network_access_mode,
        // 留空表示不轮换密钥；编辑时永不回显旧值
        api_key: values.api_key && values.api_key.length ? values.api_key : null,
      }
      if (editing) return adminUpdateModelConfig(editing.id, payload)
      return adminCreateModelConfig(payload)
    },
    onSuccess: () => {
      message.success(editing ? '模型配置已更新' : '模型配置已创建')
      setOpen(false)
      setEditing(null)
      form.resetFields()
      queryClient.invalidateQueries({ queryKey: ['admin-model-configs'] })
      queryClient.invalidateQueries({ queryKey: ['enabled-model-configs'] })
      queryClient.invalidateQueries({ queryKey: ['model-display-names'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
    },
    onError: (error) => message.error(error.message),
  })

  const setEnabledMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => adminSetModelEnabled(id, enabled),
    onSuccess: () => {
      message.success('模型状态已更新')
      queryClient.invalidateQueries({ queryKey: ['admin-model-configs'] })
      queryClient.invalidateQueries({ queryKey: ['enabled-model-configs'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
    },
    onError: (error) => message.error(error.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminDeleteModelConfig(id),
    onSuccess: () => {
      message.success('模型配置已删除')
      queryClient.invalidateQueries({ queryKey: ['admin-model-configs'] })
      queryClient.invalidateQueries({ queryKey: ['enabled-model-configs'] })
      queryClient.invalidateQueries({ queryKey: ['model-display-names'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
    },
    onError: (error) => message.error(error.message),
  })

  const testMutation = useMutation({
    mutationFn: (modelId: string) => enqueueModelConnectivityTest(modelId),
    onSuccess: (testId, modelId) => {
      setWatchedTest({ modelId, testId })
    },
    onError: (error) => message.error(error.message),
  })

  if (!isAdmin) {
    return <Alert type="warning" showIcon title="无权限访问" description="只有管理员可以管理模型配置。" />
  }

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      // 默认公网模型：这是改造前的行为，也是不会让人意外走进代理的那个取值。
      network_access_mode: 'DIRECT',
      max_parallel_tasks: 4,
      request_timeout_seconds: 180,
      context_window: 131072,
      max_output_tokens: 8192,
    })
    setOpen(true)
  }

  const openEdit = (record: AiModelConfigSummary) => {
    setEditing(record)
    // API Key 编辑时永不回显，字段留空
    form.setFieldsValue({
      display_name: record.display_name,
      base_url: record.base_url,
      model_name: record.model_name,
      // 旧行没有这个字段时按公网处理，与数据库的 default 一致。
      network_access_mode: record.network_access_mode ?? 'DIRECT',
      max_parallel_tasks: record.max_parallel_tasks,
      request_timeout_seconds: Math.round(record.request_timeout_ms / 1000),
      context_window: record.context_window ?? 131072,
      max_output_tokens: record.max_output_tokens ?? 8192,
      api_key: '',
    })
    setOpen(true)
  }

  const confirmDelete = (record: AiModelConfigSummary) => {
    modal.confirm({
      title: `删除模型“${record.display_name}”？`,
      content: '删除后无法恢复，关联的 API Key 也会从 Vault 清理。',
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: () => deleteMutation.mutateAsync(record.id),
    })
  }

  const columns: ColumnsType<AiModelConfigSummary> = [
    { title: '模型名称', dataIndex: 'display_name', width: 200, ellipsis: true },
    { title: 'Base URL', dataIndex: 'base_url', width: 280, ellipsis: true },
    { title: 'Model', dataIndex: 'model_name', width: 160 },
    {
      title: '网络类型',
      dataIndex: 'network_access_mode',
      width: 110,
      render: (mode: ModelNetworkAccessMode | undefined) =>
        mode === 'HOST_PROXY' ? (
          <Tooltip title="Worker 经宿主机本机代理访问该模型；Worker 未配置代理时任务会明确失败，不会静默直连。">
            <Tag color="gold">内网模型</Tag>
          </Tooltip>
        ) : (
          <Tag>公网模型</Tag>
        ),
    },
    {
      title: 'API Key',
      dataIndex: 'has_api_key',
      width: 110,
      render: (has: boolean) => (has ? <Tag color="green">已配置</Tag> : <Tag color="red">未配置</Tag>),
    },
    { title: '最大并发', dataIndex: 'max_parallel_tasks', width: 90 },
    {
      title: '超时',
      dataIndex: 'request_timeout_ms',
      width: 90,
      render: (ms: number) => `${Math.round(ms / 1000)}s`,
    },
    {
      title: '启用',
      dataIndex: 'enabled',
      width: 100,
      render: (enabled: boolean, record) => (
        <Switch
          checked={enabled}
          loading={setEnabledMutation.isPending && setEnabledMutation.variables?.id === record.id}
          onChange={(checked) => setEnabledMutation.mutate({ id: record.id, enabled: checked })}
        />
      ),
    },
    { title: '更新时间', dataIndex: 'updated_at', width: 180, render: (value: string) => new Date(value).toLocaleString() },
    {
      title: '操作',
      width: 260,
      render: (_value, record) => {
        const deleteDisabled = record.is_referenced !== false
        const deleteTip = record.is_referenced
          ? '请先删除已经选择了该模型的代码评审批次'
          : deleteDisabled
            ? '暂时无法确认模型引用状态，请刷新后重试'
            : undefined
        const currentTest = watchedTest?.modelId === record.id ? testQuery.data : undefined
        const testPending = currentTest?.status === 'QUEUED' || currentTest?.status === 'RUNNING'
        const enqueuing = testMutation.isPending && testMutation.variables === record.id
        return (
          <Space wrap>
            <Button size="small" onClick={() => openEdit(record)}>编辑</Button>
            <Button
              size="small"
              loading={enqueuing || testPending}
              disabled={!record.has_api_key}
              onClick={() => testMutation.mutate(record.id)}
            >
              测试连接
            </Button>
            {currentTest?.status === 'QUEUED' && <Tag color="processing">排队中</Tag>}
            {currentTest?.status === 'RUNNING' && <Tag color="processing">测试中</Tag>}
            {currentTest?.status === 'SUCCEEDED' && (
              <Tag color="green">通过 {currentTest.latency_ms ?? 0}ms</Tag>
            )}
            {currentTest?.status === 'FAILED' && (
              <Tooltip title={currentTest.error_message ?? currentTest.error_code}>
                <Tag color="red">未通过</Tag>
              </Tooltip>
            )}
            <Tooltip title={deleteTip}>
              <span>
                <Button
                  danger
                  size="small"
                  disabled={deleteDisabled}
                  loading={deleteMutation.isPending && deleteMutation.variables === record.id}
                  onClick={() => confirmDelete(record)}
                >
                  删除
                </Button>
              </span>
            </Tooltip>
          </Space>
        )
      },
    },
  ]

  return (
    <Space direction="vertical" size="large" className="page-stack">
      <PageTitle title="模型管理" extra={<Button type="primary" onClick={openCreate}>新增模型</Button>} />
      <Table
        rowKey="id"
        loading={modelsQuery.isLoading}
        columns={columns}
        dataSource={modelsQuery.data ?? []}
        pagination={{ pageSize: 10, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100] }}
        scroll={{ x: 1580 }}
      />
      <Modal
        title={editing ? `编辑模型：${editing.display_name}` : '新增模型'}
        open={open}
        onCancel={() => {
          setOpen(false)
          setEditing(null)
        }}
        onOk={() => form.submit()}
        confirmLoading={upsertMutation.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(values) => upsertMutation.mutate(values)}>
          <Form.Item name="display_name" label="模型名称" rules={[{ required: true, message: '请输入用于识别的名称，例如 Qwen 主账号' }]}>
            <Input placeholder="Qwen 主账号" />
          </Form.Item>
          <Alert
            className="mb-md"
            type="info"
            showIcon
            title="DeepSeek Harness Agent"
            description="所有自动分析统一由 Harness Agent 在一次会话内自主检索并分析，证据必须来自任务冻结的精确提交范围。"
          />
          <Form.Item name="base_url" label="Base URL" rules={[{ required: true, message: '请输入模型兼容接口地址' }]}>
            <Input placeholder="https://.../v1" />
          </Form.Item>
          <Form.Item name="model_name" label="Model" rules={[{ required: true, message: '请输入实际模型名称' }]}>
            <Input placeholder="qwen-max" />
          </Form.Item>
          <Form.Item
            name="network_access_mode"
            label="网络类型"
            rules={[{ required: true, message: '请选择网络类型' }]}
            extra="公网模型：Worker 直接请求。内网模型：Worker 经宿主机本机代理请求（需要该 Worker 已配置代理，否则连接测试与正式评审都会明确失败而不会静默直连）。"
          >
            <Select
              options={[
                { value: 'DIRECT', label: '公网模型（直接访问）' },
                { value: 'HOST_PROXY', label: '内网模型（经本机代理访问）' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="api_key"
            label={editing ? 'API Key（留空表示不修改）' : 'API Key'}
            rules={editing ? [] : [{ required: true, message: '请输入 API Key' }]}
            extra={editing ? '出于安全，编辑时不显示原 Key；仅在需要轮换时填写新值。' : undefined}
          >
            <Input.Password autoComplete="new-password" placeholder={editing ? '不修改请留空' : '仅密码方式输入'} />
          </Form.Item>
          <Form.Item
            name="max_parallel_tasks"
            label="最大并发需求数（1~20）"
            rules={[{ required: true, message: '请输入最大并发需求数' }]}
            extra="同一模型同时在分析的需求数上限，实时生效。Agent 内部的并发（子 Agent、并行工具）在「默认能力策略」里配置。"
          >
            <InputNumber min={1} max={20} className="full-width" />
          </Form.Item>
          <Form.Item
            name="request_timeout_seconds"
            label="平台请求超时（10~600 秒）"
            rules={[{ required: true, message: '请输入请求超时秒数' }]}
            extra="用于 Git 准备、Worker 与 Agent 之间的通信和连通性测试；Agent 执行单条命令的超时是「默认能力策略」里的沙箱命令超时。"
          >
            <InputNumber min={10} max={600} className="full-width" />
          </Form.Item>
          <Form.Item
            name="context_window"
            label="上下文窗口（token）"
            rules={[{ required: true, message: '请输入上下文窗口' }]}
          >
            <InputNumber min={8192} max={4194304} step={1024} className="full-width" />
          </Form.Item>
          <Form.Item
            name="max_output_tokens"
            label="单次最大输出（token）"
            rules={[{ required: true, message: '请输入单次最大输出' }]}
          >
            <InputNumber min={256} max={262144} step={256} className="full-width" />
          </Form.Item>
          <Alert
            type="info"
            showIcon
            title="模型请求预算在「默认能力策略」里配置"
            description="总请求、根 / 子 Agent、重试、压缩和 Ralph 轮次上限按模型维护，保存后随新建 Job 冻结；在这里重复一份会互相覆盖，所以只保留一个入口。"
          />
        </Form>
      </Modal>
    </Space>
  )
}

/**
 * 用户管理页。
 *
 * 账号列表（登录/角色/删除）和 Git 身份（提交邮箱归因用）是两套不同的数据 ——
 * 不是每个账号都已配 Git 身份，也不是每个 Git 身份都绑定了登录账号（新人还没登录时
 * 管理员可以先代录）。用 Tab 收进同一张卡片里，而不是两个各自成篇的大块堆在一起。
 */
function UsersManagementPage({ isAdmin }: { isAdmin: boolean }) {
  return (
    <Space direction="vertical" size="large" className="page-stack">
      <PageTitle title="用户管理" />
      <Tabs
        className="users-management-tabs"
        items={[
          { key: 'accounts', label: '账号列表', children: <AdminUsersPage isAdmin={isAdmin} /> },
          { key: 'git-identity', label: 'Git 身份', children: <GitIdentityManagementPage isAdmin={isAdmin} /> },
        ]}
      />
    </Space>
  )
}

function AdminUsersPage({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // 用受控 Modal 而不是 modal.confirm：弹窗内容要等一次异步影响评估回来才完整，
  // 而 modal.confirm 的内容在打开那一刻就固定了，改不动确认按钮的可用状态。
  const { message } = AntApp.useApp()
  const usersQuery = useQuery({ queryKey: ['admin-users'], enabled: isAdmin, queryFn: adminListUsers })
  // 复用 Shell 已经取过的本人资料：代重置时要认出"这是你自己的账号"并提前警告会被登出。
  const myProfileQuery = useQuery({ queryKey: ['my-profile'], queryFn: getMyProfile })
  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) => adminUpdateUserRole(userId, role),
    onSuccess: () => {
      message.success('用户角色已更新')
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['my-profile'] })
    },
    onError: (error) => message.error(error.message),
  })

  const confirmEmailMutation = useMutation({
    mutationFn: (userId: string) => adminConfirmUserEmail(userId),
    onSuccess: () => {
      message.success('邮箱已标记为已验证')
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => {
      if (error.message === 'EMAIL_ALREADY_CONFIRMED') {
        message.warning('该邮箱已经验证，无需重复操作。')
      } else if (error.message === 'USER_NOT_FOUND') {
        message.error('账号不存在或已被删除。')
      } else {
        message.error(error.message)
      }
    },
  })

  /**
   * 正在被评估删除的账号。
   *
   * 弹窗内容来自数据库的影响评估，而不是本地推断：能不能删由数据库判定，前端只翻译。
   * 评估结果没回来之前确认按钮不可点（见 buildUserDeletionView 对 null 的处理）。
   */
  const [deleteTarget, setDeleteTarget] = useState<AdminUserListItem | null>(null)
  const impactQuery = useQuery({
    queryKey: ['user-deletion-impact', deleteTarget?.id],
    enabled: Boolean(deleteTarget?.id),
    queryFn: () => adminGetUserDeletionImpact(deleteTarget!.id),
  })
  const deleteMutation = useMutation({
    mutationFn: (userId: string) => adminDeleteUser(userId),
    onSuccess: (result) => {
      message.success(`已删除账号 ${result.user?.email ?? ''}`)
      setDeleteTarget(null)
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    // 数据库抛的是稳定错误码，这里翻成与弹窗一致的说法，避免同一个原因两种措辞。
    onError: (error) => message.error(describeUserDeletionError(error.message)),
  })
  const deletionView = buildUserDeletionView(impactQuery.data ?? null)

  /**
   * 代重置密码。
   *
   * 明文只在这个组件的 state 里存在，不写 localStorage、不进日志：弹窗关掉就没了，
   * 所以结果态必须把密码摆在那儿让管理员复制，而不是弹一条三秒就消失的 toast。
   */
  const [resetTarget, setResetTarget] = useState<AdminUserListItem | null>(null)
  const [tempPassword, setTempPassword] = useState('')
  const [resetResult, setResetResult] = useState<AdminPasswordResetResult | null>(null)
  const openResetModal = (user: AdminUserListItem) => {
    setResetTarget(user)
    setTempPassword(generateTemporaryPassword())
    setResetResult(null)
  }
  const closeResetModal = () => {
    setResetTarget(null)
    setTempPassword('')
    setResetResult(null)
  }
  const copyTempPassword = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      message.success('临时密码已复制')
    } catch {
      message.warning('浏览器拒绝了剪贴板访问，请手动选中复制')
    }
  }
  const resetPasswordMutation = useMutation({
    mutationFn: ({ userId, password }: { userId: string; password: string }) => adminResetUserPassword(userId, password),
    onSuccess: (result) => {
      setResetResult(result)
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => message.error(describeAdminPasswordResetError(error.message)),
  })
  /** 重置自己的密码时服务端已经把本人的会话删了，前端跟着回登录页，而不是留在一个已失效的界面上。 */
  const leaveAfterSelfReset = async () => {
    closeResetModal()
    try {
      await clearLocalAuthSession()
    } catch {
      // 会话已被服务端删除，本地清理失败不影响回登录页。
    }
    navigate('/login', { replace: true })
  }
  const tempPasswordError = validateTemporaryPassword(tempPassword)

  if (!isAdmin) {
    return <Alert type="warning" showIcon title="无权限访问" description="只有管理员可以管理用户角色。" />
  }

  const roleOptions = [
    { value: 'ADMIN', label: '管理员' },
    { value: 'REVIEWER', label: '审核者' },
    { value: 'VIEWER', label: '查看者' },
  ]

  const columns: ColumnsType<AdminUserListItem> = [
    { title: '邮箱', dataIndex: 'email' },
    {
      title: '用户名',
      dataIndex: 'display_name',
      render: (value: string | null, record) => getUserDisplayName(value, record.email),
    },
    {
      title: '邮箱状态',
      dataIndex: 'email_confirmed_at',
      width: 150,
      filters: [
        { text: '待验证', value: 'pending' },
        { text: '已验证', value: 'confirmed' },
      ],
      onFilter: (value, record) => (value === 'pending' ? !record.email_confirmed_at : Boolean(record.email_confirmed_at)),
      render: (confirmedAt: string | null, record) => (confirmedAt ? (
        <Tooltip title={`验证于 ${new Date(confirmedAt).toLocaleString()}${record.last_sign_in_at ? `，最近登录 ${new Date(record.last_sign_in_at).toLocaleString()}` : '，从未登录'}`}>
          <Tag color="green">已验证</Tag>
        </Tooltip>
      ) : (
        <Tooltip title="注册后没点验证邮件，当前无法登录。可让他在登录页用「重新发送验证邮件」拿一封新的。">
          <Tag color="orange">待验证</Tag>
        </Tooltip>
      )),
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 180,
      render: (role: UserRole, record) => (
        <Select
          value={role}
          options={roleOptions}
          className="full-width"
          loading={updateRoleMutation.isPending}
          onChange={(nextRole) => updateRoleMutation.mutate({ userId: record.id, role: nextRole })}
        />
      ),
    },
    { title: '创建时间', dataIndex: 'created_at', width: 200, render: (value) => new Date(value).toLocaleString() },
    {
      title: '操作',
      width: 300,
      render: (_value, record) => (
        <Space size="small">
          {!record.email_confirmed_at ? (
            <Popconfirm
              title="确认标记该邮箱为已验证？"
              description="仅当已核实邮箱确属该账号使用者时执行。此操作会记录管理员审计。"
              okText="确认已验证"
              cancelText="取消"
              onConfirm={() => confirmEmailMutation.mutate(record.id)}
            >
              <Button
                type="primary"
                size="small"
                disabled={confirmEmailMutation.isPending}
                loading={confirmEmailMutation.isPending && confirmEmailMutation.variables === record.id}
              >
                标记已验证
              </Button>
            </Popconfirm>
          ) : null}
          <Button size="small" onClick={() => openResetModal(record)}>
            重置密码
          </Button>
          <Button
            danger
            size="small"
            loading={deleteMutation.isPending && deleteMutation.variables === record.id}
            onClick={() => setDeleteTarget(record)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ]

  const pendingCount = usersQuery.data?.filter((user) => !user.email_confirmed_at).length ?? 0

  return (
    <div className={pendingCount > 0 ? 'admin-users-list admin-users-list--with-alert' : 'admin-users-list'}>
      {pendingCount > 0 ? (
        <Alert
          type="warning"
          showIcon
          title={`有 ${pendingCount} 个账号还没验证邮箱`}
          description="这些账号暂时无法登录。优先让本人在登录页重新发送验证邮件；确认邮件确实无法送达且已核实归属时，管理员可在该账号操作列手动标记为已验证。"
        />
      ) : null}
      <Table
        rowKey="id"
        loading={usersQuery.isLoading}
        columns={columns}
        dataSource={usersQuery.data ?? []}
        pagination={{ pageSize: 10, showSizeChanger: true,
    pageSizeOptions: [10, 20, 50, 100] }}
      />
      <Modal
        open={deleteTarget !== null}
        title="删除账号"
        okText="确认删除"
        okButtonProps={{ danger: true, disabled: !deletionView.canConfirm }}
        confirmLoading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onOk={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        destroyOnClose
      >
        {deleteTarget === null ? null : (
          <Space direction="vertical" size="middle" className="full-width">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="邮箱">{deleteTarget.email}</Descriptions.Item>
              <Descriptions.Item label="用户名">
                {getUserDisplayName(deleteTarget.display_name, deleteTarget.email)}
              </Descriptions.Item>
              <Descriptions.Item label="角色">
                {roleOptions.find((option) => option.value === deleteTarget.role)?.label ?? deleteTarget.role}
              </Descriptions.Item>
            </Descriptions>

            {impactQuery.isLoading ? <Spin size="small" /> : null}
            {impactQuery.error ? (
              <Alert type="error" showIcon title="无法评估删除影响" description={impactQuery.error.message} />
            ) : null}

            {/* 不可删时：先给一句原因，再给逐条清单。清单才是管理员真正需要的信息。 */}
            {deletionView.refusalReason ? (
              <Alert
                type="warning"
                showIcon
                title="这个账号不能删除"
                description={
                  <Space direction="vertical" size={4}>
                    <span>{deletionView.refusalReason}</span>
                    {deletionView.blocking.length > 0 ? (
                      <ul className="deletion-impact-list">
                        {deletionView.blocking.map((item) => (
                          <li key={item.label}>{item.label}：{item.count} 条</li>
                        ))}
                      </ul>
                    ) : null}
                    {deletionView.blocking.length > 0 ? (
                      <span>
                        如果这个人已经离开，把角色改成「查看者」即可收回操作权限，历史记录仍然保留。
                      </span>
                    ) : null}
                  </Space>
                }
              />
            ) : null}

            {deletionView.canConfirm ? (
              <Alert
                type="error"
                showIcon
                title="删除后不可恢复"
                description={
                  <Space direction="vertical" size={4}>
                    <span>这个账号没有业务记录，可以安全删除。删除后本人将无法登录。</span>
                    {deletionView.cascade.length > 0 ? (
                      <span>
                        会一并删除：
                        {deletionView.cascade.map((item) => `${item.label} ${item.count} 条`).join('、')}
                      </span>
                    ) : null}
                    {deletionView.nullify.length > 0 ? (
                      <span>
                        会保留但作者置空：
                        {deletionView.nullify.map((item) => `${item.label} ${item.count} 条`).join('、')}
                      </span>
                    ) : null}
                  </Space>
                }
              />
            ) : null}
          </Space>
        )}
      </Modal>
      <Modal
        open={resetTarget !== null}
        title={resetResult ? '临时密码已生效' : '重置密码'}
        okText="设置临时密码"
        okButtonProps={{ disabled: tempPasswordError !== null }}
        confirmLoading={resetPasswordMutation.isPending}
        onCancel={resetResult?.reset_self ? () => { void leaveAfterSelfReset() } : closeResetModal}
        footer={resetResult ? (
          <Space>
            {resetResult.reset_self ? (
              <Button type="primary" onClick={() => { void leaveAfterSelfReset() }}>去重新登录</Button>
            ) : (
              <Button type="primary" onClick={closeResetModal}>我已转交，关闭</Button>
            )}
          </Space>
        ) : undefined}
        onOk={() => {
          if (resetTarget && tempPasswordError === null) {
            resetPasswordMutation.mutate({ userId: resetTarget.id, password: tempPassword })
          }
        }}
        destroyOnClose
      >
        {resetTarget === null ? null : (
          <Space direction="vertical" size="middle" className="full-width">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="邮箱">{resetTarget.email}</Descriptions.Item>
              <Descriptions.Item label="用户名">
                {getUserDisplayName(resetTarget.display_name, resetTarget.email)}
              </Descriptions.Item>
            </Descriptions>

            {resetResult ? (
              <>
                <Alert
                  type="success"
                  showIcon
                  title="这是唯一一次显示这个密码"
                  description={
                    <Space direction="vertical" size={4} className="full-width">
                      <span>平台只保存密码的哈希，关掉弹窗后谁也查不出它是什么。请现在就复制并通过可信渠道转交本人。</span>
                      <span>已退出该账号的登录会话：{resetResult.sessions_revoked} 个。</span>
                      <span>请提醒本人：登录后到「个人中心 → 修改密码」改成只有他自己知道的密码。</span>
                    </Space>
                  }
                />
                <Space>
                  <Text code className="temp-password-value">{tempPassword}</Text>
                  <Button size="small" onClick={() => { void copyTempPassword(tempPassword) }}>复制</Button>
                </Space>
                {resetResult.email_confirmed_at ? null : (
                  <Alert
                    type="warning"
                    showIcon
                    title="这个账号的邮箱还没验证，光有密码仍然登不进去"
                    description="重置密码不会顺带把邮箱标成已验证。请在账号列表里对该账号点一次「标记已验证」。"
                  />
                )}
                {resetResult.reset_self ? (
                  <Alert
                    type="info"
                    showIcon
                    title="你刚重置的是自己的密码"
                    description="你在所有设备上的登录态都已失效，请用这个临时密码重新登录。"
                  />
                ) : null}
              </>
            ) : (
              <>
                <Alert
                  type="warning"
                  showIcon
                  title="这是没有邮件服务时的找回密码方式"
                  description={
                    <Space direction="vertical" size={4} className="full-width">
                      <span>确认重置后：该账号在所有设备上的登录态立即失效，必须用新的临时密码重新登录。</span>
                      <span>临时密码只会显示一次，平台不保存明文；本次操作会记入管理员审计。</span>
                      <span>请先确认提出申请的人确实是账号本人，再通过可信渠道转交。</span>
                    </Space>
                  }
                />
                <div>
                  <Text strong>临时密码</Text>
                  <Space.Compact className="full-width temp-password-row">
                    <Input
                      value={tempPassword}
                      onChange={(event) => setTempPassword(event.target.value)}
                      placeholder="至少 8 个字符"
                      status={tempPasswordError ? 'error' : undefined}
                    />
                    <Button onClick={() => setTempPassword(generateTemporaryPassword())}>重新生成</Button>
                    <Button onClick={() => { void copyTempPassword(tempPassword) }}>复制</Button>
                  </Space.Compact>
                  {tempPasswordError ? <Text type="danger">{tempPasswordError}</Text> : (
                    <Text type="secondary">已自动生成，可直接使用，也可以改成你自己约定的密码。</Text>
                  )}
                </div>
                {resetTarget.email_confirmed_at ? null : (
                  <Alert
                    type="warning"
                    showIcon
                    title="这个账号的邮箱还没验证"
                    description="即使改了密码，他仍然会因为邮箱未验证而登不进去。核实归属后请一并点「标记已验证」。"
                  />
                )}
                {resetTarget.id === myProfileQuery.data?.id ? (
                  <Alert
                    type="info"
                    showIcon
                    title="这是你自己的账号"
                    description="重置后你会被从所有设备登出，需要用新的临时密码重新登录。"
                  />
                ) : null}
              </>
            )}
          </Space>
        )}
      </Modal>
    </div>
  )
}

function BatchesPage({ canCreateBatch, canManageBatch }: { canCreateBatch: boolean; canManageBatch: (batch: ReviewBatch) => boolean }) {
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<CreateBatchFormValues>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { message, modal } = AntApp.useApp()
  const batchesQuery = useQuery({ queryKey: ['batches'], queryFn: listBatches })
  const enabledModelsQuery = useQuery({
    queryKey: ['enabled-model-configs'],
    enabled: canCreateBatch,
    queryFn: listEnabledModelConfigs,
  })
  const modelNameById = useModelDisplayNameMap()
  const createMutation = useMutation({
    mutationFn: createBatch,
    onSuccess: (batch) => {
      message.success('批次已创建')
      setOpen(false)
      form.resetFields()
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
      navigate(`/batches/${batch.id}/import`)
    },
    onError: (error) => message.error(error.message),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteBatch,
    onSuccess: () => {
      message.success('批次已删除')
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
    },
    onError: (error) => message.error(error.message),
  })

  // 常用信息在宽屏完整展示；当内容区变窄时表格可横向滚动，固定的操作列仍始终可见。
  const columns: ColumnsType<ReviewBatchListItem> = [
    {
      title: '评审描述',
      dataIndex: 'name',
      width: 220,
      ellipsis: { showTitle: false },
      render: (name: string, record) => (
        <Link to={`/batches/${record.id}/dashboard`} title={name}>{name}</Link>
      ),
    },
    { title: '发布周期', dataIndex: 'week_code', width: 112 },
    {
      title: '项目组',
      dataIndex: 'workspace_names',
      key: 'workspace_names',
      width: 168,
      ellipsis: { showTitle: false },
      filters: buildWorkspaceFilters(batchesQuery.data ?? []),
      filterSearch: true,
      // 多项目组按"包含"判定：写成相等的话，跨组批次在任何单组筛选下都会消失。
      onFilter: (value, record) => matchesWorkspaceFilter(record, String(value)),
      render: (_value, record) => {
        const names = normalizeWorkspaceNames(record.workspace_names)
        // 历史批次（Excel 导入）确实没有项目组，如实留空，不编一个出来。
        if (names.length === 0) return <Text type="secondary">-</Text>
        return (
          <Tooltip title={names.join('、')}>
            <span>
              {names.map((name) => (
                <Tag key={name} color="blue" style={{ marginInlineEnd: 4 }}>{name}</Tag>
              ))}
            </span>
          </Tooltip>
        )
      },
    },
    { title: '状态', dataIndex: 'status', width: 118, render: (status: BatchStatus) => <Tag color={statusColor(status)}>{batchStatusLabels[status]}</Tag> },
    { title: '代码基线', dataIndex: 'default_branch', width: 112, render: (value) => value || '-' },
    {
      title: '模型',
      dataIndex: 'ai_model_config_id',
      width: 132,
      render: (_value, record) => {
        const name = (record.ai_model_config_id ? modelNameById.get(record.ai_model_config_id) : null)
          ?? record.ai_model_snapshot?.display_name
        return name ? <Tag color="geekblue">{name}</Tag> : <Tag color="orange">未选择</Tag>
      },
    },
    { title: '创建人', dataIndex: 'creator_name', width: 120, ellipsis: true, render: (value: string | null) => value || '-' },
    { title: '创建时间', dataIndex: 'created_at', width: 172, render: (value) => new Date(value).toLocaleString() },
    {
      title: '操作',
      width: 84,
      fixed: 'right',
      render: (_value, record) => canManageBatch(record) ? (
        <Button
          danger
          size="small"
          loading={deleteMutation.isPending && deleteMutation.variables === record.id}
          onClick={() => {
            modal.confirm({
              title: '删除批次',
              content: `确定删除批次"${record.name}"（${record.week_code}）吗？该批次的全部需求、AI结果、人工确认和上传文件都会一起删除，且不可恢复。`,
              okText: '删除',
              okButtonProps: { danger: true },
              onOk: () => deleteMutation.mutate(record.id),
            })
          }}
        >
          删除
        </Button>
      ) : null,
    },
  ]

  return (
    <Space direction="vertical" size="large" className="page-stack">
      <PageTitle
        title="评审列表"
        extra={canCreateBatch ? (
          <Button
            type="primary"
            onClick={() => {
              form.resetFields()
              form.setFieldValue('week_code_parts', getTodayWeekCodeParts())
              setOpen(true)
            }}
          >
            创建代码评审
          </Button>
        ) : null}
      />
      <Table
        rowKey="id"
        loading={batchesQuery.isLoading}
        columns={columns}
        dataSource={batchesQuery.data ?? []}
        tableLayout="fixed"
        scroll={{ x: 1070 }}
        pagination={{ pageSize: 10, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100] }}
      />
      <Modal title="创建每周评审批次" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} confirmLoading={createMutation.isPending}>
        <Form
          form={form}
          layout="vertical"
          initialValues={{ week_code_parts: getTodayWeekCodeParts() }}
          onFinish={({ week_code_parts, ...rest }) => {
            const weekCode = buildWeekCode(week_code_parts ?? {})
            if (!weekCode) return
            createMutation.mutate({ ...rest, week_code: weekCode })
          }}
        >
          <Form.Item name="name" label="评审描述" rules={[{ required: true, message: '请输入评审描述' }]}>
            <Input placeholder="2026 年第 36 周需求评审" />
          </Form.Item>
          <Form.Item
            name="week_code_parts"
            label="发布周期"
            required
            extra="默认当天，可手动调整；年、月、日会自动拼接成 20260918 这种格式。同一周期可以有多个批次"
            rules={[
              {
                validator: async (_rule, value?: WeekCodeParts) => {
                  const weekCode = buildWeekCode(value ?? {})
                  if (!weekCode) throw new Error('请选择完整的发布周期（年 / 月 / 日）')
                  // V1.61：发布周期不再要求唯一。同一周期下本来就可能有多个批次
                  // （按模块拆、按代码基线拆、重跑一次评审），不该在创建这一步被挡住。
                },
              },
            ]}
          >
            <WeekCodeSelect />
          </Form.Item>
          <Form.Item name="default_branch" label="代码基线" rules={[{ required: true, message: '请选择代码基线' }]}>
            <Select placeholder="选择代码基线" options={defaultBranchOptions} />
          </Form.Item>
          <Form.Item
            name="ai_model_config_id"
            label="模型"
            rules={[{ required: true, message: '请选择模型' }]}
            extra={enabledModelsQuery.data && enabledModelsQuery.data.length === 0 ? '暂无已启用且已配置密钥的模型，请先在“模型管理”中配置。' : undefined}
          >
            <Select
              placeholder="只显示已启用且已配置 Key 的模型"
              loading={enabledModelsQuery.isLoading}
              options={(enabledModelsQuery.data ?? []).map((model) => ({
                value: model.id,
                label: `${model.display_name} / ${model.model_name}`,
              }))}
              notFoundContent="暂无可用模型"
            />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}

function BatchPage({ canManageBatch }: { canManageBatch: (batch: ReviewBatch) => boolean }) {
  const { batchId } = useParams()
  const batchQuery = useQuery({ queryKey: ['batch', batchId], enabled: Boolean(batchId), queryFn: () => getBatch(batchId!) })
  const location = useLocation()
  const navigate = useNavigate()

  if (!batchId) return <Navigate to="/batches" replace />
  if (batchQuery.isLoading) return <Spin />
  if (!batchQuery.data) return <Empty description="批次不存在" />

  const canManage = canManageBatch(batchQuery.data)
  const tabs = [
    { key: 'dashboard', label: '统计看板' },
    { key: 'import', label: '原始需求导入' },
    { key: 'ai-result', label: 'AI结果管理' },
    { key: 'reviews', label: '评审列表' },
  ]
  const activeKey = tabs.find((tab) => location.pathname.includes(`/${tab.key}`))?.key ?? 'dashboard'

  return (
    // 用 flex 容器代替 Space：页签下面紧跟着 Routes 渲染的内容，需要自己控制这段间距。
    <div className="page-stack batch-page">
      <PageTitle
        title={batchQuery.data.name}
        extra={<Tag color={statusColor(batchQuery.data.status)}>{batchStatusLabels[batchQuery.data.status]}</Tag>}
      />
      <Tabs className="batch-tabs" activeKey={activeKey} items={tabs} onChange={(key) => navigate(`/batches/${batchId}/${key}`)} />
      <Routes>
        <Route path="/" element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage batchId={batchId} canManage={canManage} />} />
        <Route path="import" element={<SourceImportPage batchId={batchId} batch={batchQuery.data} canManage={canManage} />} />
        <Route path="ai-result" element={<AiResultPage batchId={batchId} canManage={canManage} />} />
        <Route path="reviews" element={<ReviewListPage batchId={batchId} />} />
        <Route path="reviews/:storyId" element={<ReviewDetailPage batchId={batchId} canManage={canManage} />} />
        {/* Agent 运行详情：VIEWER 也能进入只读查看，取消按钮由 canManage 控制。 */}
        <Route path="agent-runs/:taskId" element={<AgentRunDetailPage canManage={canManage} />} />
      </Routes>
    </div>
  )
}

/**
 * 批次内的需求导入页（V1.20 修订）。
 *
 * 这一页回答的是「这个批次要分析哪一批需求」：选项目组 + 发布窗口，勾选需求，点确认。
 * **确认那一刻**平台才下一张导入单，由内网侧的 Worker 去取正文与附件并冻结进批次 ——
 * 此后分析读的都是这份快照，Linky 后续怎么改都不会让在跑的批次含义漂移。
 *
 * 看板（/stories）是实时的、只读的；这里是冻结的、一次性的。两者刻意不共用同一个按钮。
 */
function SourceImportPage({ batchId, batch, canManage }: { batchId: string; batch: ReviewBatch; canManage: boolean }) {
  const [selected, setSelected] = useState<string[]>(() => getPendingLinkyAnalysisSelection(batchId)?.storyCodes ?? [])
  const [scope, setScope] = useState<{ workspaceName: string | null; releaseWindow: string | null }>(() => {
    const pending = getPendingLinkyAnalysisSelection(batchId)
    return {
      workspaceName: pending?.workspaceName ?? null,
      releaseWindow: pending?.releaseWindow ?? null,
    }
  })
  /**
   * 选择本身尚未构成冻结事实，只在浏览器当前页签保存，供 AI 结果管理页的
   * 「开始分析」一次性消费。这样切换页签或刷新不会让人重新勾选，也不会把
   * 未确认的需求误写进数据库。
   */
  useEffect(() => {
    setPendingLinkyAnalysisSelection(
      batchId,
      scope.workspaceName === null
        ? null
        : { workspaceName: scope.workspaceName, releaseWindow: scope.releaseWindow, storyCodes: selected },
    )
  }, [batchId, scope, selected])
  /**
   * 已冻结清单走抽屉，不占页面高度。
   *
   * 这一页的主任务是"再挑一批需求"：清单是回头核对用的，无论摊开还是折叠，都要在最该
   * 操作的列表前面垫一块东西。抽屉里只放已冻结的需求本身。
   */
  const [snapshotOpen, setSnapshotOpen] = useState(false)
  const navigate = useNavigate()
  const storiesQuery = useQuery({ queryKey: ['stories', batchId], queryFn: () => listStories(batchId) })
  const importedStories = storiesQuery.data ?? []
  /** 已冻结的编号：交给选择器显示成"已勾选且不可取消"。 */
  const frozenStoryCodes = useMemo(
    () => (storiesQuery.data ?? []).map((story) => story.story_code),
    [storiesQuery.data],
  )
  /*
   * AI 侧的两个状态决定这一页还能不能改。
   *
   * queryKey 与 AI 结果管理页完全一致，所以两页共用同一份缓存，不会为了这个判断多打请求。
   */
  const aiImportsQuery = useQuery({ queryKey: ['ai-imports', batchId], queryFn: () => listAiImports(batchId) })
  const analysisJobQuery = useQuery({
    queryKey: ['analysis-job', batchId],
    queryFn: () => getLatestAnalysisJob(batchId),
    refetchInterval: (query) => (isActiveJob(query.state.data as AnalysisJob | null) ? 4000 : false),
  })
  const hasAiResult = (aiImportsQuery.data?.length ?? 0) > 0
  const analysisRunning = isActiveJob(analysisJobQuery.data)
  /**
   * 这一页为什么只读 —— 四个原因的处置动作完全不同，所以不合并成一句「只读」。
   *
   * 没权限要去找管理员；批次已完成要去统计看板重开；而后两个是**数据一致性**约束：冻结的
   * 需求集合就是那次 AI 分析的输入，分析在跑或已出结论之后再增删，历史结论就对不上它声称
   * 分析过的需求了。
   *
   * 后端本来就拒绝：`request_linky_batch_import` 对这两种情况分别抛 BATCH_READ_ONLY 和
   * ACTIVE_JOB_EXISTS。这里补的是页面侧 —— 之前它照常让人筛选、勾选、点「确认导入并冻结」，
   * 直到弹出一句原始错误码才知道这件事根本不允许。
   */
  const readOnlyReason: { type: 'warning' | 'info'; title: string; description: string } | null =
    !canManage
      ? { type: 'warning', title: '无管理权限', description: '只有管理员或该批次的创建者可以导入需求。' }
      : batch.status === 'COMPLETED'
        ? {
            type: 'warning',
            title: '批次已完成',
            description: '批次完成后默认只读，如需继续导入请先在统计看板重新打开批次。',
          }
        : hasAiResult
          ? {
              type: 'info',
              title: '本批次已产生 AI 结果，需求不能再改',
              description:
                '已冻结的需求集合是那份 AI 结果的输入。需要分析另一批需求时请新建批次，不要在已有结论的批次上增删需求。',
            }
          : analysisRunning
            ? {
                type: 'info',
                title: '分析任务正在运行，需求暂时不能改',
                description:
                  '分析读的是当前这份需求快照。等这次分析结束，或在「AI结果管理」里停止它之后，这一页会重新可用。',
              }
            : null
  const readOnly = readOnlyReason !== null
  const attachmentsQuery = useQuery({
    queryKey: ['review-story-attachments', batchId, importedStories.length],
    queryFn: () => listReviewStoryAttachments(importedStories.map((story) => story.id)),
    enabled: importedStories.length > 0,
  })
  const latestImportQuery = useQuery({
    queryKey: ['linky-batch-import', batchId],
    queryFn: () => getLatestLinkyBatchImport(batchId),
    // 有在途单子时才轮询：导入是秒级的，但要等 Worker 的一次轮询间隔。
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'QUEUED' || status === 'RUNNING' ? 2000 : false
    },
  })
  const latestImport = latestImportQuery.data ?? null
  const importing = latestImport?.status === 'QUEUED' || latestImport?.status === 'RUNNING'

  const frozenAttachments = attachmentsQuery.data ?? []
  const attachmentCountByStory = useMemo(() => {
    const counter = new Map<string, number>()
    for (const attachment of frozenAttachments) {
      counter.set(attachment.story_id, (counter.get(attachment.story_id) ?? 0) + 1)
    }
    return counter
  }, [frozenAttachments])
  const failureGroups = groupImportFailures(latestImport?.stories_failed ?? [])
  const failedCount = latestImport?.stories_failed.length ?? 0
  const importPercent =
    latestImport === null || latestImport.stories_total === 0
      ? 0
      : Math.round((latestImport.stories_committed / latestImport.stories_total) * 100)

  return (
    <div className="import-page">
      {readOnlyReason && !analysisRunning && !hasAiResult ? (
        <Alert
          type={readOnlyReason.type}
          showIcon
          title={readOnlyReason.title}
          description={readOnlyReason.description}
          action={
            readOnlyReason.type === 'info' ? (
              <Button size="small" onClick={() => navigate(`/batches/${batchId}/ai-result`)}>
                去 AI 结果管理
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {/*
        * 批次快照条：一行说完"这个批次现在冻结了什么"。
        *
        * 它替掉了「上一次导入」摘要加一段折叠清单的老排法 —— 两块回答的是同一个问题，叠在
        * 一起却先吃掉大半屏。数字直接读，逐条明细进抽屉；在途时下面那根细进度条是这一带
        * 唯一会动的东西。
        */}
      {importedStories.length > 0 || latestImport !== null ? (
        <section className="import-snapshot">
          <div className="import-snapshot__row">
            <div className="import-snapshot__metric">
              <span className="import-snapshot__value">{importedStories.length}</span>
              <span className="import-snapshot__unit">条需求</span>
            </div>
            {/*
              * 附件数量不在这里露。
              *
              * 附件是平台内部为了让 Agent 读到验收口径而做的搬运，使用者的决策里用不到这个数字；
              * 真要看某条需求带没带附件，「查看清单」抽屉里有逐条的附件列。
              */}
            {latestImport !== null ? (
              <div className="import-snapshot__last">
                <Tag color={IMPORT_STATUS_META[latestImport.status].color}>
                  {IMPORT_STATUS_META[latestImport.status].label}
                </Tag>
                <Text>
                  {latestImport.workspace_name}
                  {latestImport.release_window ? ` / ${latestImport.release_window}` : ''}
                </Text>
                <Text type="secondary">
                  {new Date(latestImport.finished_at ?? latestImport.created_at).toLocaleString()}
                  {' · '}
                  勾选 {latestImport.stories_total} 条
                </Text>
              </div>
            ) : null}
            {failedCount > 0 ? (
              /*
               * 失败只在这里露一个带 Tooltip 的小标记。
               *
               * 原来是一整块黄色 Alert 铺满整行，写着 LINKY_IMPORT_STORY_* 原始码 ——
               * 占的面积和它携带的信息量完全不成比例。这里只回答"有几条、什么原因"，
               * 逐条编号已经不再展示：失败的需求本来就没进快照，重新勾选一次即可。
               */
              <Tooltip
                title={failureGroups
                  .map(
                    (group) =>
                      `${String(group.storyCodes.length)} 条 · ${describeLinkyError(`${group.code} ${group.message}`)}`,
                  )
                  .join('\n')}
              >
                <Tag color="warning" className="import-snapshot__warning">
                  {failedCount} 条未导入
                </Tag>
              </Tooltip>
            ) : null}
            {!readOnly && importedStories.length > 0 ? (
              <Button
                size="small"
                className="import-snapshot__action"
                onClick={() => setSnapshotOpen(true)}
              >
                查看清单
              </Button>
            ) : null}
          </div>
          {importing ? <Progress percent={importPercent} status="active" size="small" /> : null}
        </section>
      ) : null}

      {latestImport?.error_code ? (
        <Alert
          type="error"
          showIcon
          title="导入失败"
          description={describeLinkyError(`${latestImport.error_code} ${latestImport.error_message ?? ''}`)}
        />
      ) : null}

      {readOnly ? (
        /*
         * 只读时把已冻结的清单直接摊在页面上。
         *
         * 这个状态下页面只剩「这批需求是什么」一件事可看。让人先看懂一条一行的快照条、
         * 再去点「查看清单」开抽屉，是把唯一的内容藏在一次点击后面。
         */
        <section className="ai-panel">
          <div className="ai-panel__head">
            <span className="ai-panel__title">本批次需求</span>
          </div>
          <FrozenStoryTable
            stories={importedStories}
            loading={storiesQuery.isLoading || attachmentsQuery.isFetching}
            attachmentCountByStory={attachmentCountByStory}
          />
        </section>
      ) : latestImportQuery.isPending || aiImportsQuery.isPending || analysisJobQuery.isPending ? (
        /*
         * 三条前置查询都回来之后再挂选择器。
         *
         * 一是选择器的初始项目组只在挂载时读一次，先挂载再补数据会让已经导入过的批次仍然
         * 看到门禁；二是 AI 侧那两条决定这一页是否只读，缺了它们会先闪一屏"可以操作"的界面，
         * 用户点下去才发现不允许。
         */
        <Spin />
      ) : (
        <LinkyStoryPicker
          selectable
          selectedCodes={selected}
          onSelectionChange={(codes) => setSelected(codes)}
          onScopeChange={setScope}
          /*
           * 沿用上一张导入单的口径。
           *
           * 只认 `linky_batch_import` 里的 workspace_name：它是 Worker 校验过的真实 Linky 项目组。
           * 不去拿 review_story.project_name 兜底 —— Excel 时代的批次那一列是人填的文本，
           * 对不上任何工作区时会把列表筛成 0 条，比老老实实显示门禁更糟。
           */
          initialWorkspaceName={latestImport?.workspace_name ?? null}
          initialReleaseWindow={latestImport?.release_window ?? null}
          /*
           * 已经冻结进本批次的需求：显示成已勾选且不可取消。
           *
           * 这一页只能往批次里加需求，没有移除通道 —— 取消勾选改变不了任何事实，所以不给取消。
           */
          lockedCodes={frozenStoryCodes}
          actions={
            <Button
              type="primary"
              disabled={selected.length === 0 || scope.workspaceName === null}
              onClick={() => navigate(`/batches/${batchId}/ai-result`)}
            >
              确认，进入下一步
            </Button>
          }
        />
      )}

      <Drawer
        width={880}
        open={snapshotOpen}
        onClose={() => setSnapshotOpen(false)}
        title="导入需求"
      >
        <FrozenStoryTable
          stories={importedStories}
          loading={storiesQuery.isLoading || attachmentsQuery.isFetching}
          attachmentCountByStory={attachmentCountByStory}
        />
      </Drawer>
    </div>
  )
}

/**
 * 已冻结需求清单。抽屉和只读态的页面主体共用同一份列定义。
 *
 * 之所以抽出来：这两处必须完全一致 —— 只读态摊在页面上的那份，就是「我上次到底冻结了
 * 哪些需求」的唯一答案，跟抽屉里那份列不同会让人以为是两批数据。
 */
function FrozenStoryTable({
  stories,
  loading,
  attachmentCountByStory,
}: {
  stories: ReviewStory[]
  loading: boolean
  attachmentCountByStory: Map<string, number>
}) {
  return (
    <Table<ReviewStory>
      rowKey="id"
      size="small"
      dataSource={stories}
      loading={loading}
      pagination={{ pageSize: 10, size: 'small', showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100], showTotal: (total) => `共 ${total} 条` }}
      locale={{ emptyText: <Empty description="这个批次还没有冻结任何需求" /> }}
      columns={[
        { title: '编码', dataIndex: 'story_code', width: 150 },
        { title: '名称', dataIndex: 'story_name', ellipsis: true },
        { title: '开发人员', dataIndex: 'owners_text', width: 130 },
        { title: '发布窗口', dataIndex: 'release_window', width: 120 },
        {
          title: '正文',
          width: 80,
          render: (_: unknown, row: ReviewStory) =>
            row.requirement_detail && row.requirement_detail.trim() !== '' ? (
              <Tag color="green">有</Tag>
            ) : (
              <Tag color="orange">无</Tag>
            ),
        },
        {
          title: '附件',
          width: 80,
          render: (_: unknown, row: ReviewStory) => {
            const count = attachmentCountByStory.get(row.id) ?? 0
            return count === 0 ? <Text type="secondary">—</Text> : <Text>{count} 个</Text>
          },
        },
      ]}
    />
  )
}


const IMPORT_STATUS_META: Record<
  LinkyBatchImportRequest['status'],
  { label: string; color: string }
> = {
  QUEUED: { label: '排队中', color: 'blue' },
  RUNNING: { label: '导入中', color: 'blue' },
  SUCCEEDED: { label: '已完成', color: 'green' },
  FAILED: { label: '失败', color: 'red' },
}

const ACTIVE_JOB_STATUSES: AnalysisJob['status'][] = ['QUEUED', 'PREPARING_CODE', 'PREPARING_SCOPE', 'PROCESSING', 'FINALIZING']

function isActiveJob(job: AnalysisJob | null | undefined) {
  return Boolean(job && ACTIVE_JOB_STATUSES.includes(job.status))
}

function formatDuration(startedAt: string | null, finishedAt: string | null) {
  if (!startedAt) return '—'
  const start = new Date(startedAt).getTime()
  const end = finishedAt ? new Date(finishedAt).getTime() : Date.now()
  let seconds = Math.max(0, Math.floor((end - start) / 1000))
  const hh = Math.floor(seconds / 3600)
  seconds -= hh * 3600
  const mm = Math.floor(seconds / 60)
  const ss = seconds - mm * 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}`
}

/**
 * 「待准备仓库」提示用的白名单。
 *
 * 它只驱动一句提示文案（哪些仓还没出现在快照里），真正的准入在 Worker 的
 * `REPOSITORIES` 与数据库的 `analysis_repository_catalog()`。修改仓库配置时使用
 * `npm run repositories:apply` 统一更新生成区，不要只改这里的显示清单。
 */
// <repository-catalog:generated:start>
const REQUIRED_REPOSITORIES = [
  'kdmanage-backend',
  'kdmanage-frontend',
  'kwork-server',
  'tmanage-backend',
  'tmanage-frontend',
]
// <repository-catalog:generated:end>

/**
 * AI 自动分析卡片：主入口。
 * - 前置条件校验（权限、批次未完成、分支、模型、密钥、需求、无运行任务、无既有 AI 结果）。
 * - 历史批次可补选模型。
 * - 运行中每 4 秒轮询任务、快照、逐需求任务。
 * - 展示仓库快照、retrieval/analysis 进度、处理中需求、运行时长、错误码与可重试提示、按原 Commit 重试。
 */
function AutoAnalysisSection({
  batch,
  storyCount,
  canManage,
  hasExistingAiResult,
  analysisCompletedAt,
}: {
  batch: ReviewBatch
  storyCount: number
  canManage: boolean
  hasExistingAiResult: boolean
  analysisCompletedAt: string | null
}) {
  const { message, modal } = AntApp.useApp()
  const queryClient = useQueryClient()
  const [supplementalModelId, setSupplementalModelId] = useState<string>()
  const [commitWindowDays, setCommitWindowDays] = useState<7 | 14 | 21 | 28>(21)
  const [pendingSelection, setPendingSelection] = useState(() => getPendingLinkyAnalysisSelection(batch.id))
  const [snapshotOpen, setSnapshotOpen] = useState(false)

  const latestImportQuery = useQuery({
    queryKey: ['linky-batch-import', batch.id],
    queryFn: () => getLatestLinkyBatchImport(batch.id),
    refetchInterval: (query) => {
      const request = query.state.data as LinkyBatchImportRequest | null | undefined
      return request?.status === 'QUEUED' || request?.status === 'RUNNING' || request?.analysis_status === 'PENDING'
        ? 2000
        : false
    },
  })
  const latestImport = latestImportQuery.data ?? null
  const importPreparing = Boolean(
    latestImport &&
      latestImport.analysis_context_version !== null &&
      (latestImport.status === 'QUEUED' ||
        latestImport.status === 'RUNNING' ||
        (latestImport.status === 'SUCCEEDED' && latestImport.analysis_status === 'PENDING')),
  )
  const importAutoStartFailed = Boolean(
    latestImport && (latestImport.status === 'FAILED' || latestImport.analysis_status === 'FAILED'),
  )

  const jobQuery = useQuery({
    queryKey: ['analysis-job', batch.id],
    queryFn: () => getLatestAnalysisJob(batch.id),
    refetchInterval: (query) =>
      isActiveJob(query.state.data as AnalysisJob | null) || importPreparing ? 2000 : false,
  })
  const job = jobQuery.data ?? null
  const jobActive = isActiveJob(job)

  const snapshotsQuery = useQuery({
    queryKey: ['analysis-snapshots', job?.id],
    enabled: Boolean(job?.id),
    queryFn: () => listRepositorySnapshots(job!.id),
    refetchInterval: jobActive ? 4000 : false,
  })
  const storyTasksQuery = useQuery({
    queryKey: ['analysis-story-tasks', job?.id],
    enabled: Boolean(job?.id),
    queryFn: () => listAnalysisStoryTasks(job!.id),
    refetchInterval: jobActive ? 4000 : false,
  })

  const enabledModelsQuery = useQuery({
    queryKey: ['enabled-model-configs'],
    enabled: canManage,
    queryFn: listEnabledModelConfigs,
  })
  const modelNameById = useModelDisplayNameMap()

  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['analysis-job', batch.id] })
    queryClient.invalidateQueries({ queryKey: ['linky-batch-import', batch.id] })
    queryClient.invalidateQueries({ queryKey: ['batch', batch.id] })
    queryClient.invalidateQueries({ queryKey: ['batch-workspace', batch.id] })
    queryClient.invalidateQueries({ queryKey: ['ai-imports', batch.id] })
    queryClient.invalidateQueries({ queryKey: ['batches'] })
  }, [queryClient, batch.id])

  const setModelMutation = useMutation({
    mutationFn: () => {
      if (!supplementalModelId) throw new Error('请选择本批次使用的模型')
      return setBatchModel(batch.id, supplementalModelId)
    },
    onSuccess: () => {
      message.success('已为本批次选择模型')
      invalidateAll()
    },
    onError: (error) => message.error(error.message),
  })

  const enqueueMutation = useMutation({
    mutationFn: async () => {
      if (pendingSelection) {
        const requestId = await requestLinkyBatchImportForAnalysis({
          batchId: batch.id,
          workspaceName: pendingSelection.workspaceName,
          releaseWindow: pendingSelection.releaseWindow,
          storyCodes: pendingSelection.storyCodes,
          commitWindowDays,
        })
        return { kind: 'IMPORT' as const, id: requestId }
      }
      const jobId = await enqueueAnalysisJob(batch.id, {
        analysisContextVersion: 2,
        commitWindowDays,
      })
      return { kind: 'JOB' as const, id: jobId }
    },
    onSuccess: (result) => {
      if (result.kind === 'IMPORT') {
        clearPendingLinkyAnalysisSelection(batch.id)
        setPendingSelection(null)
        message.info('开始分析')
        void latestImportQuery.refetch()
      } else {
        message.success(`已发起分析（${String(commitWindowDays)} 天分析窗口）`)
      }
      invalidateAll()
    },
    onError: (error) => message.error(describeLinkyError(error)),
  })

  const retryRequirementPreparationMutation = useMutation({
    mutationFn: () => {
      if (!latestImport) throw new Error('没有可重试的需求准备')
      return retryLinkyBatchImportForAnalysis(latestImport.id)
    },
    onSuccess: () => {
      message.info('开始分析')
      void latestImportQuery.refetch()
      invalidateAll()
    },
    onError: (error) => message.error(describeLinkyError(error)),
  })

  const retryMutation = useMutation({
    mutationFn: () => {
      if (!job) throw new Error('没有可重试的任务')
      return retryAnalysisJob(job.id)
    },
    onSuccess: () => {
      message.success('已按原 Commit 快照重试')
      invalidateAll()
    },
    onError: (error) => message.error(error.message),
  })

  // V1.15：停止整个分析任务。停止后 Job 立刻是终态，未开始的需求不再被领取；
  // 在跑的 attempt 收到取消意图后在一个心跳周期内收敛，已提交的结果保留。
  const cancelJobMutation = useMutation({
    mutationFn: () => {
      if (!job) throw new Error('没有可停止的任务')
      return requestJobCancel(job.id)
    },
    onSuccess: (result) => {
      if (result.already_terminal) {
        message.info('该分析任务已经结束，无需停止')
      } else {
        message.success(
          result.cancelled_attempts > 0
            ? `已停止分析任务，正在收敛 ${String(result.cancelled_attempts)} 个运行中的 Agent 尝试`
            : '已停止分析任务',
        )
      }
      invalidateAll()
    },
    onError: (error) => message.error(error.message),
  })

  const confirmCancelJob = () => {
    modal.confirm({
      title: '停止这次分析任务？',
      content:
        '已经完成的需求结果会保留，正在运行的 Agent 尝试会被取消，未开始的需求不再执行。停止后需要重新发起分析，此操作不可撤销。',
      okText: '停止分析',
      okButtonProps: { danger: true },
      cancelText: '继续运行',
      onOk: () => cancelJobMutation.mutateAsync(),
    })
  }

  // 运行中每秒刷新一次运行时长展示
  const [, forceTick] = useState(0)
  useEffect(() => {
    if (!jobActive) return
    const timer = setInterval(() => forceTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [jobActive])

  const branchSupported = isSupportedDefaultBranch(batch.default_branch)
  const enabledModels = enabledModelsQuery.data ?? []
  // 实际确认所选模型仍在“已启用 + 已配置密钥”列表中（后端 has_api_key 已核验 Vault 存在）。
  const selectedModelEnabled = Boolean(
    batch.ai_model_config_id &&
      enabledModels.some((m) => m.id === batch.ai_model_config_id && m.enabled && m.has_api_key),
  )
  const modelReady = Boolean(batch.ai_model_config_id) && selectedModelEnabled
  const batchCompleted = batch.status === 'COMPLETED'

  // 自动分析成功后刷新导入/工作区（活动轮询停止的临界点）。
  const prevStatusRef = useRef<AnalysisJob['status'] | null>(null)
  const prevImportRef = useRef<{ id: string; status: LinkyBatchImportRequest['status']; analysisStatus: LinkyBatchImportRequest['analysis_status'] } | null>(null)
  useEffect(() => {
    const current = job?.status ?? null
    if (prevStatusRef.current && prevStatusRef.current !== 'SUCCEEDED' && current === 'SUCCEEDED') {
      invalidateAll()
    }
    prevStatusRef.current = current
  }, [job?.status, invalidateAll])
  useEffect(() => {
    if (!latestImport || latestImport.analysis_context_version === null) return
    const previous = prevImportRef.current
    const changed =
      previous?.id === latestImport.id &&
      (previous.status !== latestImport.status || previous.analysisStatus !== latestImport.analysis_status)
    if (changed && (latestImport.status === 'SUCCEEDED' || latestImport.status === 'FAILED' || latestImport.analysis_status === 'FAILED')) {
      invalidateAll()
    }
    prevImportRef.current = {
      id: latestImport.id,
      status: latestImport.status,
      analysisStatus: latestImport.analysis_status,
    }
  }, [latestImport, invalidateAll])

  const hasSelectedRequirements = storyCount > 0 || pendingSelection !== null
  const preconditions = [
    { label: '有管理该批次的权限', ok: canManage },
    { label: '批次未完成', ok: !batchCompleted },
    { label: '已选择受支持分支', ok: branchSupported },
    { label: '已选择可用模型（启用且已配置密钥）', ok: modelReady },
    { label: '请先在“原始需求导入”选择至少一条需求', ok: hasSelectedRequirements },
    { label: '需求快照正在准备，请勿重复开始', ok: !importPreparing },
    { label: '当前没有运行中的分析任务', ok: !jobActive },
    { label: '当前批次尚未产生 AI 结果', ok: !hasExistingAiResult },
  ]
  const canStart = preconditions.every((item) => item.ok)

  const snapshots = snapshotsQuery.data ?? []
  const storyTasks = storyTasksQuery.data ?? []
  const agentDoneCount = storyTasks.filter((task) => task.agent_status === 'SUCCEEDED').length
  const processingStories = storyTasks.filter((task) => task.agent_status === 'RUNNING')
  const selectedStoryCount = storyCount || (importPreparing ? latestImport?.stories_total ?? 0 : pendingSelection?.storyCodes.length ?? 0)
  const totalStories = job?.total_stories || storyTasks.length || selectedStoryCount
  const modelConfigId = batch.ai_model_config_id ?? job?.model_config_id ?? null
  const modelDisplay =
    (modelConfigId ? modelNameById.get(modelConfigId) : null) ??
    batch.ai_model_snapshot?.display_name ??
    job?.model_snapshot?.display_name ??
    (modelConfigId ? '已选择模型' : '未选择')
  const configuredModelName = modelConfigId
    ? enabledModels.find((model) => model.id === modelConfigId)?.model_name
    : undefined
  const modelName =
    batch.ai_model_snapshot?.model_name ??
    job?.model_snapshot?.model_name ??
    configuredModelName ??
    ''

  const resolvedError = resolveAnalysisError(job?.error_code, job?.error_message)
  const errorMeta = resolvedError.meta
  const retryable =
    job?.status === 'FAILED' &&
    job.execution_engine === 'deepseek-harness-acp' &&
    errorMeta.retryable
  const retryableRequirementPreparation = Boolean(
    latestImport?.status === 'FAILED' &&
      latestImport.analysis_context_version !== null &&
      canManage &&
      !batchCompleted &&
      !hasExistingAiResult &&
      !jobActive,
  )
  const requirementPreparationFailed = Boolean(
    latestImport?.status === 'FAILED' && latestImport.analysis_context_version !== null,
  )

  /*
   * 状态色调只有四档，并且只由 Job 状态决定。
   *
   * 页面上所有会变色的东西（顶边那道 3px 色条、状态药丸、脉冲点）都读同一个 CSS 变量 ——
   * 以前是每处各自判断一次 status，改一处就会漏一处，出现"药丸说失败、进度条还是蓝的"。
   */
  const statusTone: 'idle' | 'running' | 'done' | 'failed' =
    importPreparing ? 'running' : job === null ? 'idle' : job.status === 'SUCCEEDED' ? 'done' : job.status === 'FAILED' ? 'failed' : 'running'
  const statusLabel = importPreparing ? '正在准备需求' : job ? analysisJobStatusLabels[job.status] ?? job.status : '未开始'
  // 仓库总数一律读白名单长度。原来这里写死 4，而白名单有 5 个仓：结果是"全部就绪"永远
  // 不变绿，而少一个仓时"待准备"提示又已经消失。
  const snapshotTotal = REQUIRED_REPOSITORIES.length
  const pendingRepositories = REQUIRED_REPOSITORIES.filter(
    (name) => !snapshots.some((snapshot) => snapshot.repository_name === name),
  )
  const agentPercent = totalStories ? Math.round((agentDoneCount / totalStories) * 100) : 0

  return (
    <section className={`analysis-console analysis-console--${statusTone}`}>
      <header className="analysis-console__head">
        <div className="analysis-console__heading">
          <h3 className="analysis-console__title">自动 AI 分析</h3>
        </div>
        <div className="analysis-console__state">
          <span className="analysis-pill">
            <span className="analysis-pill__dot" aria-hidden="true" />
            {statusLabel}
          </span>
          {job ? (
            <span className="analysis-console__runtime">
              已运行 <strong>{formatDuration(job.started_at, job.finished_at)}</strong>
            </span>
          ) : null}
          {analysisCompletedAt ? (
            <span className="analysis-console__runtime">
              分析时间 <strong>{new Date(analysisCompletedAt).toLocaleString()}</strong>
            </span>
          ) : null}
        </div>
      </header>

      <dl className="analysis-facts">
        <div className="analysis-facts__item">
          <dt>代码基线分支</dt>
          <dd className="analysis-facts__mono">{batch.default_branch ?? '未选择'}</dd>
        </div>
        <div className="analysis-facts__item">
          <dt>本批次需求</dt>
          <dd>
            {selectedStoryCount}
            <span className="analysis-facts__unit"> 条</span>
          </dd>
        </div>
        <div className="analysis-facts__item">
          <dt>分析模型</dt>
          <dd title={modelName ? `${modelDisplay} / ${modelName}` : modelDisplay}>
            {modelDisplay}
            {modelName ? <span className="analysis-facts__unit"> / {modelName}</span> : null}
          </dd>
        </div>
      </dl>

      {!batch.ai_model_config_id && canManage && !batchCompleted && !hasExistingAiResult ? (
        <Alert
          type="warning"
          showIcon
          title="该批次尚未选择分析模型"
          description={
            <Space direction="vertical" className="full-width">
              <Text type="secondary">历史批次允许在首次开始分析前补选一次模型。</Text>
              <Space wrap>
                <Select
                  placeholder="选择已启用且已配置 Key 的模型"
                  style={{ minWidth: 260 }}
                  loading={enabledModelsQuery.isLoading}
                  value={supplementalModelId}
                  onChange={setSupplementalModelId}
                  options={enabledModels.map((model) => ({
                    value: model.id,
                    label: `${model.display_name} / ${model.model_name}`,
                  }))}
                  notFoundContent="暂无可用模型"
                />
                <Button type="primary" loading={setModelMutation.isPending} disabled={!supplementalModelId} onClick={() => setModelMutation.mutate()}>
                  保存模型
                </Button>
              </Space>
            </Space>
          }
        />
      ) : null}

      {batch.ai_model_config_id && !selectedModelEnabled && canManage && !batchCompleted && !hasExistingAiResult ? (
        <Alert
          type="error"
          showIcon
          title="所选模型当前不可用"
          description="该批次绑定的模型已被停用或缺少 API Key（Vault 中无记录）。请在“模型管理”中重新启用或配置密钥后再开始分析。"
        />
      ) : null}

      {importAutoStartFailed ? (
        <Alert
          type="error"
          showIcon
          title={latestImport?.status === 'FAILED' ? '需求准备失败' : '需求已冻结，但自动开始分析失败'}
          description={describeLinkyError(
            latestImport?.status === 'FAILED'
              ? `${latestImport.error_code ?? ''} ${latestImport.error_message ?? ''}`
              : `${latestImport?.analysis_error_code ?? ''} ${latestImport?.analysis_error_message ?? ''}`,
          )}
        />
      ) : null}

      <div className="analysis-actions">
        {canManage && !hasExistingAiResult && !jobActive && !importPreparing && !requirementPreparationFailed ? (
          <Select<7 | 14 | 21 | 28>
            value={commitWindowDays}
            className="analysis-actions__window"
            options={[
              { value: 7, label: '分析窗口 7 天' },
              { value: 14, label: '分析窗口 14 天' },
              { value: 21, label: '分析窗口 21 天' },
              { value: 28, label: '分析窗口 28 天' },
            ]}
            onChange={setCommitWindowDays}
          />
        ) : null}
        <Button
          type="primary"
          disabled={requirementPreparationFailed ? !retryableRequirementPreparation : !canStart}
          loading={requirementPreparationFailed ? retryRequirementPreparationMutation.isPending : enqueueMutation.isPending}
          onClick={() => {
            if (requirementPreparationFailed) {
              retryRequirementPreparationMutation.mutate()
            } else {
              enqueueMutation.mutate()
            }
          }}
        >
          {importPreparing ? '正在准备需求' : requirementPreparationFailed ? '重试准备' : '开始分析'}
        </Button>
        {canManage && jobActive ? (
          <Button danger loading={cancelJobMutation.isPending} onClick={confirmCancelJob}>
            停止分析
          </Button>
        ) : null}
      </div>

      {job ? (
        <>
          <div className="analysis-progress">
            <div className="analysis-progress__panel">
              <span className="analysis-progress__label">代码准备</span>
              <span className="analysis-progress__value">
                {snapshots.length}
                <span className="analysis-progress__total">/{snapshotTotal} 仓库</span>
              </span>
              {/* 分段条而不是百分比进度条：仓库是可数的离散对象，5 格就是 5 个仓。 */}
              <div className="analysis-progress__segments" aria-hidden="true">
                {REQUIRED_REPOSITORIES.map((name) => (
                  <span
                    key={name}
                    className={snapshots.some((snapshot) => snapshot.repository_name === name) ? 'is-done' : ''}
                  />
                ))}
              </div>
              <span className="analysis-progress__hint">
                {pendingRepositories.length > 0
                  ? `待准备：${pendingRepositories.join('、')}`
                  : '全部仓库已冻结在精确 Commit'}
                {snapshots.length > 0 ? (
                  /*
                   * 仓库快照从主流程里撤掉，挪进这里的悬浮明细。
                   *
                   * 它是"出了问题才要核对"的东西 —— 五行 Commit 摆在页面中间，日常只是把
                   * 真正要看的「逐需求 Agent 任务」推到屏幕外。上面那句"全部仓库已冻结在精确
                   * Commit"已经把结论说完了，SHA 留给需要它的人点开看。
                   */
                  <>
                    <Button type="link" size="small" className="analysis-progress__detail" onClick={() => setSnapshotOpen(true)}>
                      查看 Commit
                    </Button>
                    <Modal
                      centered
                      destroyOnHidden
                      footer={<Button onClick={() => setSnapshotOpen(false)}>关闭</Button>}
                      open={snapshotOpen}
                      title="仓库快照"
                      width="min(760px, calc(100vw - 48px))"
                      onCancel={() => setSnapshotOpen(false)}
                    >
                      <div className="analysis-snapshot-dialog__table">
                        <Table<AnalysisRepositorySnapshot>
                          rowKey="id"
                          size="small"
                          pagination={false}
                          scroll={{ x: 710 }}
                          tableLayout="fixed"
                          dataSource={snapshots}
                          columns={[
                            { title: '仓库', dataIndex: 'repository_name', width: 180 },
                            { title: '分支', dataIndex: 'requested_branch', width: 120 },
                            {
                              title: 'Commit',
                              dataIndex: 'commit_sha',
                              width: 130,
                              render: (sha: string) => <Text code>{sha.slice(0, 12)}</Text>,
                            },
                            {
                              title: 'Subject',
                              dataIndex: 'commit_subject',
                              width: 280,
                              ellipsis: true,
                              render: (value) => value || '-',
                            },
                          ]}
                        />
                      </div>
                    </Modal>
                  </>
                ) : null}
              </span>
            </div>
          </div>

          {/* 逐需求任务列表：每行提供进入 Agent 运行详情的入口（VIEWER 也可查看，只读）。 */}
          <div className="analysis-panel">
            <div className="analysis-panel__head">
              <span className="analysis-panel__title">逐需求 Agent 任务</span>
              {/*
                * 需求完成度只在这里出现一次。
                *
                * 原来上面还有一块「Agent 审核完成 2/2 · 100%」，和这张表的状态列说的是同一件事 ——
                * 两处一起改、一起刷新，读的人还得对一遍是不是一致。留表格：它多了逐条状态和
                * 「运行详情」入口，是那块面板给不了的。
                */}
              <span className="analysis-panel__meta">
                已完成 {agentDoneCount}/{totalStories}
                {processingStories.length > 0
                  ? ` · 处理中 ${processingStories.map((task) => taskStoryLabel(task)).join('、')}`
                  : ` · ${agentPercent}%`}
              </span>
            </div>
            <Table<AnalysisStoryTaskWithStory>
              rowKey="id"
              size="small"
              pagination={{
                size: 'small',
                defaultPageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: [10, 20, 50, 100],
                showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条 / 共 ${total} 个需求`,
              }}
              loading={storyTasksQuery.isLoading}
              locale={{ emptyText: '逐需求任务准备中' }}
              dataSource={storyTasks}
              columns={[
                { title: '需求', render: (_value, task) => taskStoryLabel(task) },
                {
                  title: 'Agent 状态',
                  dataIndex: 'agent_status',
                  width: 140,
                  filters: Object.entries(storyTaskStatusLabels).map(([value, text]) => ({ value, text })),
                  onFilter: (value, task) => task.agent_status === value,
                  render: (status: AnalysisStoryTaskWithStory['agent_status']) => (
                    <Tag color={status === 'SUCCEEDED' ? 'green' : status === 'FAILED' ? 'red' : status === 'RUNNING' ? 'processing' : 'default'}>
                      {storyTaskStatusLabels[status] ?? status}
                    </Tag>
                  ),
                },
                {
                  title: '操作',
                  width: 120,
                  render: (_value, task) => (
                    <Link to={`/batches/${batch.id}/agent-runs/${task.id}`}>运行详情</Link>
                  ),
                },
              ]}
            />
          </div>

          {/* 失败与重试 */}
          {job.status === 'FAILED' ? (
            <Alert
              type="error"
              showIcon
              title={`分析失败：${errorMeta.title}`}
              description={
                <Space direction="vertical" className="full-width" size="small">
                  <Text>
                    <Text strong>原因：</Text>
                    {errorMeta.reason}
                  </Text>
                  <Text>
                    <Text strong>处理建议：</Text>
                    {errorMeta.suggestion}
                  </Text>
                  <Tag color={retryable ? 'green' : 'orange'}>
                    {retryable ? '处理根因后可按原 Commit 重试' : '不建议直接重试'}
                  </Tag>
                  <details className="analysis-tech-details">
                    <summary>技术详情</summary>
                    <Space direction="vertical" size={4} className="mt-sm full-width">
                      <Text type="secondary">
                        错误码：<Text code>{resolvedError.code}</Text>
                        {resolvedError.originalCode && resolvedError.originalCode !== resolvedError.code
                          ? <>（数据库原始码：<Text code>{resolvedError.originalCode}</Text>）</>
                          : null}
                      </Text>
                      <Text code copyable>{job.error_message ?? '无额外技术信息'}</Text>
                    </Space>
                  </details>
                  {canManage ? (
                    <Button
                      danger
                      loading={retryMutation.isPending}
                      disabled={!retryable}
                      onClick={() => retryMutation.mutate()}
                    >
                      按原 Commit 重试
                    </Button>
                  ) : null}
                </Space>
              }
            />
          ) : null}

        </>
      ) : null}
    </section>
  )
}

function taskStoryLabel(task: AnalysisStoryTaskWithStory) {
  // 优先展示需求编号（join review_story）；缺失时退化为短 story_id。
  return task.review_story?.story_code ?? task.story_id.slice(0, 8)
}
function AiResultPage({ batchId, canManage }: { batchId: string; canManage: boolean }) {
  const [resultMode, setResultMode] = useState<AiResultMode>('auto')
  const [file, setFile] = useState<File | null>(null)
  const [parsed, setParsed] = useState<Awaited<ReturnType<typeof parseAiWorkbook>> | null>(null)
  const [defaultBranch, setDefaultBranch] = useState<DefaultBranch>()
  const { message, modal } = AntApp.useApp()
  const queryClient = useQueryClient()
  const workspaceQuery = useBatchWorkspace(batchId)
  const aiImportsQuery = useQuery({ queryKey: ['ai-imports', batchId], queryFn: () => listAiImports(batchId) })
  const activeAiImport = aiImportsQuery.data?.find((item) => item.is_active) ?? null
  const lockedResultMode: AiResultMode | null = activeAiImport
    ? activeAiImport.import_file_id
      ? 'manual'
      : 'auto'
    : null
  const visibleResultMode = lockedResultMode ?? resultMode
  const setDefaultBranchMutation = useMutation({
    mutationFn: () => {
      if (!defaultBranch) throw new Error('请选择代码基线分支')
      return setBatchDefaultBranch(batchId, defaultBranch)
    },
    onSuccess: () => {
      message.success('代码基线分支已设置')
      queryClient.invalidateQueries({ queryKey: ['batch-workspace', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batch', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batches'] })
    },
    onError: (error) => message.error(error.message),
  })
  const importMutation = useMutation({
    mutationFn: async () => {
      if (!file || !parsed || !workspaceQuery.data) throw new Error('请先上传并解析AI结果文件')
      const { baseline_branch: baselineBranch, baseline_commit: baselineCommit, ai_model: aiModel } = parsed.batchInfo
      if (!baselineBranch || !baselineCommit || !aiModel || !parsed.analyzedAt) throw new Error('批次信息中的基线元数据未通过校验')

      const fileHash = await hashFile(file)
      const existingFile = await findImportFileByHash(batchId, 'AI_RESULT', fileHash)
      if (existingFile) throw new Error('该AI结果文件已导入，请不要重复上传')
      const storagePath = await uploadBatchFile(batchId, 'AI_RESULT', file)
      return confirmAiResultImport({
        batchId,
        fileName: file.name,
        storagePath,
        fileHash,
        templateVersion,
        baselineBranch,
        baselineCommit,
        aiModel,
        analyzedAt: parsed.analyzedAt,
        results: parsed.results,
        evidence: parsed.evidence,
      })
    },
    onSuccess: () => {
      message.success('AI结果已导入')
      setFile(null)
      setParsed(null)
      queryClient.invalidateQueries({ queryKey: ['batch-workspace', batchId] })
      queryClient.invalidateQueries({ queryKey: ['ai-imports', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batch', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batches'] })
    },
    onError: (error) => message.error(error.message),
  })

  if (workspaceQuery.isLoading || aiImportsQuery.isLoading) return <Spin />
  if (!workspaceQuery.data) return <Empty />
  if (aiImportsQuery.isError) {
    return <Alert type="error" showIcon title="AI 报告加载失败" description="暂时无法确认当前批次的 AI 结果来源，请刷新页面后重试。" />
  }

  const readOnly = !canManage || workspaceQuery.data.batch.status === 'COMPLETED'
  const alreadyImportedAi = Boolean(activeAiImport)
  const parsedErrorCount = parsed?.issues.filter((issue) => issue.level === 'error').length ?? 0

  return (
    <div className="ai-result-page">
      {readOnly ? <Alert type="warning" showIcon title={canManage ? '批次已完成' : '无管理权限'} description={canManage ? '批次完成后默认只读，如需继续导入或切换生效版本请先在统计看板重新打开批次。' : '只有管理员或该批次的创建者可以管理 AI 结果。'} /> : null}
      {!isSupportedDefaultBranch(workspaceQuery.data.batch.default_branch) && !alreadyImportedAi ? (
        <section className="ai-panel ai-panel--setup">
          <div className="ai-panel__head">
            <span className="ai-panel__title">请先设置代码基线分支</span>
            <span className="ai-panel__meta">导入 AI 结果后不可修改</span>
          </div>
          <div className="ai-panel__body">
            <Text type="secondary">该历史批次尚未配置受支持的分支。设置后才能下载 AI 模板或发起自动分析。</Text>
            <Space wrap>
              <Select placeholder="选择代码基线分支" options={defaultBranchOptions} value={defaultBranch} onChange={setDefaultBranch} disabled={readOnly} />
              <Button type="primary" disabled={readOnly || !defaultBranch} loading={setDefaultBranchMutation.isPending} onClick={() => setDefaultBranchMutation.mutate()}>
                保存分支
              </Button>
            </Space>
          </div>
        </section>
      ) : null}

      {!lockedResultMode ? (
        <section className="ai-mode">
          <div className="ai-mode__head">
            <div className="ai-mode__heading">
              <span className="ai-mode__title">选择 AI 结果处理方式</span>
            </div>
          </div>
          <Radio.Group
            className="ai-mode__grid"
            value={resultMode}
            onChange={(event) => setResultMode(event.target.value as AiResultMode)}
          >
            {AI_RESULT_MODE_LIST.map((option) => (
              <Radio
                key={option.value}
                value={option.value}
                className={`ai-mode__option${resultMode === option.value ? ' ai-mode__option--active' : ''}`}
              >
                <span className="ai-mode__option-title">{option.title}</span>
                <span className="ai-mode__option-desc">{option.description}</span>
                <span className="ai-mode__option-steps">{option.steps}</span>
              </Radio>
            ))}
          </Radio.Group>
        </section>
      ) : null}

      {visibleResultMode === 'auto' ? (
        <AutoAnalysisSection
          batch={workspaceQuery.data.batch}
          storyCount={workspaceQuery.data.stories.length}
          canManage={canManage}
          hasExistingAiResult={alreadyImportedAi}
          analysisCompletedAt={lockedResultMode === 'auto' ? activeAiImport?.analyzed_at ?? null : null}
        />
      ) : (
        <>
          <section className="ai-panel">
            <div className="ai-panel__head">
              <span className="ai-panel__title">第 1 步 · 下载 AI 填写模板</span>
              <span className="ai-panel__meta">批次信息 / 需求评审 / 代码证据 三个 Sheet</span>
            </div>
            <div className="ai-panel__body">
              <Text type="secondary">模板内嵌当前批次的 batch_id 与基线元数据，导入时会逐项校验，不能用别的批次的模板。</Text>
              <Button
                type="primary"
                disabled={!workspaceQuery.data.stories.length || !isSupportedDefaultBranch(workspaceQuery.data.batch.default_branch)}
                onClick={() => downloadAiTemplate(workspaceQuery.data.batch, workspaceQuery.data.stories)}
              >
                下载 AI 填写模板
              </Button>
            </div>
          </section>

          <section className="ai-panel">
            <div className="ai-panel__head">
              <span className="ai-panel__title">第 2 步 · 把三样东西交给 AI</span>
              <span className="ai-panel__meta">填写规范可一键复制</span>
            </div>
            <div className="ai-panel__body">
              <div className="ai-material-grid">
                {[
                  { title: 'AI 填写模板', desc: '上一步下载的 Excel 工作簿' },
                  { title: 'AI 填写规范', desc: '下方可复制的填写要求与枚举约束' },
                  { title: '待分析分支最新代码', desc: '指定分支 / Commit 下允许分析的代码目录' },
                ].map((item, index) => (
                  <div key={item.title} className="ai-material-card">
                    <span className="ai-material-index">{index + 1}</span>
                    <span className="ai-material-copy">
                      <span className="ai-material-title">{item.title}</span>
                      <span className="ai-material-desc">{item.desc}</span>
                    </span>
                  </div>
                ))}
              </div>
              <div className="ai-prompt">
                <div className="ai-prompt__head">
                  <span className="ai-prompt__title">AI 填写规范</span>
                  <Typography.Text copyable={{ text: aiFillPrompt }} className="ai-prompt__copy">
                    复制全文
                  </Typography.Text>
                </div>
                <pre className="ai-prompt__body">{aiFillPrompt}</pre>
              </div>
            </div>
          </section>

          {alreadyImportedAi ? (
            <Alert
              type="info"
              showIcon
              title="本批次已完成 AI 结果导入"
              description="一个批次只能成功导入一次 AI 结果。如需重新导入，请删除当前批次后重新创建并导入。"
            />
          ) : (
            <section className="ai-panel">
              <div className="ai-panel__head">
                <span className="ai-panel__title">第 3 步 · 上传并校验 AI 填写结果</span>
                <span className="ai-panel__meta">校验通过后才能导入</span>
              </div>
              <div className="ai-panel__body">
                <Upload.Dragger
                  accept=".xlsx,.xls"
                  maxCount={1}
                  className="ai-dropzone"
                  disabled={readOnly || !isSupportedDefaultBranch(workspaceQuery.data.batch.default_branch)}
                  beforeUpload={async (selectedFile) => {
                    const result = await parseAiWorkbook(selectedFile, workspaceQuery.data.batch, workspaceQuery.data.stories)
                    if (result.batchInfo.batch_id !== workspaceQuery.data.batch.id) {
                      setFile(null)
                      setParsed(null)
                      modal.warning({
                        title: '导入文件与当前批次不一致',
                        content: `当前选择的 AI 分析文件不是由批次“${workspaceQuery.data.batch.name}”导出的模板生成。请先下载当前批次的 AI 填写模板，使用该模板完成 AI 分析后再重新导入。`,
                        okText: '重新选择文件',
                      })
                      return Upload.LIST_IGNORE
                    }
                    setFile(selectedFile)
                    setParsed(result)
                    return false
                  }}
                  onRemove={() => {
                    setFile(null)
                    setParsed(null)
                  }}
                >
                  <span className="ai-dropzone__title">把 AI 填写后的 Excel 拖到这里，或点击选择</span>
                  <span className="ai-dropzone__hint">先校验 batch_id、模板版本、原始字段、AI 判断和代码证据，再允许导入。</span>
                </Upload.Dragger>
                {parsed ? (
                  <div className="ai-parse-result">
                    <div className="ai-parse-result__stats">
                      <div className="ai-parse-result__stat">
                        <span className="ai-parse-result__value">{parsed.results.length}</span>
                        <span className="ai-parse-result__label">条 AI 结果</span>
                      </div>
                      <div className="ai-parse-result__stat">
                        <span className="ai-parse-result__value">{parsed.evidence.length}</span>
                        <span className="ai-parse-result__label">条代码证据</span>
                      </div>
                      <div
                        className={`ai-parse-result__stat${parsedErrorCount > 0 ? ' ai-parse-result__stat--error' : ''}`}
                      >
                        <span className="ai-parse-result__value">{parsedErrorCount}</span>
                        <span className="ai-parse-result__label">个阻断错误</span>
                      </div>
                      <Button
                        type="primary"
                        className="ai-parse-result__action"
                        disabled={readOnly || hasErrors(parsed.issues)}
                        loading={importMutation.isPending}
                        onClick={() => importMutation.mutate()}
                      >
                        确认导入 AI 结果
                      </Button>
                    </div>
                    <IssuesCard issues={parsed.issues} />
                  </div>
                ) : null}
              </div>
            </section>
          )}
        </>
      )}

    </div>
  )
}

/**
 * 评审列表与详情页共用的完成度展示。
 *
 * 两段文字都必要：百分比回答"做了多少"，下面那行回答"基于几个验收点、还有几个待确认"。
 * 只给百分比的话，2 项里 1 项已实现（50%）和 20 项里 10 项已实现（50%）无法区分。
 */
function CompletenessCell({ value, analyzed }: { value: AcceptanceCompleteness | null; analyzed: boolean }) {
  // 没有逐项验收结论的两种情况必须分开说：一种是还没分析，一种是分析过但属于
  // V1.43 之前的历史格式。都写成「未分析」会让人以为任务没跑。
  if (!value) return <Tag>{analyzed ? '历史报告' : '未分析'}</Tag>

  return (
    <Tooltip title={completenessTooltip(value)}>
      <span className="completeness-metric">
        <span className="completeness-metric__value" style={{ color: completenessTone(value.percent) }}>{value.percent}%</span>
        <span className="completeness-metric__track">
          <span className="completeness-metric__fill" style={{ width: `${value.percent}%`, background: completenessTone(value.percent) }} />
        </span>
        <span className="completeness-metric__caption">
          {value.total} 项{value.counts.UNCERTAIN > 0 ? ` · 待确认 ${value.counts.UNCERTAIN}` : ''}
        </span>
      </span>
    </Tooltip>
  )
}

function ReviewListPage({ batchId }: { batchId: string }) {
  const [localColumnFilters, setLocalColumnFilters] = useState<Record<'storyCode' | 'storyName' | 'completeness' | 'evidence' | 'humanStatus', string[] | null>>({
    storyCode: null,
    storyName: null,
    completeness: null,
    evidence: null,
    humanStatus: null,
  })
  /** 勾选的需求 id。跨页保留（`preserveSelectedRowKeys`），用于下载报告。 */
  const [selectedStoryIds, setSelectedStoryIds] = useState<string[]>([])
  /**
   * 分页受控。
   *
   * 筛选由本组件自己做（见 `filteredRows`），所以 antd 不会在筛选变化时帮我们重置页码 ——
   * 不自己管的话，停在第 3 页时筛出 5 条会得到一张空表，表现就是"筛完什么都没有"。
   */
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [downloading, setDownloading] = useState(false)
  const { message } = AntApp.useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const workspaceQuery = useBatchWorkspace(batchId)
  const ownerOptions = useMemo(() => peopleFilterOptions(workspaceQuery.data?.stories, (story) => story.owners_text), [workspaceQuery.data])
  const requirementHandlerOptions = useMemo(() => peopleFilterOptions(workspaceQuery.data?.stories, (story) => story.requirement_handlers), [workspaceQuery.data])
  const testHandlerOptions = useMemo(() => peopleFilterOptions(workspaceQuery.data?.stories, (story) => story.test_handlers), [workspaceQuery.data])
  const statusOptions = useMemo(() => statusFilterOptions(workspaceQuery.data?.stories), [workspaceQuery.data])
  const getSingleSearchParam = (name: string) => {
    const values = new URLSearchParams(location.search).getAll(name)
    return values.length === 1 && values[0] ? values[0] : undefined
  }
  const verdictParam = getSingleSearchParam('verdict')
  const ownerParam = getSingleSearchParam('owner')
  const requirementHandlerParam = getSingleSearchParam('requirementHandler')
  const testHandlerParam = getSingleSearchParam('testHandler')
  const statusParam = getSingleSearchParam('status')
  const verdict = verdictParam && (
    verdictParam === 'UNANALYZED' || aiVerdictOptions.some((option) => option.value === verdictParam)
  ) ? verdictParam as AiVerdict | 'UNANALYZED' : undefined
  const owner = ownerParam && ownerOptions.some((option) => option.value === ownerParam) ? ownerParam : undefined
  const requirementHandler = requirementHandlerParam
    && requirementHandlerOptions.some((option) => option.value === requirementHandlerParam) ? requirementHandlerParam : undefined
  const testHandler = testHandlerParam
    && testHandlerOptions.some((option) => option.value === testHandlerParam) ? testHandlerParam : undefined
  const status = statusParam && statusOptions.some((option) => option.value === statusParam) ? statusParam : undefined
  const updateFilters = (changes: Partial<Record<GroupFilterKey | 'verdict', string | undefined>>) => {
    const searchParams = new URLSearchParams(location.search)
    Object.entries(changes).forEach(([name, value]) => {
      if (value) searchParams.set(name, value)
      else searchParams.delete(name)
    })
    const search = searchParams.toString()
    if (search === location.search.replace(/^\?/, '')) return
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' })
  }

  const rows = useMemo(() => {
    if (!workspaceQuery.data) return []
    const resultByStory = new Map(workspaceQuery.data.results.map((result) => [result.story_id, result]))
    const latestReviewByStory = new Map<string, BatchWorkspace['humanReviews'][number]>()
    workspaceQuery.data.humanReviews.forEach((review) => {
      const current = latestReviewByStory.get(review.story_id)
      if (!current || new Date(review.reviewed_at).getTime() > new Date(current.reviewed_at).getTime()) {
        latestReviewByStory.set(review.story_id, review)
      }
    })
    const evidenceCountByResult = new Map<string, number>()
    workspaceQuery.data.evidence.forEach((item) => evidenceCountByResult.set(item.ai_review_result_id, (evidenceCountByResult.get(item.ai_review_result_id) ?? 0) + 1))

    return workspaceQuery.data.stories.map((story) => {
      const result = resultByStory.get(story.id) ?? null
      const review = latestReviewByStory.get(story.id) ?? null
      return {
        story,
        result,
        review,
        evidenceCount: result ? evidenceCountByResult.get(result.id) ?? 0 : 0,
        /** 完成度在这里一次算完：列的渲染、排序、筛选都读同一个值，不会各算一遍。 */
        completeness: acceptanceCompleteness(result),
      }
    })
  }, [workspaceQuery.data])

  const toColumnFilters = (values: string[]) =>
    [...new Set(values)].sort((a, b) => a.localeCompare(b, 'zh-CN')).map((value) => ({ text: value, value }))

  /**
   * 筛选在这里一次算完，不交给 antd。
   *
   * 两个理由，第二个是硬的：
   *   1. 下载范围必须和用户眼前看到的完全一致，而组件无法从 antd 内部拿到"筛完剩哪些"；
   *      `onChange` 的 `currentDataSource` 只在用户动过表格之后才有 —— 从看板下钻过来
   *      （URL 带 `?verdict=PARTIAL`）时一次都没动过，那时候范围数就会是错的。
   *   2. 列头的 `filters` / `filteredValue` 照旧提供下拉与选中态，去掉 `onFilter` 即表示
   *      "筛选由外部完成"，这是 antd 受控筛选的标准用法。
   */
  const filterActive = Boolean(verdict || owner || requirementHandler || testHandler || status)
    || Object.values(localColumnFilters).some((values) => values !== null && values.length > 0)
  const filteredRows = useMemo(() => {
    const matches = (row: (typeof rows)[number]) => {
      if (owner && !splitPeople(row.story.owners_text).includes(owner)) return false
      if (requirementHandler && !splitPeople(row.story.requirement_handlers).includes(requirementHandler)) return false
      if (testHandler && !splitPeople(row.story.test_handlers).includes(testHandler)) return false
      if (status && storyStatusName(row.story) !== status) return false
      if (verdict && (row.result?.verdict ?? 'UNANALYZED') !== verdict) return false
      const { storyCode, storyName, completeness, evidence, humanStatus } = localColumnFilters
      if (storyCode?.length && !storyCode.includes(row.story.story_code)) return false
      if (storyName?.length && !storyName.includes(row.story.story_name)) return false
      if (completeness?.length && !completeness.includes(completenessBand(row.completeness?.percent ?? null))) return false
      if (evidence?.length && !evidence.includes(String(row.evidenceCount))) return false
      if (humanStatus?.length) {
        const reviewed = Boolean(row.review)
        if (humanStatus[0] === 'reviewed' ? !reviewed : reviewed) return false
      }
      return true
    }
    return rows.filter(matches)
  }, [localColumnFilters, owner, requirementHandler, rows, status, testHandler, verdict])

  /**
   * 页码在渲染期夹取，而不是用 effect 去"重置"。
   *
   * 筛选可能来自三处：表格列头（会走 onChange，那里显式回到第 1 页）、URL 参数（从看板
   * 下钻进来）、以及数据刷新后条数变少。后两种没有事件可挂，夹取是唯一不靠副作用的办法 ——
   * 不夹的话，停在第 3 页时筛出 5 条会得到一张空表，表现就是"筛完什么都没有"。
   */
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const currentPage = Math.min(page, totalPages)

  /** 勾选只在当前筛选结果内有效：筛掉的行不该被一个看不见的勾选带进报告。 */
  const selectableIds = useMemo(() => filteredRows.map((row) => row.story.id), [filteredRows])
  const effectiveSelectedIds = useMemo(() => {
    const selectable = new Set(selectableIds)
    return selectedStoryIds.filter((id) => selectable.has(id))
  }, [selectableIds, selectedStoryIds])
  const selectAll = selectAllState({ filteredCodes: selectableIds, selectedCodes: effectiveSelectedIds })
  const downloadScope = reportScopeLabel({
    selectedCount: effectiveSelectedIds.length,
    filteredCount: filteredRows.length,
    filterActive,
  })

  const runDownload = async () => {
    const workspace = workspaceQuery.data
    if (!workspace) return
    const targetIds = downloadScope.scope === 'SELECTED' ? effectiveSelectedIds : selectableIds
    if (targetIds.length === 0) return
    setDownloading(true)
    try {
      const reports = buildReviewReports({
        stories: workspace.stories,
        results: workspace.results,
        evidence: workspace.evidence,
        humanReviews: workspace.humanReviews,
        storyIds: targetIds,
      })
      const meta = buildReportMeta(
        workspace.batch,
        workspace.activeImport,
        downloadScope.scope === 'SELECTED' ? `已勾选 ${reports.length} 条` : `${filterActive ? '当前筛选结果' : '全部'} ${reports.length} 条`,
      )
      downloadReviewReportsZip(reports, meta)
      const unanalyzed = reports.filter((report) => !report.result?.verdict).length
      // 未分析的需求照样进报告（标成"未分析"），但要说一声 —— 否则会被当成"结论是空的"。
      message.success(
        unanalyzed > 0
          ? `已下载 ${reports.length} 条评审报告，其中 ${unanalyzed} 条还没有 AI 结果，报告里标为未分析`
          : `已下载 ${reports.length} 条评审报告`,
      )
    } catch (error) {
      message.error(`报告生成失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setDownloading(false)
    }
  }

  const aiTagColors = { IMPLEMENTED: 'green', PARTIAL: 'orange', NOT_IMPLEMENTED: 'red', UNCERTAIN: 'default' }
  const humanTagColors = { CORRECT: 'green', PARTIALLY_CORRECT: 'orange', INCORRECT: 'red', NEED_DISCUSSION: 'purple' }
  const columns: ColumnsType<(typeof rows)[number]> = [
    {
      title: '编码',
      key: 'storyCode',
      dataIndex: ['story', 'story_code'],
      width: 150,
      filters: toColumnFilters(rows.map((row) => row.story.story_code)),
      filteredValue: localColumnFilters.storyCode,
      filterSearch: true,
      render: (_value, row) => <Link className="review-story-code" to={`/batches/${batchId}/reviews/${row.story.id}`}>{row.story.story_code}</Link>,
    },
    {
      title: '需求名称',
      key: 'storyName',
      dataIndex: ['story', 'story_name'],
      width: 340,
      filters: toColumnFilters(rows.map((row) => row.story.story_name)),
      filteredValue: localColumnFilters.storyName,
      filterSearch: true,
    },
    {
      title: '开发人员',
      key: 'owner',
      dataIndex: ['story', 'owners_text'],
      width: 190,
      filters: ownerOptions.map((option) => ({ text: option.label, value: option.value })),
      filteredValue: owner ? [owner] : null,
      filterSearch: true,
      filterMultiple: false,
      render: (value) => <PeopleTags value={value as string | null} />,
    },
    {
      title: '需求人员',
      key: 'requirementHandler',
      dataIndex: ['story', 'requirement_handlers'],
      width: 170,
      filters: requirementHandlerOptions.map((option) => ({ text: option.label, value: option.value })),
      filteredValue: requirementHandler ? [requirementHandler] : null,
      filterSearch: true,
      filterMultiple: false,
      render: (value) => <PeopleTags value={value as string | null} />,
    },
    {
      title: '测试人员',
      key: 'testHandler',
      dataIndex: ['story', 'test_handlers'],
      width: 170,
      filters: testHandlerOptions.map((option) => ({ text: option.label, value: option.value })),
      filteredValue: testHandler ? [testHandler] : null,
      filterSearch: true,
      filterMultiple: false,
      render: (value) => <PeopleTags value={value as string | null} />,
    },
    {
      title: '需求状态',
      key: 'status',
      dataIndex: ['story', 'source_status'],
      width: 140,
      filters: statusOptions.map((option) => ({ text: option.label, value: option.value })),
      filteredValue: status ? [status] : null,
      filterSearch: true,
      filterMultiple: false,
      render: (_value, row) => <Tag>{storyStatusName(row.story)}</Tag>,
    },
    {
      /*
       * 完成度取代原来的「AI判断」列。
       *
       * 换掉的理由是信息损失：需求级 verdict 由验收点一票否决派生（任一验收点
       * UNCERTAIN 即整条「无法判断」），所以"11 项里 7 项已实现"和"11 项全未实现"
       * 在列表里长得一模一样。完成度把逐点结论重新聚合成可比、可排序的数。
       *
       * 列头不再提供 AI 判断下拉，但 `?verdict=` 这个 URL 筛选照旧生效（看板「AI 判断
       * 分布」是靠它下钻的），工具条会把它显示成一个可关闭的标签。
       */
      title: '完成度',
      key: 'completeness',
      width: 150,
      sorter: (a, b) => (a.completeness?.percent ?? -1) - (b.completeness?.percent ?? -1),
      filters: completenessBandOptions.map((option) => ({ text: option.label, value: option.value })),
      filteredValue: localColumnFilters.completeness,
      render: (_value, row) => <CompletenessCell value={row.completeness} analyzed={Boolean(row.result?.verdict)} />,
    },
    {
      title: '证据',
      key: 'evidence',
      width: 90,
      filters: [...new Set(rows.map((row) => row.evidenceCount))]
        .sort((a, b) => a - b)
        .map((count) => ({ text: `${count} 条`, value: String(count) })),
      filteredValue: localColumnFilters.evidence,
      render: (_value, row) => <Tag color={row.evidenceCount ? 'geekblue' : 'default'}>{row.evidenceCount} 条</Tag>,
    },
    {
      title: '人工状态',
      key: 'humanStatus',
      width: 150,
      filters: [{ text: '待确认', value: 'pending' }, { text: '已确认', value: 'reviewed' }],
      filteredValue: localColumnFilters.humanStatus,
      filterMultiple: false,
      render: (_value, row) => row.review
        ? <Tag color={humanTagColors[row.review.result]}>{humanReviewLabels[row.review.result]}</Tag>
        : <Tag color="gold">待确认</Tag>,
    },
  ]

  return (
    <Space direction="vertical" size="large" className="page-stack review-list-page">
      {/*
        * 下载工具条。
        *
        * 范围写在按钮上而不是写在说明里：使用者判断"我下载的是哪些"的唯一依据就是这句话。
        * 写成"下载全部"而实际导出筛选结果（或反过来），人就会拿着一份不完整的报告去开会。
        */}
      <div className="review-list-toolbar">
        <span className="review-list-toolbar__hint">
          {effectiveSelectedIds.length > 0
            ? `已勾选 ${effectiveSelectedIds.length} 条`
            : filterActive
              ? `当前筛选结果 ${filteredRows.length} 条（不勾选即按此范围下载）`
              : `共 ${filteredRows.length} 条（不勾选即全部下载）`}
        </span>
        {effectiveSelectedIds.length > 0 ? (
          <Button type="link" size="small" onClick={() => setSelectedStoryIds([])}>清空勾选</Button>
        ) : null}
        {/*
          * 从统计看板「AI 判断分布」下钻过来时（URL 带 `?verdict=`），列头已经没有这个
          * 下拉了。不把它显示出来，就会出现"明明只剩 3 条、却看不出按什么筛的"。
          */}
        {verdict ? (
          <Tag
            className="review-list-toolbar__filter"
            color={verdict === 'UNANALYZED' ? 'default' : aiTagColors[verdict]}
            closable
            onClose={() => updateFilters({ verdict: undefined })}
          >
            AI判断：{verdict === 'UNANALYZED' ? '未分析' : aiVerdictLabels[verdict]}
          </Tag>
        ) : null}
        <Tooltip title="导出一个 ZIP：每条需求一个 Markdown 报告，另附一份汇总">
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            className="review-list-toolbar__download"
            disabled={downloadScope.disabled}
            loading={downloading}
            onClick={() => void runDownload()}
          >
            {downloadScope.label}
          </Button>
        </Tooltip>
      </div>

      <Table
        className="review-list-table"
        rowKey={(row) => row.story.id}
        loading={workspaceQuery.isLoading}
        columns={columns}
        dataSource={filteredRows}
        size="middle"
        scroll={{ x: 1520 }}
        rowSelection={{
          selectedRowKeys: effectiveSelectedIds,
          preserveSelectedRowKeys: true,
          /*
           * 自己画全选框，不用 antd 默认的那个：默认实现只管当前页，筛出 26 条、每页 10 条时
           * 要翻页点三次。这里复用 V1.20 已经写好并测过的三态逻辑，口径是"当前筛选结果"。
           */
          columnTitle: (
            <Tooltip title={selectAll.checked ? `取消这 ${selectableIds.length} 条` : `全选当前筛选结果的 ${selectableIds.length} 条（不只是本页）`}>
              <Checkbox
                checked={selectAll.checked}
                indeterminate={selectAll.indeterminate}
                disabled={selectableIds.length === 0}
                aria-label="全选当前筛选结果"
                onChange={(event) => setSelectedStoryIds(
                  toggleSelectAllFiltered({
                    selectedCodes: effectiveSelectedIds,
                    filteredCodes: selectableIds,
                    select: event.target.checked,
                  }),
                )}
              />
            </Tooltip>
          ),
          onChange: (keys) => setSelectedStoryIds(keys.map((key) => String(key))),
        }}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
          showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条 / 共 ${total} 条`,
          onChange: (nextPage, nextSize) => {
            setPage(nextSize !== pageSize ? 1 : nextPage)
            if (nextSize !== pageSize) setPageSize(nextSize)
          },
        }}
        onChange={(_pagination, filters, _sorter, extra) => {
          if (extra.action !== 'filter') return
          // 筛选是"从头看一遍新结果"，所以在这个事件里显式回到第 1 页（不靠 effect）。
          setPage(1)
          const normalize = (values: unknown) => Array.isArray(values) ? values.map(String) : null
          const storyCode = normalize(filters.storyCode)
          const storyName = normalize(filters.storyName)
          const completeness = normalize(filters.completeness)
          const evidence = normalize(filters.evidence)
          const humanStatus = normalize(filters.humanStatus)
          setLocalColumnFilters({ storyCode, storyName, completeness, evidence, humanStatus })
          updateFilters({
            owner: normalize(filters.owner)?.[0],
            requirementHandler: normalize(filters.requirementHandler)?.[0],
            testHandler: normalize(filters.testHandler)?.[0],
            status: normalize(filters.status)?.[0],
            // verdict 不在这里清：列头已经没有这个下拉，normalize 会返回 null，
            // 跟着写回去等于一动表格就把看板下钻带来的筛选抹掉。
          })
        }}
      />
    </Space>
  )
}

type ReviewDetail = {
  story: ReviewStory
  aiResult: AiReviewResult | null
  evidence: BatchWorkspace['evidence']
  humanReview: BatchWorkspace['humanReviews'][number] | null
  nextStoryId: string | null
  reviewableIndex: number
  reviewableTotal: number
  readOnly: boolean
}

type HumanReviewFormValues = {
  result: HumanReviewResult
  comment: string
}

function ReviewDetailPage({ batchId, canManage }: { batchId: string; canManage: boolean }) {
  const { storyId } = useParams()
  const navigate = useNavigate()
  const workspaceQuery = useBatchWorkspace(batchId)

  const detail = useMemo<ReviewDetail | null>(() => {
    if (!workspaceQuery.data || !storyId) return null
    const story = workspaceQuery.data.stories.find((item) => item.id === storyId)
    if (!story) return null

    const resultByStory = new Map(workspaceQuery.data.results.filter((result) => result.verdict).map((result) => [result.story_id, result]))
    const latestReviewByStory = new Map<string, BatchWorkspace['humanReviews'][number]>()
    workspaceQuery.data.humanReviews.forEach((review) => {
      const current = latestReviewByStory.get(review.story_id)
      if (!current || new Date(review.reviewed_at).getTime() > new Date(current.reviewed_at).getTime()) {
        latestReviewByStory.set(review.story_id, review)
      }
    })

    const aiResult = resultByStory.get(story.id) ?? null
    const evidence = aiResult ? workspaceQuery.data.evidence.filter((item) => item.ai_review_result_id === aiResult.id) : []
    const humanReview = latestReviewByStory.get(story.id) ?? null
    const reviewableStories = workspaceQuery.data.stories.filter((item) => resultByStory.has(item.id))
    const reviewableIndex = reviewableStories.findIndex((item) => item.id === story.id)
    const unreviewedStories = [...reviewableStories.slice(reviewableIndex + 1), ...reviewableStories.slice(0, reviewableIndex)]
    const nextStoryId = unreviewedStories.find((item) => !latestReviewByStory.has(item.id))?.id ?? null

    return {
      story,
      aiResult,
      evidence,
      humanReview,
      nextStoryId,
      reviewableIndex,
      reviewableTotal: reviewableStories.length,
      readOnly: !canManage || workspaceQuery.data.batch.status === 'COMPLETED',
    }
  }, [canManage, storyId, workspaceQuery.data])

  if (workspaceQuery.isLoading) return <Spin />
  if (!detail) return <Empty description="需求不存在" />

  return (
    <div className="review-detail-page">
      <nav className="review-detail-navigation" aria-label="评审导航">
        <Button type="text" size="small" icon={<ArrowLeftOutlined />} className="review-detail-back" onClick={() => navigate(`/batches/${batchId}/reviews`)}>返回评审列表</Button>
        <Text type="secondary">第 {detail.reviewableIndex >= 0 ? detail.reviewableIndex + 1 : 0} / {detail.reviewableTotal} 条可评审需求</Text>
      </nav>

      <div className="review-detail-grid">
        <div className="review-detail-story"><StoryCard story={detail.story} /></div>
        <div className="review-detail-ai"><AcceptanceReviewCard result={detail.aiResult} evidence={detail.evidence} /></div>
        <div className="review-detail-decision">
          <HumanReviewPanel key={`${detail.story.id}-${detail.aiResult?.id ?? 'no-ai'}`} batchId={batchId} detail={detail} />
        </div>
      </div>
    </div>
  )
}

function HumanReviewPanel({ batchId, detail }: { batchId: string; detail: ReviewDetail }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { message } = AntApp.useApp()
  const [form] = Form.useForm<HumanReviewFormValues>()
  const reviewIdentity = `${detail.story.id}-${detail.aiResult?.id ?? 'no-ai'}`
  const saveMutation = useMutation({
    mutationFn: async ({ values, goNext }: { values: HumanReviewFormValues; goNext: boolean }) => {
      if (!detail.aiResult) throw new Error('当前需求还没有AI结果，不能提交人工结论')
      await saveHumanReview(detail.story.id, detail.aiResult.id, values.result, values.comment || null)
      return goNext
    },
    onSuccess: async (goNext) => {
      message.success('人工结论已保存')
      await queryClient.refetchQueries({ queryKey: ['batch-workspace', batchId] })
      if (goNext) {
        navigate(detail.nextStoryId ? `/batches/${batchId}/reviews/${detail.nextStoryId}` : `/batches/${batchId}/reviews`)
      }
    },
    onError: (error) => message.error(error.message),
  })

  useEffect(() => {
    form.setFieldsValue({
      result: detail.humanReview?.result ?? 'CORRECT',
      comment: detail.humanReview?.comment ?? '',
    })
  }, [detail.humanReview?.comment, detail.humanReview?.result, form, reviewIdentity])

  const submit = async (goNext: boolean) => {
    const values = await form.validateFields()
    saveMutation.mutate({ values, goNext })
  }

  /*
   * 顶部那一行展示什么，取决于这条结果有没有逐项验收结论。
   *
   * 有（V1.43 之后的批次）：展示完成度。原来放在这里的「AI 原判断」是一票否决派生值，
   * 「置信度」则在工作流模式下被平台显式写成 NULL（worker/src/index.ts 的
   * `toAgentResultRow`），永远显示「未填写」—— 两个都不如完成度能说明情况。
   *
   * 没有（历史批次）：保留原来的 AI 原判断 + 置信度，那是当时唯一的结论形态。
   */
  const completeness = acceptanceCompleteness(detail.aiResult)

  return (
    <Card className="review-decision-card" title="人工结论">
      <Space direction="vertical" className="page-stack">
        {detail.readOnly ? <Alert type="warning" showIcon title="当前页面只读" description="批次已完成，或当前账号不是该批次的管理员或创建者。" /> : null}
        {detail.aiResult ? (
          <>
            <div className="review-decision-context">
              {completeness ? (
                <>
                  <Text type="secondary">完成度</Text>
                  <Tooltip title={completenessTooltip(completeness)}>
                    <Tag color={completenessTagColor(completeness.percent)}>{completeness.percent}%</Tag>
                  </Tooltip>
                  <Text type="secondary">
                    {completeness.total} 个验收点{completeness.counts.UNCERTAIN > 0 ? ` · 待确认 ${completeness.counts.UNCERTAIN}` : ''}
                  </Text>
                </>
              ) : (
                <>
                  <Text type="secondary">AI 原判断</Text>
                  <Tag color={aiVerdictColor(detail.aiResult.verdict)}>{detail.aiResult.verdict ? aiVerdictLabels[detail.aiResult.verdict] : '未分析'}</Tag>
                  <BaselineMetaChip label="置信度" value={detail.aiResult.confidence === null ? '未填写' : `${detail.aiResult.confidence}%`} />
                </>
              )}
              {detail.humanReview ? (
                <Text type="secondary" className="review-decision-aside">上次保存：{new Date(detail.humanReview.reviewed_at).toLocaleString()}</Text>
              ) : null}
            </div>
            <Form form={form} layout="vertical" disabled={detail.readOnly}>
              <Form.Item name="result" label="核验结论" rules={[{ required: true, message: '请选择人工结论' }]}>
                <Radio.Group className="review-decision-options">
                  {humanReviewOptions.map((option) => (
                    <Radio key={option.value} value={option.value} className="review-decision-option">{option.label}</Radio>
                  ))}
                </Radio.Group>
              </Form.Item>
              <Form.Item name="comment" label="补充意见">
                <Input.TextArea rows={6} placeholder="记录需要补充、修正或讨论的内容" />
              </Form.Item>
            </Form>
            <div className="review-decision-actions">
              <Button block disabled={detail.readOnly} loading={saveMutation.isPending} onClick={() => submit(false)}>保存</Button>
              <Button type="primary" block disabled={detail.readOnly} loading={saveMutation.isPending} onClick={() => submit(true)}>
                {detail.nextStoryId ? '保存并下一条' : '保存并返回列表'}
              </Button>
            </div>
          </>
        ) : <Alert type="info" showIcon title="当前需求缺少AI结果" description="请先在AI结果管理中上传本批次结果。" />}
      </Space>
    </Card>
  )
}

function DashboardPage({ batchId, canManage }: { batchId: string; canManage: boolean }) {
  const workspaceQuery = useBatchWorkspace(batchId)
  const queryClient = useQueryClient()
  const { message, modal } = AntApp.useApp()
  const completeMutation = useMutation({
    mutationFn: (force: boolean) => completeBatch(batchId, force),
    onSuccess: (pendingCount) => {
      message.success(pendingCount > 0 ? `已强制完成，仍有 ${pendingCount} 条未确认` : '批次已完成')
      queryClient.invalidateQueries({ queryKey: ['batch-workspace', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batch', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
    },
    onError: (error) => {
      modal.confirm({
        title: '仍有未确认需求',
        content: `${error.message}。是否强制完成批次？`,
        onOk: () => completeMutation.mutate(true),
      })
    },
  })
  const reopenMutation = useMutation({
    mutationFn: () => reopenBatch(batchId),
    onSuccess: () => {
      message.success('批次已重新打开')
      queryClient.invalidateQueries({ queryKey: ['batch-workspace', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batch', batchId] })
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['operation-log'] })
    },
    onError: (error) => message.error(error.message),
  })

  if (workspaceQuery.isLoading) return <Spin />
  if (!workspaceQuery.data) return <Empty />

  const { batch, activeImport } = workspaceQuery.data
  const stats = buildStats(workspaceQuery.data)
  const aiItems: DistributionItem[] = [
    { label: aiVerdictLabels.IMPLEMENTED, value: stats.aiDistribution.IMPLEMENTED, color: '#16a34a', to: `/batches/${batchId}/reviews?verdict=IMPLEMENTED` },
    { label: aiVerdictLabels.PARTIAL, value: stats.aiDistribution.PARTIAL, color: '#f59e0b', to: `/batches/${batchId}/reviews?verdict=PARTIAL` },
    { label: aiVerdictLabels.NOT_IMPLEMENTED, value: stats.aiDistribution.NOT_IMPLEMENTED, color: '#ef4444', to: `/batches/${batchId}/reviews?verdict=NOT_IMPLEMENTED` },
    { label: aiVerdictLabels.UNCERTAIN, value: stats.aiDistribution.UNCERTAIN, color: '#64748b', to: `/batches/${batchId}/reviews?verdict=UNCERTAIN` },
  ]
  const humanItems: DistributionItem[] = [
    { label: humanReviewLabels.CORRECT, value: stats.humanDistribution.CORRECT, color: '#16a34a' },
    { label: humanReviewLabels.PARTIALLY_CORRECT, value: stats.humanDistribution.PARTIALLY_CORRECT, color: '#f59e0b' },
    { label: humanReviewLabels.INCORRECT, value: stats.humanDistribution.INCORRECT, color: '#ef4444' },
    { label: humanReviewLabels.NEED_DISCUSSION, value: stats.humanDistribution.NEED_DISCUSSION, color: '#7c3aed' },
  ]

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div>
          <div className="dashboard-eyebrow">评审进度概览</div>
          <Title level={3}>本批次完成度</Title>
          <Space wrap className="dashboard-hero__meta">
            <Tag color={statusColor(batch.status)}>{batchStatusLabels[batch.status]}</Tag>
            {activeImport ? <Text type="secondary">AI 报告 V{activeImport.version}</Text> : <Text type="secondary">尚未导入 AI 报告</Text>}
          </Space>
          {activeImport ? <BaselineImportDetails aiImport={activeImport} /> : null}
        </div>
        {canManage ? (
          <div className="dashboard-hero__actions">
            {batch.status === 'COMPLETED' ? (
              <Button size="large" loading={reopenMutation.isPending} onClick={() => reopenMutation.mutate()}>重新打开批次</Button>
            ) : (
              <Tooltip title="完成前会检查待确认项">
                <Button type="primary" size="large" loading={completeMutation.isPending} onClick={() => completeMutation.mutate(false)}>完成批次</Button>
              </Tooltip>
            )}
          </div>
        ) : null}
      </section>

      <Row gutter={[12, 12]}>
        <Col xs={24} md={8}>
          <Card className="dashboard-kpi-card dashboard-kpi-card--neutral">
            <Statistic title="需求总数" value={stats.total} />
            <div className="dashboard-kpi-footer"><Text type="secondary">待 AI 分析 {stats.pendingAi} 条</Text></div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="dashboard-kpi-card dashboard-kpi-card--ai">
            <Statistic title="AI 已分析" value={stats.aiDone} suffix={`/ ${stats.total}`} />
            <div className="dashboard-kpi-footer">
              <Progress percent={percentage(stats.aiDone, stats.total)} showInfo={false} strokeColor="#2563eb" size="small" />
              <Text type="secondary">覆盖率 {percentage(stats.aiDone, stats.total)}%</Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="dashboard-kpi-card dashboard-kpi-card--review">
            <Statistic title="人工已确认" value={stats.reviewed} suffix={`/ ${stats.aiDone}`} />
            <div className="dashboard-kpi-footer">
              <Progress percent={percentage(stats.reviewed, stats.aiDone)} showInfo={false} strokeColor="#16a34a" size="small" />
              <Text type="secondary">待确认 {stats.pendingReview} 条</Text>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[12, 12]}>
        <Col xs={24} lg={12}><DistributionCard title="AI 判断分布" items={aiItems} total={stats.aiDone} /></Col>
        <Col xs={24} lg={12}><DistributionCard title="人工结论分布" items={humanItems} total={stats.reviewed} /></Col>
      </Row>

      {/*
        分组卡片用 CSS Grid 而不是 Ant Row/Col：各维度行数差得很多（状态维度可能只有 2 行，
        人员维度十几行），Row 里的 Col 各自按内容高度撑开，同排两张卡片底边会错开一大段空白。
        Grid 的同一行天然等高，配合卡片内部的滚动区，四张卡片底边始终对齐。
      */}
      <div className="dashboard-group-grid">
        <GroupedProgress title="按需求状态统计" rows={stats.byStatus} batchId={batchId} filterKey="status" note="需求在源系统里的状态" />
        <GroupedProgress title="按开发人员统计" rows={stats.byOwner} batchId={batchId} filterKey="owner" note="协作需求按开发人员分别计入" />
        <GroupedProgress title="按需求人员统计" rows={stats.byRequirementHandler} batchId={batchId} filterKey="requirementHandler" />
        <GroupedProgress title="按测试人员统计" rows={stats.byTestHandler} batchId={batchId} filterKey="testHandler" />
      </div>
    </div>
  )
}

type OperationLogScope = 'batch' | 'model'

const modelAuditFieldLabels: Record<string, string> = {
  display_name: '模型名称',
  base_url: 'Base URL',
  model_name: 'Model',
  max_parallel_tasks: '最大并发需求数',
  request_timeout_ms: '平台请求超时',
  context_window: '上下文窗口',
  max_output_tokens: '单次最大输出',
  // 这三列在新建模型时会入本审计表；之后只能由「默认能力策略」页改动，
  // 那条路径记的是 v4_capability_policy_audit，不会出现在这里。
  agent_max_model_requests: '模型请求上限（仅旧 Job 兜底）',
  agent_max_retry_requests: '重试请求上限',
  agent_max_compaction_requests: '压缩请求上限',
  retrieval_prompt_version: '检索提示词版本',
  analysis_prompt_version: '分析提示词版本',
  enabled: '启用状态',
  api_key: 'API Key',
}

function formatModelAuditValue(field: string, value: unknown) {
  if (value === null || value === undefined) return '-'
  if (field === 'enabled' && typeof value === 'boolean') return value ? '启用' : '停用'
  if (field === 'request_timeout_ms' && typeof value === 'number') return `${Math.round(value / 1000)} 秒`
  return String(value)
}

function OperationLogPage({ scope, isAdmin = false }: { scope: OperationLogScope; isAdmin?: boolean }) {
  const canRead = scope === 'batch' || isAdmin
  const operationLogQuery = useQuery({
    queryKey: ['operation-log', scope],
    queryFn: listOperationLogs,
    enabled: canRead,
  })
  const modelNameById = useModelDisplayNameMap(scope === 'model' && isAdmin)

  if (!canRead) {
    return <Alert type="warning" showIcon title="无权限访问" description="只有管理员可以查看模型操作日志。" />
  }

  const logs = operationLogQuery.data ?? []
  const sourceLogs = logs.filter((record) => scope === 'model'
    ? ['MODEL_DISPLAY_NAME_UPDATED', 'MODEL_CONFIG_CREATED', 'MODEL_CONFIG_UPDATED', 'MODEL_CONFIG_DELETED'].some((action) => action === record.action)
    : ['BATCH_CREATED', 'BATCH_DELETED', 'COMPLETE', 'REOPEN'].some((action) => action === record.action))
  const getBatchObjectLabel = (record: BatchOperationLogWithBatch) =>
    record.review_batch?.name ?? record.batch_name_snapshot ?? '批次已删除'
  const getBatchWeekCode = (record: BatchOperationLogWithBatch) =>
    record.review_batch?.week_code ?? record.batch_week_code_snapshot ?? '-'
  const getModelLabel = (record: BatchOperationLogWithBatch) => {
    const currentName = record.model_config_id ? modelNameById.get(record.model_config_id) : null
    return record.model_display_name_snapshot
      ?? currentName
      ?? record.new_model_display_name
      ?? record.old_model_display_name
      ?? '未知模型'
  }
  const getActionLabel = (record: BatchOperationLogWithBatch) => {
    if (record.action === 'BATCH_CREATED') return '创建代码评审'
    if (record.action === 'BATCH_DELETED') return '删除代码评审'
    if (record.action === 'COMPLETE') return '完成批次'
    if (record.action === 'REOPEN') return '重新打开'
    if (record.action === 'MODEL_CONFIG_CREATED') return '创建模型'
    if (record.action === 'MODEL_CONFIG_UPDATED') return '修改模型配置'
    if (record.action === 'MODEL_CONFIG_DELETED') return '删除模型'
    return '修改模型名称'
  }
  const getActionColor = (record: BatchOperationLogWithBatch) => {
    if (record.action === 'BATCH_CREATED') return 'blue'
    if (record.action === 'BATCH_DELETED') return 'red'
    if (record.action === 'COMPLETE') return 'green'
    if (record.action === 'REOPEN') return 'gold'
    if (record.action === 'MODEL_CONFIG_CREATED') return 'cyan'
    if (record.action === 'MODEL_CONFIG_UPDATED') return 'purple'
    if (record.action === 'MODEL_CONFIG_DELETED') return 'red'
    return 'geekblue'
  }
  const getOperatorLabel = (record: BatchOperationLogWithBatch) =>
    record.performed_by_display_name ?? record.performed_by ?? '-'
  const getOperationDate = (record: BatchOperationLogWithBatch) =>
    new Date(record.created_at).toLocaleDateString()
  const getModelChangeDescription = (record: BatchOperationLogWithBatch) => {
    const changedFields = record.changed_fields ?? []
    if (!changedFields.length) return '模型配置已更新'
    return changedFields.map((field) => {
      const label = modelAuditFieldLabels[field] ?? field
      if (field === 'api_key') {
        return record.action === 'MODEL_CONFIG_CREATED' ? `${label}：已配置` : `${label}：已轮换`
      }
      if (field === 'base_url') {
        return record.action === 'MODEL_CONFIG_CREATED' ? `${label}：已配置` : `${label}：已修改`
      }
      const nextValue = formatModelAuditValue(field, record.new_values?.[field])
      if (record.action === 'MODEL_CONFIG_CREATED') return `${label}：${nextValue}`
      const previousValue = formatModelAuditValue(field, record.old_values?.[field])
      return `${label}：${previousValue} → ${nextValue}`
    }).join('；')
  }
  const getDescription = (record: BatchOperationLogWithBatch) => {
    if (record.action === 'BATCH_CREATED') return '已创建代码评审批次'
    if (record.action === 'BATCH_DELETED') return '已删除代码评审批次及其关联数据'
    if (record.action === 'COMPLETE') {
      return record.forced ? `强制完成，当时仍有 ${record.pending_count ?? 0} 条未确认` : '正常完成'
    }
    if (record.action === 'REOPEN') return '批次已重新打开'
    if (record.action === 'MODEL_CONFIG_DELETED') return '模型配置已删除'
    if (record.action === 'MODEL_DISPLAY_NAME_UPDATED') {
      return `模型名称：${record.old_model_display_name ?? '-'} → ${record.new_model_display_name ?? '-'}`
    }
    return getModelChangeDescription(record)
  }
  const toColumnFilters = (values: string[]) =>
    [...new Set(values)].sort((a, b) => a.localeCompare(b, 'zh-CN')).map((value) => ({ text: value, value }))
  const createCommonColumns = (
    source: BatchOperationLogWithBatch[],
  ): ColumnsType<BatchOperationLogWithBatch> => [
    {
      title: '操作',
      width: 160,
      filters: toColumnFilters(source.map(getActionLabel)),
      onFilter: (value, record) => getActionLabel(record) === String(value),
      render: (_value, record) => <Tag color={getActionColor(record)}>{getActionLabel(record)}</Tag>,
    },
    {
      title: '操作人',
      width: 180,
      filters: toColumnFilters(source.map(getOperatorLabel)),
      filterSearch: true,
      onFilter: (value, record) => getOperatorLabel(record) === String(value),
      render: (_value, record) => getOperatorLabel(record),
    },
    {
      title: '操作时间',
      dataIndex: 'created_at',
      width: 200,
      filters: toColumnFilters(source.map(getOperationDate)),
      onFilter: (value, record) => getOperationDate(record) === String(value),
      render: (value) => new Date(value).toLocaleString(),
    },
    {
      title: '说明',
      minWidth: 320,
      filters: toColumnFilters(source.map(getDescription)),
      filterSearch: true,
      onFilter: (value, record) => getDescription(record) === String(value),
      render: (_value, record) => <Text type="secondary">{getDescription(record)}</Text>,
    },
  ]
  const batchColumns: ColumnsType<BatchOperationLogWithBatch> = [
    {
      title: '评审描述',
      width: 260,
      filters: toColumnFilters(sourceLogs.map(getBatchObjectLabel)),
      filterSearch: true,
      onFilter: (value, record) => getBatchObjectLabel(record) === String(value),
      render: (_value, record) => record.review_batch
        ? <Link to={`/batches/${record.review_batch.id}/dashboard`}>{record.review_batch.name}</Link>
        : (
          <Space size={6}>
            <Text>{record.batch_name_snapshot ?? '批次已删除'}</Text>
            <Tag color="red">已删除</Tag>
          </Space>
        ),
    },
    {
      title: '发布周期',
      width: 140,
      filters: toColumnFilters(sourceLogs.map(getBatchWeekCode)),
      filterSearch: true,
      onFilter: (value, record) => getBatchWeekCode(record) === String(value),
      render: (_value, record) => getBatchWeekCode(record),
    },
    ...createCommonColumns(sourceLogs),
  ]
  const modelColumns: ColumnsType<BatchOperationLogWithBatch> = [
    {
      title: '模型',
      width: 260,
      filters: toColumnFilters(sourceLogs.map(getModelLabel)),
      filterSearch: true,
      onFilter: (value, record) => getModelLabel(record) === String(value),
      render: (_value, record) => <Text>{getModelLabel(record)}</Text>,
    },
    ...createCommonColumns(sourceLogs),
  ]
  const pagination = {
    pageSize: 10,
    showSizeChanger: true,
    pageSizeOptions: [10, 20, 50, 100],
    showTotal: (total: number) => `共 ${total} 条`,
  }

  const isModelScope = scope === 'model'
  const columns = isModelScope ? modelColumns : batchColumns
  const pageTitle = isModelScope ? '模型操作日志' : '代码评审操作日志'
  const emptyText = isModelScope ? '暂无模型配置操作日志' : '暂无代码评审操作日志'

  return (
    <Space direction="vertical" size="large" className="page-stack">
      <PageTitle title={pageTitle} />
      <Table
        rowKey="id"
        loading={operationLogQuery.isLoading}
        columns={columns}
        dataSource={sourceLogs}
        locale={{ emptyText }}
        pagination={pagination}
        scroll={{ x: isModelScope ? 1200 : 1150 }}
      />
    </Space>
  )
}

function StoryCard({ story }: { story: ReviewStory }) {
  const metadata = [
    { label: '开发人员', value: story.owners_text },
    { label: '需求人员', value: story.requirement_handlers },
    { label: '测试人员', value: story.test_handlers },
    { label: '关联特性', value: story.project_name },
    { label: '发布窗口', value: story.release_window },
    { label: '需求状态', value: story.source_status },
  ].filter((item) => item.value)

  return (
    <Card className="review-story-card" title="需求信息">
      <div className="review-story-code-block">{story.story_code}</div>
      <Title level={5} className="review-story-name">{story.story_name}</Title>
      <div className="review-story-metadata">
        {metadata.map((item) => <Tag key={item.label}>{item.label}：{item.value}</Tag>)}
      </div>
      {story.description ? <div className="review-story-detail"><Text strong>需求描述</Text><Text>{story.description}</Text></div> : null}
      {story.acceptance_criteria ? <div className="review-story-detail"><Text strong>验收标准</Text><Text>{story.acceptance_criteria}</Text></div> : null}
    </Card>
  )
}

function IssuesCard({ issues }: { issues: ValidationIssue[] }) {
  return (
    <Card title="校验结果">
      {issues.length ? (
        <List
          size="small"
          dataSource={issues}
          renderItem={(issue) => (
            <List.Item>
              <Tag color={issueColor(issue.level)}>{issue.level}</Tag>
              <Text>{issue.row ? `第 ${issue.row} 行：` : ''}{issue.message}</Text>
            </List.Item>
          )}
        />
      ) : <Alert type="success" showIcon title="校验通过" />}
    </Card>
  )
}

function PageTitle({ title, extra }: { title: string; extra?: ReactNode }) {
  return <SidebarPageTitle title={title} extra={extra} />
}

type DashboardGroup = {
  name: string
  total: number
  aiDone: number
  reviewed: number
  pendingAi: number
  pendingReview: number
}

type DistributionItem = {
  label: string
  value: number
  color: string
  to?: string
}

/**
 * 人员列可能是「成员甲,成员乙,成员丙」这种多人串，列表筛选和看板分组都要按单人拆。
 * 拆不出任何人时归到「未分配」，这样看板不会漏掉这批需求。
 * 需求人员 / 测试人员在历史批次里是 null，同样落到「未分配」。
 */
function splitPeople(peopleText: string | null | undefined) {
  const people = (peopleText ?? '').split(/[，,、；;]/).map((name) => name.trim()).filter(Boolean)
  return [...new Set(people.length ? people : ['未分配'])]
}

function PeopleTags({ value }: { value: string | null }) {
  return <Space size={[4, 4]} wrap>{splitPeople(value).map((name) => <Tag key={name}>{name}</Tag>)}</Space>
}

/** 把某个人员列拆成去重排序后的列筛选项。三个人员维度共用一套逻辑。 */
function peopleFilterOptions(stories: ReviewStory[] | undefined, pick: (story: ReviewStory) => string | null) {
  const names = new Set<string>()
  stories?.forEach((story) => splitPeople(pick(story)).forEach((name) => names.add(name)))
  return [...names].sort((a, b) => a.localeCompare(b, 'zh-CN')).map((name) => ({ value: name, label: name }))
}

/**
 * 需求状态的分组名。状态是单值，不做拆分。
 * 源系统没给状态时归到「未填写状态」，这样看板分组的合计始终等于需求总数。
 */
function storyStatusName(story: ReviewStory) {
  return story.source_status?.trim() || '未填写状态'
}

function statusFilterOptions(stories: ReviewStory[] | undefined) {
  const names = new Set<string>()
  stories?.forEach((story) => names.add(storyStatusName(story)))
  return [...names].sort((a, b) => a.localeCompare(b, 'zh-CN')).map((name) => ({ value: name, label: name }))
}

function BaselineMetaChip({ label, value, tone, mono = false }: { label: string; value: string; tone?: 'warning'; mono?: boolean }) {
  return (
    <span className={`baseline-chip${tone ? ` baseline-chip--${tone}` : ''}`}>
      <span className="baseline-chip__label">{label}</span>
      <span className={`baseline-chip__value${mono ? ' baseline-chip__value--mono' : ''}`}>{value}</span>
    </span>
  )
}

function BaselineCommitChips({ metadata }: { metadata: BaselineCommit }) {
  if (!metadata.commits.length) return null

  return (
    <div className="baseline-meta__row">
      {metadata.commits.map((commit) => (
        <Tooltip key={`${commit.repository}-${commit.sha}`} title={commit.subject ? `${commit.sha}\n${commit.subject}` : commit.sha}>
          <span>
            <BaselineMetaChip label={commit.repository} value={commit.sha.slice(0, 8)} mono />
          </span>
        </Tooltip>
      ))}
    </div>
  )
}

/**
 * 分析基线的展示。
 *
 * `compact` 是给表格单元格用的：五个仓库的 Commit chip 铺开会把一行顶成两行高，
 * 而"哪个仓冻在哪个 SHA"是出了分歧才去核对的东西。紧凑模式下它们收进一个悬浮，
 * 单元格只留分支、模型、时间这三件一眼要看的。
 */
function BaselineImportDetails({ aiImport, compact = false }: { aiImport: AiImportRecord; compact?: boolean }) {
  const modelNameById = useModelDisplayNameMap()
  const metadata = parseBaselineCommit(aiImport.baseline_commit)
  // 现在只会分析批次选定的那个分支，所以配置分支就是分析分支，只展示一个。
  // 历史数据里 AI 报告的 actual_branch 可能与配置不一致，这时标黄并在 tooltip 里说明。
  const analyzedBranch = aiImport.baseline_branch || metadata?.actual_branch || '-'
  const branchMismatch = Boolean(metadata && aiImport.baseline_branch && metadata.actual_branch !== aiImport.baseline_branch)
  const currentModelName = aiImport.ai_model_config_id
    ? modelNameById.get(aiImport.ai_model_config_id)
    : null

  return (
    <div className="baseline-meta">
      <div className="baseline-meta__row">
        {branchMismatch ? (
          <Tooltip title={`AI 报告填写的实际分支是 ${metadata?.actual_branch}，与批次配置的 ${aiImport.baseline_branch} 不一致`}>
            <span><BaselineMetaChip label="分析分支" value={analyzedBranch} tone="warning" /></span>
          </Tooltip>
        ) : (
          <BaselineMetaChip label="分析分支" value={analyzedBranch} />
        )}
        <BaselineMetaChip label="模型" value={currentModelName ?? aiImport.ai_model ?? '-'} />
        <BaselineMetaChip label="分析时间" value={aiImport.analyzed_at ? new Date(aiImport.analyzed_at).toLocaleString() : '-'} />
      </div>
      {metadata ? (
        compact ? (
          metadata.commits.length > 0 ? (
            <Popover
              trigger="click"
              placement="bottomRight"
              title="仓库基线"
              content={<BaselineCommitChips metadata={metadata} />}
            >
              <Button type="link" size="small" className="baseline-meta__detail">
                {metadata.commits.length} 个仓库 Commit
              </Button>
            </Popover>
          ) : null
        ) : (
          <BaselineCommitChips metadata={metadata} />
        )
      ) : aiImport.baseline_commit ? (
        <Text type="secondary" className="baseline-meta__raw">{aiImport.baseline_commit}</Text>
      ) : null}
    </div>
  )
}

function percentage(value: number, total: number) {
  return total ? Math.round((value / total) * 100) : 0
}

function aiVerdictColor(verdict: AiReviewResult['verdict']) {
  if (verdict === 'IMPLEMENTED') return 'green'
  if (verdict === 'PARTIAL') return 'orange'
  if (verdict === 'NOT_IMPLEMENTED') return 'red'
  return 'default'
}

function DistributionCard({ title, items, total }: { title: string; items: DistributionItem[]; total: number }) {
  return (
    <Card className="dashboard-card dashboard-distribution-card" title={title}>
      <div className="dashboard-distribution-grid">
        {items.map((item) => {
          const content = (
            <>
              <Text type="secondary" className="dashboard-distribution-label">{item.label}</Text>
              <div className="dashboard-distribution-value">{item.value}</div>
              <Text type="secondary" className="dashboard-distribution-percent">{percentage(item.value, total)}%</Text>
            </>
          )
          const style = { borderInlineStartColor: item.color }
          return item.to ? (
            <Link key={item.label} to={item.to} className="dashboard-distribution-item" style={style} aria-label={`查看${item.label}的评审列表（${item.value} 条）`}>
              {content}
            </Link>
          ) : (
            <div key={item.label} className="dashboard-distribution-item" style={style}>
              {content}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

/** 看板分组卡片可下钻的维度，同时也是评审列表页的 URL 筛选参数名。 */
type GroupFilterKey = 'owner' | 'requirementHandler' | 'testHandler' | 'status'

/**
 * 分组进度列表。
 *
 * 这里刻意不用 Table：五列固定宽度加起来 680px，而两列布局下卡片只有 400 出头，
 * 每张卡都会挂一条横向滚动条。改成 CSS Grid 的紧凑列表后列宽随卡片伸缩，
 * 整行还能直接做成链接（原来是 tr 上挂 onClick，键盘用户只能摸到名称那一个链接）。
 */
function GroupedProgress({ title, rows, batchId, filterKey, note }: { title: string; rows: DashboardGroup[]; batchId: string; filterKey: GroupFilterKey; note?: string }) {
  const reviewListPath = (name: string) => {
    const search = new URLSearchParams([[filterKey, name]]).toString()
    return `/batches/${batchId}/reviews?${search}`
  }

  return (
    <Card
      className="dashboard-card dashboard-group-card"
      title={<div className="dashboard-card-heading">{title}{note ? <Text type="secondary" className="dashboard-card-note">{note}</Text> : null}</div>}
      extra={rows.length ? <Text type="secondary" className="dashboard-card-note">共 {rows.length} 项</Text> : null}
    >
      {rows.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />
      ) : (
        <div className="group-list">
          {/* 表头纯装饰：每行的语义由链接的 aria-label 完整给出，读屏不需要再听一遍列名。 */}
          <div className="group-list__head" aria-hidden="true">
            <span>名称</span>
            <span className="group-list__head-metric">AI 分析</span>
            <span className="group-list__head-metric">人工确认</span>
            <span className="group-list__head-pending">待处理</span>
          </div>
          <div className="group-list__body">
            {rows.map((row) => {
              const pending = row.pendingAi + row.pendingReview
              return (
                <Link
                  key={row.name}
                  to={reviewListPath(row.name)}
                  className="group-row"
                  aria-label={`${row.name}：共 ${row.total} 条，AI 已分析 ${row.aiDone} 条，人工已确认 ${row.reviewed} 条，待处理 ${pending} 条`}
                >
                  <span className="group-row__name">
                    <span className="group-row__label" title={row.name}>{row.name}</span>
                    <span className="group-row__total">{row.total}</span>
                  </span>
                  <GroupMetric done={row.aiDone} total={row.total} color="#2563eb" />
                  <GroupMetric done={row.reviewed} total={row.aiDone} color="#16a34a" />
                  <span className={pending > 0 ? 'group-row__pending group-row__pending--open' : 'group-row__pending'}>{pending}</span>
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}

/** 单个进度指标：一行计数 + 一条细进度条，比 Ant Progress 的默认高度矮一半。 */
function GroupMetric({ done, total, color }: { done: number; total: number; color: string }) {
  return (
    <span className="group-metric">
      <span className="group-metric__count">{done}/{total}</span>
      <span className="group-metric__track">
        <span className="group-metric__fill" style={{ width: `${percentage(done, total)}%`, background: color }} />
      </span>
    </span>
  )
}

function buildStats(workspace: BatchWorkspace) {
  const resultByStory = new Map(workspace.results.filter((result) => result.verdict).map((result) => [result.story_id, result]))
  const latestReviewByStory = new Map<string, BatchWorkspace['humanReviews'][number]>()
  workspace.humanReviews.forEach((review) => {
    const current = latestReviewByStory.get(review.story_id)
    if (!current || new Date(review.reviewed_at).getTime() > new Date(current.reviewed_at).getTime()) {
      latestReviewByStory.set(review.story_id, review)
    }
  })

  const aiDistribution = { IMPLEMENTED: 0, PARTIAL: 0, NOT_IMPLEMENTED: 0, UNCERTAIN: 0 }
  const humanDistribution = { CORRECT: 0, PARTIALLY_CORRECT: 0, INCORRECT: 0, NEED_DISCUSSION: 0 }
  const owners = new Map<string, DashboardGroup>()
  const requirementHandlers = new Map<string, DashboardGroup>()
  const testHandlers = new Map<string, DashboardGroup>()
  const statuses = new Map<string, DashboardGroup>()

  resultByStory.forEach((result) => {
    if (result.verdict) aiDistribution[result.verdict] += 1
  })
  latestReviewByStory.forEach((review) => { humanDistribution[review.result] += 1 })

  workspace.stories.forEach((story) => {
    const aiDone = resultByStory.has(story.id)
    const reviewed = latestReviewByStory.has(story.id)
    // 三个维度都按单人拆分计入，所以协作需求会在每个参与人名下各计一次，
    // 各维度的合计会大于需求总数。
    splitPeople(story.owners_text).forEach((name) => addGrouped(owners, name, aiDone, reviewed))
    splitPeople(story.requirement_handlers).forEach((name) => addGrouped(requirementHandlers, name, aiDone, reviewed))
    splitPeople(story.test_handlers).forEach((name) => addGrouped(testHandlers, name, aiDone, reviewed))
    // 状态是单值，不像人员列那样拆分，所以这个维度的合计正好等于需求总数。
    addGrouped(statuses, storyStatusName(story), aiDone, reviewed)
  })

  const sortGroups = (groups: DashboardGroup[]) => groups.sort((a, b) => {
    const pendingDiff = (b.pendingAi + b.pendingReview) - (a.pendingAi + a.pendingReview)
    return pendingDiff || b.total - a.total || a.name.localeCompare(b.name, 'zh-CN')
  })

  const total = workspace.stories.length
  const aiDone = resultByStory.size
  const reviewed = latestReviewByStory.size
  return {
    total,
    aiDone,
    reviewed,
    pendingAi: total - aiDone,
    pendingReview: aiDone - reviewed,
    aiDistribution,
    humanDistribution,
    byOwner: sortGroups([...owners.values()]),
    byRequirementHandler: sortGroups([...requirementHandlers.values()]),
    byTestHandler: sortGroups([...testHandlers.values()]),
    byStatus: sortGroups([...statuses.values()]),
  }
}

function addGrouped(map: Map<string, DashboardGroup>, name: string, aiDone: boolean, reviewed: boolean) {
  const current = map.get(name) ?? { name, total: 0, aiDone: 0, reviewed: 0, pendingAi: 0, pendingReview: 0 }
  current.total += 1
  if (aiDone) current.aiDone += 1
  else current.pendingAi += 1
  if (reviewed) current.reviewed += 1
  else if (aiDone) current.pendingReview += 1
  map.set(name, current)
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>()

  useEffect(() => {
    if (!supabaseConfigured) return
    getSession().then(setSession)
    const subscription = onAuthChange(setSession)
    return () => subscription.unsubscribe()
  }, [])

  if (!supabaseConfigured) return <SetupPage />
  if (session === undefined) return <main className="center-page"><Spin size="large" /></main>
  // 恢复流必须先于工作台判断：恢复链接带来的也是一个正常会话，直接渲染 Shell 就等于
  // 允许"凭一封邮件进工作台"。
  const recovery = isRecoveryFlow()
  if (!session || recovery) return <AuthRoutes hasSession={Boolean(session)} recovery={recovery} />
  return <Shell session={session} />
}

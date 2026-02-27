'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { listSchedules, pauseSchedule, resumeSchedule, getScheduleLogs, cronToHuman, triggerScheduleNow, updateScheduleMessage } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  FiHome, FiDatabase, FiGitBranch, FiAlertTriangle, FiFileText, FiSettings,
  FiSend, FiMail, FiUpload, FiChevronDown, FiChevronRight, FiTrash2,
  FiRefreshCw, FiMessageSquare, FiX, FiCheck, FiClock, FiActivity,
  FiTrendingUp, FiTrendingDown, FiAlertCircle, FiDownload, FiSearch,
  FiPlay, FiPause, FiBell, FiUser, FiMenu, FiChevronLeft,
  FiZap, FiShield, FiBarChart2, FiHash, FiStar, FiLoader
} from 'react-icons/fi'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

// ============================================================================
// CONSTANTS
// ============================================================================

const MANAGER_AGENT_ID = '69a1474bd424ea819e09be31'
const SLACK_AGENT_ID = '69a1479426750e22a9586850'
const EMAIL_AGENT_ID = '69a14794d863768503c9bba1'
const SCHEDULED_REPORT_AGENT_ID = '69a14795d424ea819e09be67'
const SCHEDULE_ID = '69a1479e25d4d77f732eaf3d'

const THEME_VARS = {
  '--background': '40 30% 96%',
  '--foreground': '30 25% 18%',
  '--card': '40 35% 98%',
  '--card-foreground': '30 25% 18%',
  '--primary': '25 55% 40%',
  '--primary-foreground': '40 30% 98%',
  '--secondary': '40 25% 90%',
  '--secondary-foreground': '30 25% 18%',
  '--accent': '15 60% 45%',
  '--accent-foreground': '40 30% 98%',
  '--destructive': '0 65% 50%',
  '--destructive-foreground': '40 30% 98%',
  '--muted': '40 20% 88%',
  '--muted-foreground': '30 15% 45%',
  '--border': '35 25% 82%',
  '--input': '35 20% 75%',
  '--ring': '25 55% 40%',
  '--chart-1': '25 55% 40%',
  '--chart-2': '15 60% 45%',
  '--chart-3': '180 35% 45%',
  '--chart-4': '45 50% 50%',
  '--chart-5': '300 25% 50%',
  '--sidebar-background': '40 28% 94%',
  '--sidebar-foreground': '30 25% 18%',
  '--sidebar-border': '35 22% 85%',
  '--radius': '0.5rem',
} as React.CSSProperties

// ============================================================================
// TYPES
// ============================================================================

interface ManagerResponse {
  executive_summary: string
  key_metrics: { metric: string; value: string; trend: string; status: string }[]
  risk_assessment: { overall_risk_score: number; risk_level: string; top_risks: string[] }
  priority_alerts: { alert: string; severity: string; recommended_action: string }[]
  recommendations: { recommendation: string; impact: string; priority: string }[]
  workflow_suggestions: { name: string; description: string; trigger: string }[]
  data_quality: { score: number; issues: string[] }
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

interface AuditEntry {
  id: string
  timestamp: string
  user: string
  action: string
  entity: string
  result: string
}

interface SavedWorkflow {
  id: string
  name: string
  description: string
  trigger: string
  status: 'Active' | 'Draft' | 'Paused'
  createdAt: string
}

type PageKey = 'dashboard' | 'data' | 'workflows' | 'alerts' | 'audit' | 'settings'

// ============================================================================
// SAMPLE DATA
// ============================================================================

const SAMPLE_MANAGER_RESPONSE: ManagerResponse = {
  executive_summary: 'Operations are running at 94% efficiency with a slight upward trend. Revenue growth has stabilized at 12.4% QoQ. Two critical alerts require immediate attention regarding supply chain disruptions in the APAC region and a security vulnerability in the payment processing system.',
  key_metrics: [
    { metric: 'Revenue', value: '$2.4M', trend: 'up', status: 'healthy' },
    { metric: 'Risk Score', value: '32', trend: 'down', status: 'moderate' },
    { metric: 'Active Alerts', value: '7', trend: 'up', status: 'warning' },
    { metric: 'Efficiency Index', value: '94%', trend: 'up', status: 'healthy' },
  ],
  risk_assessment: {
    overall_risk_score: 32,
    risk_level: 'Moderate',
    top_risks: [
      'Supply chain disruption in APAC region affecting Q3 deliveries',
      'Payment processing vulnerability requiring immediate patching',
      'Staff attrition rate exceeding 15% in engineering department',
    ],
  },
  priority_alerts: [
    { alert: 'Critical supply chain delay detected in APAC warehouse', severity: 'Critical', recommended_action: 'Activate backup supplier protocol and notify logistics team' },
    { alert: 'Payment gateway security patch overdue by 48 hours', severity: 'Critical', recommended_action: 'Escalate to security team for immediate deployment' },
    { alert: 'Server capacity reaching 85% threshold', severity: 'High', recommended_action: 'Scale up cloud infrastructure in us-east-1 region' },
    { alert: 'Customer satisfaction score dropped below target', severity: 'Medium', recommended_action: 'Review recent support tickets and identify common issues' },
    { alert: 'Quarterly compliance report deadline approaching', severity: 'Low', recommended_action: 'Assign compliance officer to begin report preparation' },
  ],
  recommendations: [
    { recommendation: 'Implement automated supply chain monitoring with real-time alerts', impact: 'High', priority: 'P1' },
    { recommendation: 'Deploy additional server capacity in anticipation of Q4 traffic surge', impact: 'High', priority: 'P1' },
    { recommendation: 'Establish cross-training program to mitigate key-person dependencies', impact: 'Medium', priority: 'P2' },
    { recommendation: 'Automate compliance reporting with scheduled data aggregation', impact: 'Medium', priority: 'P2' },
  ],
  workflow_suggestions: [
    { name: 'Supply Chain Alert Escalation', description: 'Auto-escalate supply chain disruptions to procurement and logistics leads', trigger: 'When supply chain delay exceeds 24 hours' },
    { name: 'Security Patch Deployment', description: 'Automated deployment pipeline for critical security patches', trigger: 'When security vulnerability is classified as Critical' },
    { name: 'Capacity Auto-Scaling', description: 'Automatically scale cloud resources based on usage thresholds', trigger: 'When server capacity exceeds 80%' },
  ],
  data_quality: {
    score: 87,
    issues: ['3 data sources have stale entries older than 7 days', 'Missing fields detected in 2.1% of transaction records'],
  },
}

const SAMPLE_TREND_DATA = [
  { name: 'Jan', revenue: 1800, risk: 45, efficiency: 88 },
  { name: 'Feb', revenue: 1950, risk: 42, efficiency: 89 },
  { name: 'Mar', revenue: 2100, risk: 38, efficiency: 91 },
  { name: 'Apr', revenue: 2050, risk: 40, efficiency: 90 },
  { name: 'May', revenue: 2250, risk: 35, efficiency: 92 },
  { name: 'Jun', revenue: 2400, risk: 32, efficiency: 94 },
]

// ============================================================================
// HELPERS
// ============================================================================

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function parseManagerResponse(result: AIAgentResponse): ManagerResponse | null {
  if (!result?.success) return null
  const data = result?.response?.result
  if (!data) return null
  return {
    executive_summary: data?.executive_summary ?? '',
    key_metrics: Array.isArray(data?.key_metrics) ? data.key_metrics : [],
    risk_assessment: data?.risk_assessment ?? { overall_risk_score: 0, risk_level: 'Unknown', top_risks: [] },
    priority_alerts: Array.isArray(data?.priority_alerts) ? data.priority_alerts : [],
    recommendations: Array.isArray(data?.recommendations) ? data.recommendations : [],
    workflow_suggestions: Array.isArray(data?.workflow_suggestions) ? data.workflow_suggestions : [],
    data_quality: data?.data_quality ?? { score: 0, issues: [] },
  }
}

function severityColor(severity: string): string {
  const s = (severity ?? '').toLowerCase()
  if (s === 'critical') return 'bg-red-100 text-red-800 border-red-200'
  if (s === 'high') return 'bg-orange-100 text-orange-800 border-orange-200'
  if (s === 'medium') return 'bg-yellow-100 text-yellow-800 border-yellow-200'
  return 'bg-green-100 text-green-800 border-green-200'
}

function severityDot(severity: string): string {
  const s = (severity ?? '').toLowerCase()
  if (s === 'critical') return 'bg-red-500'
  if (s === 'high') return 'bg-orange-500'
  if (s === 'medium') return 'bg-yellow-500'
  return 'bg-green-500'
}

function trendIcon(trend: string) {
  const t = (trend ?? '').toLowerCase()
  if (t === 'up') return <FiTrendingUp className="w-4 h-4 text-green-600" />
  if (t === 'down') return <FiTrendingDown className="w-4 h-4 text-red-600" />
  return <FiActivity className="w-4 h-4 text-muted-foreground" />
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 11)
}

function nowTimestamp(): string {
  return new Date().toISOString()
}

// ============================================================================
// ERROR BOUNDARY
// ============================================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================================
// SIDEBAR NAVIGATION
// ============================================================================

function SidebarNav({
  currentPage,
  onNavigate,
  collapsed,
  onToggle,
}: {
  currentPage: PageKey
  onNavigate: (page: PageKey) => void
  collapsed: boolean
  onToggle: () => void
}) {
  const navItems: { key: PageKey; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <FiHome className="w-5 h-5" /> },
    { key: 'data', label: 'Data Management', icon: <FiDatabase className="w-5 h-5" /> },
    { key: 'workflows', label: 'Workflows', icon: <FiGitBranch className="w-5 h-5" /> },
    { key: 'alerts', label: 'Alerts & Notifications', icon: <FiAlertTriangle className="w-5 h-5" /> },
    { key: 'audit', label: 'Audit Logs', icon: <FiFileText className="w-5 h-5" /> },
    { key: 'settings', label: 'Settings', icon: <FiSettings className="w-5 h-5" /> },
  ]

  return (
    <div className={`h-screen flex flex-col border-r border-border transition-all duration-300 flex-shrink-0 ${collapsed ? 'w-16' : 'w-64'}`} style={{ background: 'hsl(40 28% 94%)' }}>
      <div className="flex items-center justify-between p-4 border-b border-border">
        {!collapsed && <span className="text-sm font-bold text-foreground tracking-wide">InsightOps</span>}
        <button onClick={onToggle} className="p-1.5 rounded-md hover:bg-secondary transition-colors">
          {collapsed ? <FiMenu className="w-4 h-4" /> : <FiChevronLeft className="w-4 h-4" />}
        </button>
      </div>
      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map((item) => (
          <button
            key={item.key}
            onClick={() => onNavigate(item.key)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${currentPage === item.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
            title={collapsed ? item.label : undefined}
          >
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border">
        {!collapsed && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
              <FiUser className="w-4 h-4 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">Ops Admin</p>
              <p className="text-xs text-muted-foreground truncate">admin@insightops.io</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================================
// TOP BAR
// ============================================================================

function TopBar({ title, alertCount, onBellClick }: { title: string; alertCount: number; onBellClick: () => void }) {
  return (
    <div className="h-14 border-b border-border flex items-center justify-between px-6 bg-card flex-shrink-0">
      <h1 className="text-lg font-bold text-foreground">{title}</h1>
      <div className="flex items-center gap-4">
        <button onClick={onBellClick} className="relative p-2 rounded-lg hover:bg-secondary transition-colors">
          <FiBell className="w-5 h-5 text-muted-foreground" />
          {alertCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">{alertCount}</span>
          )}
        </button>
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
          <FiUser className="w-4 h-4 text-primary-foreground" />
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// KPI CARD
// ============================================================================

function KpiCard({ metric, value, trend, status, icon }: { metric: string; value: string; trend: string; status: string; icon: React.ReactNode }) {
  return (
    <Card className="shadow-md hover:shadow-lg transition-shadow duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="p-2 rounded-lg bg-secondary">{icon}</div>
          <div className="flex items-center gap-1">
            {trendIcon(trend)}
            <span className={`text-xs font-medium ${(trend ?? '').toLowerCase() === 'up' ? 'text-green-600' : (trend ?? '').toLowerCase() === 'down' ? 'text-red-600' : 'text-muted-foreground'}`}>{trend ?? '--'}</span>
          </div>
        </div>
        <div className="text-2xl font-bold text-foreground">{value ?? '--'}</div>
        <div className="flex items-center justify-between mt-1">
          <div className="text-xs text-muted-foreground font-medium">{metric ?? 'Unknown'}</div>
          <div className={`w-2 h-2 rounded-full ${(status ?? '').toLowerCase() === 'healthy' ? 'bg-green-500' : (status ?? '').toLowerCase() === 'warning' ? 'bg-orange-500' : 'bg-gray-400'}`} />
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// CHAT DRAWER
// ============================================================================

function ChatDrawer({ open, onClose, messages, onSend, loading }: { open: boolean; onClose: () => void; messages: ChatMessage[]; onSend: (msg: string) => void; loading: boolean }) {
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = () => {
    if (!input.trim() || loading) return
    onSend(input.trim())
    setInput('')
  }

  if (!open) return null

  return (
    <div className="fixed bottom-0 right-0 w-96 h-[500px] bg-card border border-border rounded-tl-xl shadow-2xl z-50 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <FiMessageSquare className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">AI Command Chat</span>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-secondary rounded-md transition-colors"><FiX className="w-4 h-4" /></button>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <FiMessageSquare className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Ask the Operations Intelligence Manager anything about your operations, metrics, or risks.</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground'}`}>
              {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-secondary rounded-lg px-4 py-3">
              <div className="flex items-center gap-2">
                <FiLoader className="w-3 h-3 animate-spin text-primary" />
                <span className="text-xs text-muted-foreground">Analyzing...</span>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <Input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="Ask about operations..." className="flex-1 text-sm" disabled={loading} />
          <Button size="sm" onClick={handleSend} disabled={loading || !input.trim()}><FiSend className="w-4 h-4" /></Button>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// DASHBOARD PAGE
// ============================================================================

function DashboardPage({ managerData, loading, onGenerateInsights, sampleMode }: { managerData: ManagerResponse | null; loading: boolean; onGenerateInsights: () => void; sampleMode: boolean }) {
  const data = sampleMode && !managerData ? SAMPLE_MANAGER_RESPONSE : managerData
  const metrics = Array.isArray(data?.key_metrics) ? data.key_metrics : []
  const recs = Array.isArray(data?.recommendations) ? data.recommendations : []
  const alerts = Array.isArray(data?.priority_alerts) ? data.priority_alerts : []
  const riskScore = data?.risk_assessment?.overall_risk_score ?? 0
  const riskLevel = data?.risk_assessment?.risk_level ?? 'Unknown'
  const topRisks = Array.isArray(data?.risk_assessment?.top_risks) ? data.risk_assessment.top_risks : []

  const kpiIcons = [
    <FiBarChart2 key="r" className="w-5 h-5 text-primary" />,
    <FiShield key="s" className="w-5 h-5 text-primary" />,
    <FiAlertCircle key="a" className="w-5 h-5 text-primary" />,
    <FiZap key="e" className="w-5 h-5 text-primary" />,
  ]

  const defaultMetrics = [
    { metric: 'Revenue', value: '--', trend: '--', status: 'healthy' },
    { metric: 'Risk Score', value: '--', trend: '--', status: 'moderate' },
    { metric: 'Active Alerts', value: '--', trend: '--', status: 'warning' },
    { metric: 'Efficiency Index', value: '--', trend: '--', status: 'healthy' },
  ]

  const displayMetrics = metrics.length > 0 ? metrics : defaultMetrics

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Operations Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Real-time intelligence across all operational domains</p>
        </div>
        <Button onClick={onGenerateInsights} disabled={loading} className="gap-2">
          {loading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiRefreshCw className="w-4 h-4" />}
          {loading ? 'Generating...' : 'Generate Insights'}
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <Card key={k} className="shadow-md"><CardContent className="p-5 space-y-3"><Skeleton className="h-10 w-10 rounded-lg" /><Skeleton className="h-8 w-24" /><Skeleton className="h-3 w-16" /></CardContent></Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {displayMetrics.map((m, i) => (
            <KpiCard key={i} metric={m.metric} value={m.value} trend={m.trend} status={m.status} icon={kpiIcons[i] ?? <FiActivity className="w-5 h-5 text-primary" />} />
          ))}
        </div>
      )}

      {data?.executive_summary && (
        <Card className="shadow-md">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <FiStar className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Executive Summary</span>
            </div>
            <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(data.executive_summary)}</div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiTrendingUp className="w-4 h-4 text-primary" />Performance Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={SAMPLE_TREND_DATA}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(25 55% 40%)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(25 55% 40%)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="effGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(180 35% 45%)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(180 35% 45%)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(35 25% 82%)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(30 15% 45%)" />
                    <YAxis tick={{ fontSize: 12 }} stroke="hsl(30 15% 45%)" />
                    <Tooltip contentStyle={{ background: 'hsl(40 35% 98%)', border: '1px solid hsl(35 25% 82%)', borderRadius: '0.5rem', fontSize: '12px' }} />
                    <Area type="monotone" dataKey="revenue" stroke="hsl(25 55% 40%)" fill="url(#revGrad)" strokeWidth={2} name="Revenue ($K)" />
                    <Area type="monotone" dataKey="efficiency" stroke="hsl(180 35% 45%)" fill="url(#effGrad)" strokeWidth={2} name="Efficiency (%)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiShield className="w-4 h-4 text-primary" />Risk Assessment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-foreground">{riskScore}</div>
                  <div className="text-xs text-muted-foreground mt-1">Risk Score</div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-muted-foreground">Level: {riskLevel}</span>
                    <span className="text-xs text-muted-foreground">{riskScore}/100</span>
                  </div>
                  <Progress value={riskScore} className="h-2" />
                </div>
              </div>
              {topRisks.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Top Risks</div>
                  {topRisks.map((risk, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <FiAlertTriangle className="w-3.5 h-3.5 mt-0.5 text-orange-500 flex-shrink-0" />
                      <span>{risk}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiZap className="w-4 h-4 text-primary" />AI Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64">
                {recs.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No recommendations yet. Generate insights to see AI-powered recommendations.</p>
                ) : (
                  <div className="space-y-3 pr-2">
                    {recs.map((r, i) => (
                      <div key={i} className="p-3 bg-secondary rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                          <Badge variant="outline" className="text-[10px]">{r?.priority ?? 'P3'}</Badge>
                          <span className="text-[10px] text-muted-foreground font-medium">{r?.impact ?? '--'} Impact</span>
                        </div>
                        <p className="text-sm text-foreground mt-1">{r?.recommendation ?? ''}</p>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiAlertCircle className="w-4 h-4 text-primary" />Alert Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-48">
                {alerts.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No alerts yet.</p>
                ) : (
                  <div className="space-y-2 pr-2">
                    {alerts.slice(0, 5).map((a, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-md bg-secondary">
                        <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${severityDot(a?.severity ?? '')}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-foreground truncate">{a?.alert ?? ''}</p>
                          <p className="text-[10px] text-muted-foreground capitalize">{a?.severity ?? 'Unknown'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {data?.data_quality && (
            <Card className="shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiDatabase className="w-4 h-4 text-primary" />Data Quality</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 mb-3">
                  <div className="text-2xl font-bold text-foreground">{data.data_quality?.score ?? 0}%</div>
                  <Progress value={data.data_quality?.score ?? 0} className="flex-1 h-2" />
                </div>
                {Array.isArray(data.data_quality?.issues) && data.data_quality.issues.length > 0 && (
                  <div className="space-y-1">
                    {data.data_quality.issues.map((issue, i) => (
                      <p key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                        <FiAlertCircle className="w-3 h-3 mt-0.5 text-orange-400 flex-shrink-0" />{issue}
                      </p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// DATA MANAGEMENT PAGE
// ============================================================================

function DataManagementPage({ onAuditLog, sampleMode }: { onAuditLog: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void; sampleMode: boolean }) {
  const [files, setFiles] = useState<File[]>([])
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<ManagerResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFiles = (newFiles: FileList | null) => {
    if (!newFiles) return
    setFiles((prev) => [...prev, ...Array.from(newFiles)])
    setError(null)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    handleFiles(e.dataTransfer.files)
  }

  const handleAnalyze = async () => {
    if (files.length === 0) { setError('Please upload at least one file first.'); return }
    setAnalyzing(true)
    setError(null)
    setUploadStatus('Uploading files...')
    try {
      const uploadResult = await uploadFiles(files)
      setUploadStatus('Files uploaded. Analyzing data...')
      onAuditLog({ user: 'Ops Admin', action: 'File Upload', entity: `${files.length} file(s)`, result: 'Success' })
      const assetIds = Array.isArray(uploadResult?.asset_ids) ? uploadResult.asset_ids : []
      const result = await callAIAgent('Analyze the uploaded data files and provide a comprehensive operational intelligence report with key metrics, risk assessment, and recommendations.', MANAGER_AGENT_ID, assetIds.length > 0 ? { assets: assetIds } : undefined)
      const parsed = parseManagerResponse(result)
      if (parsed) {
        setAnalysisResult(parsed)
        setUploadStatus('Analysis complete.')
        onAuditLog({ user: 'Ops Admin', action: 'Data Analysis', entity: 'Manager Agent', result: 'Success' })
      } else {
        setError('Failed to parse analysis results. Please try again.')
        setUploadStatus(null)
      }
    } catch (err: any) {
      setError(err?.message ?? 'An error occurred during analysis.')
      setUploadStatus(null)
    } finally {
      setAnalyzing(false)
    }
  }

  const removeFile = (index: number) => { setFiles((prev) => prev.filter((_, i) => i !== index)) }

  const displayResult = analysisResult ?? (sampleMode ? SAMPLE_MANAGER_RESPONSE : null)

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Data Management</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Upload datasets for AI-powered analysis and insight generation</p>
      </div>

      <Card className="shadow-md">
        <CardContent className="p-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
          >
            <FiUpload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-medium text-foreground">Drag and drop files here, or click to browse</p>
            <p className="text-xs text-muted-foreground mt-1">Supports CSV, JSON, and Excel files</p>
            <input ref={fileInputRef} type="file" multiple accept=".csv,.json,.xlsx,.xls" onChange={(e) => handleFiles(e.target.files)} className="hidden" />
          </div>

          {files.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="text-sm font-semibold text-foreground">Uploaded Files ({files.length})</div>
              {files.map((f, i) => (
                <div key={i} className="flex items-center justify-between bg-secondary rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FiFileText className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground truncate">{f.name}</span>
                    <span className="text-xs text-muted-foreground">({(f.size / 1024).toFixed(1)} KB)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">Ready</Badge>
                    <button onClick={(e) => { e.stopPropagation(); removeFile(i) }} className="p-1 hover:bg-destructive/10 rounded transition-colors"><FiTrash2 className="w-3.5 h-3.5 text-destructive" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center gap-3">
            <Button onClick={handleAnalyze} disabled={analyzing || files.length === 0} className="gap-2">
              {analyzing ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiActivity className="w-4 h-4" />}
              {analyzing ? 'Analyzing...' : 'Analyze Data'}
            </Button>
            {uploadStatus && <span className="text-xs text-green-600 flex items-center gap-1"><FiCheck className="w-3 h-3" />{uploadStatus}</span>}
            {error && <span className="text-xs text-destructive flex items-center gap-1"><FiAlertCircle className="w-3 h-3" />{error}</span>}
          </div>
        </CardContent>
      </Card>

      {analyzing && (
        <Card className="shadow-md"><CardContent className="p-6 space-y-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-20 w-full" /></CardContent></Card>
      )}

      {!analyzing && displayResult && (
        <div className="space-y-4">
          <Card className="shadow-md">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiDatabase className="w-4 h-4 text-primary" />Data Quality Score</CardTitle></CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="text-3xl font-bold text-foreground">{displayResult.data_quality?.score ?? 0}%</div>
                <Progress value={displayResult.data_quality?.score ?? 0} className="flex-1 h-3" />
              </div>
              {Array.isArray(displayResult.data_quality?.issues) && displayResult.data_quality.issues.length > 0 && (
                <div className="mt-3 space-y-1">
                  {displayResult.data_quality.issues.map((iss, i) => (
                    <p key={i} className="text-xs text-muted-foreground flex items-start gap-1.5"><FiAlertCircle className="w-3 h-3 mt-0.5 text-orange-400 flex-shrink-0" />{iss}</p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {Array.isArray(displayResult.key_metrics) && displayResult.key_metrics.length > 0 && (
            <Card className="shadow-md">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiBarChart2 className="w-4 h-4 text-primary" />Key Metrics</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>Metric</TableHead><TableHead>Value</TableHead><TableHead>Trend</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {displayResult.key_metrics.map((m, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium text-sm">{m?.metric ?? '--'}</TableCell>
                        <TableCell className="text-sm">{m?.value ?? '--'}</TableCell>
                        <TableCell>{trendIcon(m?.trend ?? '')}</TableCell>
                        <TableCell><Badge variant="outline" className="text-[10px] capitalize">{m?.status ?? '--'}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {displayResult.executive_summary && (
            <Card className="shadow-md">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Analysis Summary</CardTitle></CardHeader>
              <CardContent>{renderMarkdown(displayResult.executive_summary)}</CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// WORKFLOWS PAGE
// ============================================================================

function WorkflowsPage({ managerData, onAuditLog, sampleMode }: { managerData: ManagerResponse | null; onAuditLog: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void; sampleMode: boolean }) {
  const [workflows, setWorkflows] = useState<SavedWorkflow[]>([])
  const [workflowInput, setWorkflowInput] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generatedWorkflow, setGeneratedWorkflow] = useState<{ name: string; description: string; trigger: string } | null>(null)
  const [selectedWorkflow, setSelectedWorkflow] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [initSample, setInitSample] = useState(false)

  const data = sampleMode && !managerData ? SAMPLE_MANAGER_RESPONSE : managerData
  const suggestions = Array.isArray(data?.workflow_suggestions) ? data.workflow_suggestions : []

  useEffect(() => {
    if (sampleMode && !initSample) {
      setWorkflows([
        { id: 'wf1', name: 'Supply Chain Alert Escalation', description: 'Auto-escalate supply chain disruptions to procurement and logistics leads', trigger: 'When supply chain delay exceeds 24 hours', status: 'Active', createdAt: '2025-01-15T10:30:00Z' },
        { id: 'wf2', name: 'Security Patch Deployment', description: 'Automated deployment pipeline for critical security patches', trigger: 'When security vulnerability is classified as Critical', status: 'Draft', createdAt: '2025-01-14T14:00:00Z' },
      ])
      setInitSample(true)
    }
  }, [sampleMode, initSample])

  const handleGenerate = async () => {
    if (!workflowInput.trim()) return
    setGenerating(true)
    setError(null)
    try {
      const result = await callAIAgent(`Design a workflow automation rule for: ${workflowInput}. Provide a name, description, and trigger condition.`, MANAGER_AGENT_ID)
      const wfSuggestions = Array.isArray(result?.response?.result?.workflow_suggestions) ? result.response.result.workflow_suggestions : []
      if (wfSuggestions.length > 0) {
        setGeneratedWorkflow(wfSuggestions[0])
      } else {
        setGeneratedWorkflow({ name: `Workflow: ${workflowInput.slice(0, 40)}`, description: result?.response?.result?.executive_summary ?? 'Generated workflow automation', trigger: `When "${workflowInput}" condition is detected` })
      }
      onAuditLog({ user: 'Ops Admin', action: 'Generate Workflow', entity: workflowInput.slice(0, 50), result: 'Success' })
    } catch (err: any) {
      setError(err?.message ?? 'Failed to generate workflow.')
    } finally {
      setGenerating(false)
    }
  }

  const handleSave = () => {
    if (!generatedWorkflow) return
    const newWf: SavedWorkflow = { id: generateId(), name: generatedWorkflow.name ?? 'Untitled', description: generatedWorkflow.description ?? '', trigger: generatedWorkflow.trigger ?? '', status: 'Draft', createdAt: nowTimestamp() }
    setWorkflows((prev) => [newWf, ...prev])
    setGeneratedWorkflow(null)
    setWorkflowInput('')
    onAuditLog({ user: 'Ops Admin', action: 'Save Workflow', entity: newWf.name, result: 'Success' })
  }

  const toggleStatus = (id: string) => { setWorkflows((prev) => prev.map((wf) => wf.id === id ? { ...wf, status: wf.status === 'Active' ? 'Paused' : 'Active' } : wf)) }
  const deleteWorkflow = (id: string) => { setWorkflows((prev) => prev.filter((wf) => wf.id !== id)) }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Workflow Automation</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Design and manage AI-powered automation rules</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2">
          <Card className="shadow-md h-full">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiGitBranch className="w-4 h-4 text-primary" />Saved Workflows ({workflows.length})</CardTitle></CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px]">
                {workflows.length === 0 ? (
                  <div className="text-center py-8"><FiGitBranch className="w-8 h-8 mx-auto text-muted-foreground mb-2" /><p className="text-sm text-muted-foreground">No workflows yet. Create one using the editor.</p></div>
                ) : (
                  <div className="space-y-2 pr-2">
                    {workflows.map((wf) => (
                      <div key={wf.id} onClick={() => setSelectedWorkflow(selectedWorkflow === wf.id ? null : wf.id)} className={`p-3 rounded-lg cursor-pointer transition-colors ${selectedWorkflow === wf.id ? 'bg-primary/10 border border-primary/30' : 'bg-secondary hover:bg-secondary/80'}`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-foreground truncate">{wf.name}</span>
                          <Badge variant={wf.status === 'Active' ? 'default' : 'outline'} className="text-[10px]">{wf.status}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">{wf.description}</p>
                        {selectedWorkflow === wf.id && (
                          <div className="mt-2 pt-2 border-t border-border flex items-center gap-2">
                            <Button size="sm" variant="outline" className="text-xs h-7" onClick={(e) => { e.stopPropagation(); toggleStatus(wf.id) }}>
                              {wf.status === 'Active' ? <><FiPause className="w-3 h-3 mr-1" />Pause</> : <><FiPlay className="w-3 h-3 mr-1" />Activate</>}
                            </Button>
                            <Button size="sm" variant="outline" className="text-xs h-7 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); deleteWorkflow(wf.id) }}>
                              <FiTrash2 className="w-3 h-3 mr-1" />Delete
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <Card className="shadow-md">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Workflow Editor</CardTitle><CardDescription className="text-xs">Describe your automation rule in natural language</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={workflowInput} onChange={(e) => setWorkflowInput(e.target.value)} placeholder="Example: When a critical security alert is detected, automatically notify the security team on Slack, create an incident ticket, and escalate to the CTO if not resolved within 2 hours..." rows={5} className="text-sm" />
              <div className="flex items-center gap-3">
                <Button onClick={handleGenerate} disabled={generating || !workflowInput.trim()} className="gap-2">
                  {generating ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiZap className="w-4 h-4" />}
                  {generating ? 'Generating...' : 'Generate Workflow'}
                </Button>
                {error && <span className="text-xs text-destructive">{error}</span>}
              </div>
            </CardContent>
          </Card>

          {generating && <Card className="shadow-md"><CardContent className="p-6 space-y-3"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-16 w-full" /></CardContent></Card>}

          {!generating && generatedWorkflow && (
            <Card className="shadow-md border-primary/30">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold text-primary">Generated Workflow</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-3">
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-blue-600 mb-1">IF (Trigger)</div>
                    <p className="text-sm text-foreground">{generatedWorkflow.trigger ?? ''}</p>
                  </div>
                  <div className="flex justify-center"><FiChevronDown className="w-5 h-5 text-muted-foreground" /></div>
                  <div className="p-3 bg-green-50 rounded-lg border border-green-100">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-green-600 mb-1">THEN (Action)</div>
                    <p className="text-sm text-foreground">{generatedWorkflow.description ?? ''}</p>
                  </div>
                  <div className="flex justify-center"><FiChevronDown className="w-5 h-5 text-muted-foreground" /></div>
                  <div className="p-3 bg-purple-50 rounded-lg border border-purple-100">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-purple-600 mb-1">WORKFLOW NAME</div>
                    <p className="text-sm font-medium text-foreground">{generatedWorkflow.name ?? ''}</p>
                  </div>
                </div>
                <Button onClick={handleSave} className="w-full gap-2"><FiCheck className="w-4 h-4" />Save Workflow</Button>
              </CardContent>
            </Card>
          )}

          {suggestions.length > 0 && (
            <Card className="shadow-md">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiStar className="w-4 h-4 text-primary" />AI-Suggested Workflows</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {suggestions.map((s, i) => (
                    <div key={i} className="p-3 bg-secondary rounded-lg cursor-pointer hover:bg-secondary/80 transition-colors" onClick={() => { setWorkflowInput(s?.description ?? ''); setGeneratedWorkflow({ name: s?.name ?? '', description: s?.description ?? '', trigger: s?.trigger ?? '' }) }}>
                      <div className="text-sm font-medium text-foreground">{s?.name ?? ''}</div>
                      <p className="text-xs text-muted-foreground mt-0.5">{s?.description ?? ''}</p>
                      <div className="flex items-center gap-1 mt-1"><FiClock className="w-3 h-3 text-muted-foreground" /><span className="text-[10px] text-muted-foreground">{s?.trigger ?? ''}</span></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// ALERTS & NOTIFICATIONS PAGE
// ============================================================================

function AlertsPage({ managerData, onAuditLog, sampleMode }: { managerData: ManagerResponse | null; onAuditLog: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void; sampleMode: boolean }) {
  const data = sampleMode && !managerData ? SAMPLE_MANAGER_RESPONSE : managerData
  const alerts = Array.isArray(data?.priority_alerts) ? data.priority_alerts : []
  const [selectedAlerts, setSelectedAlerts] = useState<number[]>([])
  const [slackDialogOpen, setSlackDialogOpen] = useState(false)
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [slackForm, setSlackForm] = useState({ channel: '', message: '', priority: 'High' })
  const [emailForm, setEmailForm] = useState({ recipient: '', subject: '', body: '' })
  const [sendingSlack, setSendingSlack] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [slackResult, setSlackResult] = useState<{ status: string; channel?: string; message_preview?: string } | null>(null)
  const [emailResult, setEmailResult] = useState<{ status: string; recipient?: string; subject?: string } | null>(null)
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const toggleAlert = (index: number) => { setSelectedAlerts((prev) => prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]) }
  const selectAll = () => { setSelectedAlerts(selectedAlerts.length === alerts.length ? [] : alerts.map((_, i) => i)) }

  const openSlackDialog = () => {
    const selected = selectedAlerts.map((i) => alerts[i]).filter(Boolean)
    const msg = selected.map((a) => `[${(a?.severity ?? 'Unknown').toUpperCase()}] ${a?.alert ?? ''}\nAction: ${a?.recommended_action ?? ''}`).join('\n\n')
    setSlackForm((prev) => ({ ...prev, message: msg, priority: selected[0]?.severity ?? 'High' }))
    setSlackResult(null)
    setSlackDialogOpen(true)
  }

  const openEmailDialog = () => {
    const selected = selectedAlerts.map((i) => alerts[i]).filter(Boolean)
    const body = selected.map((a) => `[${(a?.severity ?? 'Unknown').toUpperCase()}] ${a?.alert ?? ''}\nRecommended Action: ${a?.recommended_action ?? ''}`).join('\n\n')
    setEmailForm((prev) => ({ ...prev, subject: `Operations Alert: ${selected.length} item(s) requiring attention`, body }))
    setEmailResult(null)
    setEmailDialogOpen(true)
  }

  const handleSendSlack = async () => {
    if (!slackForm.channel.trim() || !slackForm.message.trim()) return
    setSendingSlack(true)
    try {
      const result = await callAIAgent(`Send this alert to Slack channel #${slackForm.channel}. Priority: ${slackForm.priority}. Message: ${slackForm.message}`, SLACK_AGENT_ID)
      const r = result?.response?.result
      setSlackResult({ status: r?.status ?? 'sent', channel: r?.channel ?? slackForm.channel, message_preview: r?.message_preview ?? '' })
      onAuditLog({ user: 'Ops Admin', action: 'Slack Notification', entity: `#${slackForm.channel}`, result: r?.status ?? 'sent' })
      setStatusMsg({ type: 'success', text: `Slack notification sent to #${slackForm.channel}` })
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message ?? 'Failed to send Slack notification' })
    } finally {
      setSendingSlack(false)
    }
  }

  const handleSendEmail = async () => {
    if (!emailForm.recipient.trim() || !emailForm.subject.trim() || !emailForm.body.trim()) return
    setSendingEmail(true)
    try {
      const result = await callAIAgent(`Send email to ${emailForm.recipient}. Subject: ${emailForm.subject}. Body: ${emailForm.body}`, EMAIL_AGENT_ID)
      const r = result?.response?.result
      setEmailResult({ status: r?.status ?? 'sent', recipient: r?.recipient ?? emailForm.recipient, subject: r?.subject ?? emailForm.subject })
      onAuditLog({ user: 'Ops Admin', action: 'Email Notification', entity: emailForm.recipient, result: r?.status ?? 'sent' })
      setStatusMsg({ type: 'success', text: `Email sent to ${emailForm.recipient}` })
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message ?? 'Failed to send email' })
    } finally {
      setSendingEmail(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Alerts & Notifications</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Monitor alerts and send notifications to your team</p>
        </div>
        {selectedAlerts.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{selectedAlerts.length} selected</span>
            <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={openSlackDialog}><FiHash className="w-3.5 h-3.5" />Send to Slack</Button>
            <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={openEmailDialog}><FiMail className="w-3.5 h-3.5" />Send via Email</Button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {statusMsg.type === 'success' ? <FiCheck className="w-4 h-4" /> : <FiAlertCircle className="w-4 h-4" />}
          {statusMsg.text}
          <button onClick={() => setStatusMsg(null)} className="ml-auto"><FiX className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <Card className="shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiAlertTriangle className="w-4 h-4 text-primary" />Alert Feed ({alerts.length})</CardTitle>
            {alerts.length > 0 && <Button size="sm" variant="ghost" className="text-xs h-7" onClick={selectAll}>{selectedAlerts.length === alerts.length ? 'Deselect All' : 'Select All'}</Button>}
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            {alerts.length === 0 ? (
              <div className="text-center py-12"><FiAlertTriangle className="w-10 h-10 mx-auto text-muted-foreground mb-3" /><p className="text-sm text-muted-foreground">No alerts yet. Generate insights from the Dashboard to populate alerts.</p></div>
            ) : (
              <div className="space-y-2 pr-2">
                {alerts.map((alert, i) => (
                  <div key={i} className={`p-4 rounded-lg border transition-colors ${selectedAlerts.includes(i) ? 'bg-primary/5 border-primary/30' : 'bg-card border-border hover:border-primary/20'}`}>
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5"><Checkbox checked={selectedAlerts.includes(i)} onCheckedChange={() => toggleAlert(i)} /></div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${severityDot(alert?.severity ?? '')}`} />
                          <Badge className={`text-[10px] ${severityColor(alert?.severity ?? '')}`}>{alert?.severity ?? 'Unknown'}</Badge>
                        </div>
                        <p className="text-sm font-medium text-foreground">{alert?.alert ?? ''}</p>
                        <div className="flex items-start gap-1.5 mt-2">
                          <FiChevronRight className="w-3.5 h-3.5 mt-0.5 text-primary flex-shrink-0" />
                          <p className="text-xs text-muted-foreground">{alert?.recommended_action ?? ''}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      <Dialog open={slackDialogOpen} onOpenChange={setSlackDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><FiHash className="w-4 h-4 text-primary" />Send to Slack</DialogTitle>
            <DialogDescription>Send selected alerts to a Slack channel</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div><Label htmlFor="slackChannel" className="text-sm">Channel Name *</Label><Input id="slackChannel" placeholder="general" value={slackForm.channel} onChange={(e) => setSlackForm((prev) => ({ ...prev, channel: e.target.value }))} className="mt-1" /></div>
            <div>
              <Label className="text-sm">Priority</Label>
              <Select value={slackForm.priority} onValueChange={(val) => setSlackForm((prev) => ({ ...prev, priority: val }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="Critical">Critical</SelectItem><SelectItem value="High">High</SelectItem><SelectItem value="Medium">Medium</SelectItem><SelectItem value="Low">Low</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label htmlFor="slackMsg" className="text-sm">Message *</Label><Textarea id="slackMsg" rows={6} value={slackForm.message} onChange={(e) => setSlackForm((prev) => ({ ...prev, message: e.target.value }))} className="mt-1 text-sm" /></div>
            {slackResult && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm">
                <div className="flex items-center gap-1 text-green-700 font-medium"><FiCheck className="w-4 h-4" />Sent successfully</div>
                <p className="text-xs text-green-600 mt-1">Channel: #{slackResult.channel} | Status: {slackResult.status}</p>
              </div>
            )}
            <Button onClick={handleSendSlack} disabled={sendingSlack || !slackForm.channel.trim() || !slackForm.message.trim()} className="w-full gap-2">
              {sendingSlack ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
              {sendingSlack ? 'Sending...' : 'Send to Slack'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><FiMail className="w-4 h-4 text-primary" />Send via Email</DialogTitle>
            <DialogDescription>Send selected alerts via email</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div><Label htmlFor="emailRecipient" className="text-sm">Recipient Email *</Label><Input id="emailRecipient" type="email" placeholder="team@company.com" value={emailForm.recipient} onChange={(e) => setEmailForm((prev) => ({ ...prev, recipient: e.target.value }))} className="mt-1" /></div>
            <div><Label htmlFor="emailSubject" className="text-sm">Subject *</Label><Input id="emailSubject" value={emailForm.subject} onChange={(e) => setEmailForm((prev) => ({ ...prev, subject: e.target.value }))} className="mt-1" /></div>
            <div><Label htmlFor="emailBody" className="text-sm">Message Body *</Label><Textarea id="emailBody" rows={6} value={emailForm.body} onChange={(e) => setEmailForm((prev) => ({ ...prev, body: e.target.value }))} className="mt-1 text-sm" /></div>
            {emailResult && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm">
                <div className="flex items-center gap-1 text-green-700 font-medium"><FiCheck className="w-4 h-4" />Sent successfully</div>
                <p className="text-xs text-green-600 mt-1">To: {emailResult.recipient} | Subject: {emailResult.subject}</p>
              </div>
            )}
            <Button onClick={handleSendEmail} disabled={sendingEmail || !emailForm.recipient.trim() || !emailForm.subject.trim() || !emailForm.body.trim()} className="w-full gap-2">
              {sendingEmail ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiMail className="w-4 h-4" />}
              {sendingEmail ? 'Sending...' : 'Send Email'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================================
// AUDIT LOGS PAGE
// ============================================================================

function AuditLogsPage({ logs }: { logs: AuditEntry[] }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const filteredLogs = logs.filter((log) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      if (!(log.action?.toLowerCase().includes(q) || log.entity?.toLowerCase().includes(q) || log.user?.toLowerCase().includes(q))) return false
    }
    if (actionFilter !== 'all' && log.action !== actionFilter) return false
    if (dateFrom && log.timestamp < dateFrom) return false
    if (dateTo && log.timestamp > dateTo + 'T23:59:59') return false
    return true
  })

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action)))

  const exportCSV = () => {
    const header = 'Timestamp,User,Action,Entity,Result\n'
    const rows = filteredLogs.map((l) => `"${l.timestamp}","${l.user}","${l.action}","${l.entity}","${l.result}"`).join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'audit_logs.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Audit Logs</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Track all actions and interactions within the system</p>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={exportCSV} disabled={filteredLogs.length === 0}><FiDownload className="w-3.5 h-3.5" />Export CSV</Button>
      </div>

      <Card className="shadow-md">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Search logs..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 text-sm" />
              </div>
            </div>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-[180px] text-sm"><SelectValue placeholder="Filter by action" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                {uniqueActions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-[150px] text-sm" />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-[150px] text-sm" />
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-md">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Timestamp</TableHead>
                <TableHead className="text-xs">User</TableHead>
                <TableHead className="text-xs">Action</TableHead>
                <TableHead className="text-xs">Entity</TableHead>
                <TableHead className="text-xs">Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-12 text-sm text-muted-foreground">{logs.length === 0 ? 'No audit logs yet. Actions you perform will be tracked here.' : 'No logs match the current filters.'}</TableCell></TableRow>
              ) : (
                filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs text-muted-foreground">{new Date(log.timestamp).toLocaleString()}</TableCell>
                    <TableCell className="text-sm">{log.user}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{log.action}</Badge></TableCell>
                    <TableCell className="text-sm max-w-[200px] truncate">{log.entity}</TableCell>
                    <TableCell><span className={`text-xs font-medium ${log.result === 'Success' ? 'text-green-600' : log.result === 'Failed' ? 'text-destructive' : 'text-muted-foreground'}`}>{log.result}</span></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================================
// SETTINGS PAGE
// ============================================================================

function SettingsPage({ onAuditLog }: { onAuditLog: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void }) {
  const [settingsTab, setSettingsTab] = useState('schedule')
  const [scheduleId, setScheduleId] = useState(SCHEDULE_ID)
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(true)
  const [executionLogs, setExecutionLogs] = useState<ExecutionLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [emailSaved, setEmailSaved] = useState(false)
  const [savingEmail, setSavingEmail] = useState(false)
  const [toggleLoading, setToggleLoading] = useState(false)
  const [triggerLoading, setTriggerLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [notifPrefs, setNotifPrefs] = useState({ slackChannel: '#ops-alerts', emailDefault: '', criticalThreshold: '90', highThreshold: '70', mediumThreshold: '50', lowThreshold: '30' })
  const [profile, setProfile] = useState({ name: 'Ops Admin', email: 'admin@insightops.io', role: 'Operations Manager' })

  const currentSchedule = schedules.find((s) => s.id === scheduleId)
  const isActive = currentSchedule?.is_active ?? false

  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await listSchedules()
      if (result?.success && Array.isArray(result?.schedules)) { setSchedules(result.schedules) }
    } catch (err) { /* silent */ } finally { setScheduleLoading(false) }
  }, [])

  const loadLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const result = await getScheduleLogs(scheduleId)
      if (result?.success && Array.isArray(result?.executions)) { setExecutionLogs(result.executions) }
    } catch (err) { /* silent */ } finally { setLogsLoading(false) }
  }, [scheduleId])

  useEffect(() => { loadSchedules() }, [loadSchedules])
  useEffect(() => { if (settingsTab === 'schedule') { loadLogs() } }, [settingsTab, loadLogs])

  const handleSaveEmail = async () => {
    if (!recipientEmail.trim()) return
    setSavingEmail(true)
    setStatusMsg(null)
    try {
      const baseMsg = "Generate today's operational intelligence report and send it via email"
      const result = await updateScheduleMessage(scheduleId, `${baseMsg}\n\nRecipient email: ${recipientEmail}`)
      if (result?.success && result?.newScheduleId) {
        setScheduleId(result.newScheduleId)
        setEmailSaved(true)
        await loadSchedules()
        setStatusMsg({ type: 'success', text: 'Recipient email saved and synced with schedule' })
        onAuditLog({ user: 'Ops Admin', action: 'Update Schedule Email', entity: recipientEmail, result: 'Success' })
      } else {
        setEmailSaved(true)
        setStatusMsg({ type: 'success', text: 'Recipient email saved' })
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message ?? 'Failed to save email' })
    } finally { setSavingEmail(false) }
  }

  const handleToggleSchedule = async () => {
    if (!emailSaved) { setStatusMsg({ type: 'error', text: 'Please save a recipient email before activating the schedule' }); return }
    setToggleLoading(true)
    setStatusMsg(null)
    try {
      if (isActive) {
        await pauseSchedule(scheduleId)
        onAuditLog({ user: 'Ops Admin', action: 'Pause Schedule', entity: scheduleId, result: 'Success' })
      } else {
        await resumeSchedule(scheduleId)
        onAuditLog({ user: 'Ops Admin', action: 'Resume Schedule', entity: scheduleId, result: 'Success' })
      }
      await loadSchedules()
      setStatusMsg({ type: 'success', text: isActive ? 'Schedule paused' : 'Schedule activated' })
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message ?? 'Failed to toggle schedule' })
      await loadSchedules()
    } finally { setToggleLoading(false) }
  }

  const handleTriggerNow = async () => {
    setTriggerLoading(true)
    setStatusMsg(null)
    try {
      await triggerScheduleNow(scheduleId)
      setStatusMsg({ type: 'success', text: 'Schedule triggered manually. Check logs for results.' })
      onAuditLog({ user: 'Ops Admin', action: 'Manual Trigger', entity: scheduleId, result: 'Success' })
      setTimeout(() => loadLogs(), 3000)
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message ?? 'Failed to trigger schedule' })
    } finally { setTriggerLoading(false) }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Settings</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Configure reports, notifications, and preferences</p>
      </div>

      {statusMsg && (
        <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {statusMsg.type === 'success' ? <FiCheck className="w-4 h-4" /> : <FiAlertCircle className="w-4 h-4" />}
          {statusMsg.text}
          <button onClick={() => setStatusMsg(null)} className="ml-auto"><FiX className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <Tabs value={settingsTab} onValueChange={setSettingsTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="schedule" className="text-sm gap-1.5"><FiClock className="w-3.5 h-3.5" />Report Schedule</TabsTrigger>
          <TabsTrigger value="notifications" className="text-sm gap-1.5"><FiBell className="w-3.5 h-3.5" />Notifications</TabsTrigger>
          <TabsTrigger value="profile" className="text-sm gap-1.5"><FiUser className="w-3.5 h-3.5" />Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="schedule" className="space-y-4">
          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiClock className="w-4 h-4 text-primary" />Scheduled Report Configuration</CardTitle>
              <CardDescription className="text-xs">Daily operational intelligence reports via email</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Schedule Status</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <div className={`w-2.5 h-2.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                      <span className="text-sm font-medium text-foreground">{isActive ? 'Active' : 'Paused'}</span>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Frequency</Label>
                    <p className="text-sm text-foreground mt-0.5">{cronToHuman('0 9 * * *')}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Timezone</Label>
                    <p className="text-sm text-foreground mt-0.5">{currentSchedule?.timezone ?? 'America/New_York'}</p>
                  </div>
                  {currentSchedule?.next_run_time && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Next Run</Label>
                      <p className="text-sm text-foreground mt-0.5">{new Date(currentSchedule.next_run_time).toLocaleString()}</p>
                    </div>
                  )}
                  <div>
                    <Label className="text-xs text-muted-foreground">Schedule ID</Label>
                    <p className="text-xs text-muted-foreground mt-0.5 font-mono">{scheduleId}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <Label htmlFor="recipientEmail" className="text-xs text-muted-foreground">Recipient Email *</Label>
                    <div className="flex gap-2 mt-1">
                      <Input id="recipientEmail" type="email" placeholder="reports@company.com" value={recipientEmail} onChange={(e) => { setRecipientEmail(e.target.value); setEmailSaved(false) }} className="text-sm" />
                      <Button size="sm" onClick={handleSaveEmail} disabled={savingEmail || !recipientEmail.trim()} className="gap-1">
                        {savingEmail ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiCheck className="w-3.5 h-3.5" />}Save
                      </Button>
                    </div>
                    {emailSaved && <p className="text-[10px] text-green-600 mt-1 flex items-center gap-1"><FiCheck className="w-3 h-3" />Email saved</p>}
                  </div>
                  <Separator />
                  <div className="space-y-2">
                    <Button onClick={handleToggleSchedule} disabled={toggleLoading || (!emailSaved && !isActive)} variant={isActive ? 'outline' : 'default'} className="w-full gap-2">
                      {toggleLoading ? <FiLoader className="w-4 h-4 animate-spin" /> : isActive ? <FiPause className="w-4 h-4" /> : <FiPlay className="w-4 h-4" />}
                      {toggleLoading ? 'Processing...' : isActive ? 'Pause Schedule' : 'Activate Schedule'}
                    </Button>
                    {!emailSaved && !isActive && <p className="text-[10px] text-orange-600 text-center">Save a recipient email first to enable activation</p>}
                    <Button onClick={handleTriggerNow} disabled={triggerLoading} variant="outline" className="w-full gap-2">
                      {triggerLoading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiPlay className="w-4 h-4" />}
                      {triggerLoading ? 'Triggering...' : 'Trigger Now'}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2"><FiFileText className="w-4 h-4 text-primary" />Execution History</CardTitle>
                <Button size="sm" variant="ghost" className="text-xs h-7 gap-1" onClick={loadLogs} disabled={logsLoading}><FiRefreshCw className={`w-3 h-3 ${logsLoading ? 'animate-spin' : ''}`} />Refresh</Button>
              </div>
            </CardHeader>
            <CardContent>
              {scheduleLoading || logsLoading ? (
                <div className="space-y-2">{[1, 2, 3].map((k) => <Skeleton key={k} className="h-10 w-full" />)}</div>
              ) : executionLogs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No execution logs yet.</p>
              ) : (
                <ScrollArea className="h-64">
                  <Table>
                    <TableHeader><TableRow><TableHead className="text-xs">Executed At</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs">Attempt</TableHead><TableHead className="text-xs">Details</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {executionLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs">{new Date(log.executed_at).toLocaleString()}</TableCell>
                          <TableCell><Badge variant={log.success ? 'default' : 'destructive'} className="text-[10px]">{log.success ? 'Success' : 'Failed'}</Badge></TableCell>
                          <TableCell className="text-xs">{log.attempt}/{log.max_attempts}</TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{log.error_message ?? 'Completed'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <Card className="shadow-md">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiHash className="w-4 h-4 text-primary" />Slack Configuration</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label className="text-xs text-muted-foreground">Default Channel</Label><Input value={notifPrefs.slackChannel} onChange={(e) => setNotifPrefs((prev) => ({ ...prev, slackChannel: e.target.value }))} className="mt-1 text-sm" placeholder="#ops-alerts" /></div>
            </CardContent>
          </Card>
          <Card className="shadow-md">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiMail className="w-4 h-4 text-primary" />Email Configuration</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label className="text-xs text-muted-foreground">Default Recipient</Label><Input type="email" value={notifPrefs.emailDefault} onChange={(e) => setNotifPrefs((prev) => ({ ...prev, emailDefault: e.target.value }))} className="mt-1 text-sm" placeholder="team@company.com" /></div>
            </CardContent>
          </Card>
          <Card className="shadow-md">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiAlertTriangle className="w-4 h-4 text-primary" />Alert Thresholds</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div><Label className="text-xs text-muted-foreground">Critical</Label><Input type="number" value={notifPrefs.criticalThreshold} onChange={(e) => setNotifPrefs((prev) => ({ ...prev, criticalThreshold: e.target.value }))} className="mt-1 text-sm" /></div>
                <div><Label className="text-xs text-muted-foreground">High</Label><Input type="number" value={notifPrefs.highThreshold} onChange={(e) => setNotifPrefs((prev) => ({ ...prev, highThreshold: e.target.value }))} className="mt-1 text-sm" /></div>
                <div><Label className="text-xs text-muted-foreground">Medium</Label><Input type="number" value={notifPrefs.mediumThreshold} onChange={(e) => setNotifPrefs((prev) => ({ ...prev, mediumThreshold: e.target.value }))} className="mt-1 text-sm" /></div>
                <div><Label className="text-xs text-muted-foreground">Low</Label><Input type="number" value={notifPrefs.lowThreshold} onChange={(e) => setNotifPrefs((prev) => ({ ...prev, lowThreshold: e.target.value }))} className="mt-1 text-sm" /></div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile" className="space-y-4">
          <Card className="shadow-md">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><FiUser className="w-4 h-4 text-primary" />Profile Information</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div><Label className="text-xs text-muted-foreground">Display Name</Label><Input value={profile.name} onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))} className="mt-1 text-sm" /></div>
              <div><Label className="text-xs text-muted-foreground">Email</Label><Input type="email" value={profile.email} onChange={(e) => setProfile((prev) => ({ ...prev, email: e.target.value }))} className="mt-1 text-sm" /></div>
              <div><Label className="text-xs text-muted-foreground">Role</Label><Input value={profile.role} onChange={(e) => setProfile((prev) => ({ ...prev, role: e.target.value }))} className="mt-1 text-sm" /></div>
              <Button variant="outline" size="sm" className="gap-1.5"><FiCheck className="w-3.5 h-3.5" />Save Changes</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ============================================================================
// AGENT STATUS PANEL
// ============================================================================

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Operations Intelligence Manager', purpose: 'Coordinates analysis, risk assessment, and recommendations' },
    { id: SLACK_AGENT_ID, name: 'Slack Notification Agent', purpose: 'Sends alerts and summaries to Slack channels' },
    { id: EMAIL_AGENT_ID, name: 'Email Notification Agent', purpose: 'Delivers reports and alerts via email' },
    { id: SCHEDULED_REPORT_AGENT_ID, name: 'Scheduled Report Agent', purpose: 'Generates periodic operational reports' },
  ]

  return (
    <Card className="shadow-md">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5"><FiActivity className="w-3.5 h-3.5" />Agent Status</CardTitle>
      </CardHeader>
      <CardContent className="py-2">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2 py-1.5 px-2 rounded-md bg-secondary/50">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-gray-300'}`} />
              <div className="flex-1 min-w-0">
                <span className="text-xs font-medium text-foreground block truncate">{agent.name}</span>
                <span className="text-[10px] text-muted-foreground block truncate">{agent.purpose}</span>
              </div>
              {activeAgentId === agent.id && <FiLoader className="w-3 h-3 animate-spin text-primary flex-shrink-0" />}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// MAIN PAGE EXPORT
// ============================================================================

export default function Page() {
  const [currentPage, setCurrentPage] = useState<PageKey>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleMode, setSampleMode] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [managerData, setManagerData] = useState<ManagerResponse | null>(null)
  const [managerLoading, setManagerLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([])

  const addAuditLog = useCallback((entry: Omit<AuditEntry, 'id' | 'timestamp'>) => {
    setAuditLogs((prev) => [{ id: generateId(), timestamp: nowTimestamp(), ...entry }, ...prev])
  }, [])

  const [globalError, setGlobalError] = useState<string | null>(null)

  const handleGenerateInsights = async () => {
    setManagerLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    setGlobalError(null)
    try {
      const result = await callAIAgent('Provide a comprehensive operational intelligence report including executive summary, key metrics, risk assessment, priority alerts, recommendations, workflow suggestions, and data quality assessment.', MANAGER_AGENT_ID)
      if (!result.success && (result.error?.includes('Network error') || result.error?.includes('Cannot connect'))) {
        setGlobalError('Cannot connect to the backend. The service may be starting up -- please wait a moment and try again.')
        addAuditLog({ user: 'Ops Admin', action: 'Generate Insights', entity: 'Manager Agent', result: 'Failed - Network' })
      } else {
        const parsed = parseManagerResponse(result)
        if (parsed) { setManagerData(parsed); addAuditLog({ user: 'Ops Admin', action: 'Generate Insights', entity: 'Manager Agent', result: 'Success' }) }
        else { setGlobalError(result.error || 'Failed to parse agent response. Please try again.') }
      }
    } catch (err) {
      setGlobalError('Unable to reach the server. Please check your connection and try again.')
      addAuditLog({ user: 'Ops Admin', action: 'Generate Insights', entity: 'Manager Agent', result: 'Failed' })
    } finally { setManagerLoading(false); setActiveAgentId(null) }
  }

  const handleChatSend = async (message: string) => {
    setChatMessages((prev) => [...prev, { role: 'user', content: message, timestamp: nowTimestamp() }])
    setChatLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      const text = result?.response?.result?.executive_summary ?? result?.response?.message ?? JSON.stringify(result?.response?.result ?? 'No response received.')
      setChatMessages((prev) => [...prev, { role: 'assistant', content: text, timestamp: nowTimestamp() }])
      addAuditLog({ user: 'Ops Admin', action: 'Chat Message', entity: message.slice(0, 50), result: 'Success' })
    } catch (err) {
      setChatMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error processing your request. Please try again.', timestamp: nowTimestamp() }])
    } finally { setChatLoading(false); setActiveAgentId(null) }
  }

  const alertCount = (() => {
    const data = sampleMode && !managerData ? SAMPLE_MANAGER_RESPONSE : managerData
    return Array.isArray(data?.priority_alerts) ? data.priority_alerts.length : 0
  })()

  const pageTitles: Record<PageKey, string> = {
    dashboard: 'InsightOps AI Command Center',
    data: 'Data Management',
    workflows: 'Workflow Automation',
    alerts: 'Alerts & Notifications',
    audit: 'Audit Logs',
    settings: 'Settings',
  }

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans">
        <div className="flex h-screen overflow-hidden">
          <SidebarNav
            currentPage={currentPage}
            onNavigate={(page) => { setCurrentPage(page); addAuditLog({ user: 'Ops Admin', action: 'Page Navigation', entity: page, result: 'Success' }) }}
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          />

          <div className="flex-1 flex flex-col overflow-hidden">
            <TopBar title={pageTitles[currentPage]} alertCount={alertCount} onBellClick={() => setCurrentPage('alerts')} />

            <div className="flex-1 overflow-y-auto">
              <div className="max-w-[1400px] mx-auto">
                <div className="flex items-center justify-end px-6 pt-4 gap-3">
                  <Label htmlFor="sampleToggle" className="text-xs text-muted-foreground">Sample Data</Label>
                  <Switch id="sampleToggle" checked={sampleMode} onCheckedChange={setSampleMode} />
                </div>

                {globalError && (
                  <div className="mx-6 mt-4 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
                    <FiAlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-red-800">Connection Error</p>
                      <p className="text-xs text-red-600 mt-0.5">{globalError}</p>
                      <p className="text-xs text-muted-foreground mt-2">Tip: Toggle "Sample Data" above to preview the app with demo data while the backend starts up.</p>
                    </div>
                    <button onClick={() => setGlobalError(null)} className="p-1 hover:bg-red-100 rounded transition-colors flex-shrink-0"><FiX className="w-4 h-4 text-red-400" /></button>
                  </div>
                )}

                {currentPage === 'dashboard' && <DashboardPage managerData={managerData} loading={managerLoading} onGenerateInsights={handleGenerateInsights} sampleMode={sampleMode} />}
                {currentPage === 'data' && <DataManagementPage onAuditLog={addAuditLog} sampleMode={sampleMode} />}
                {currentPage === 'workflows' && <WorkflowsPage managerData={managerData} onAuditLog={addAuditLog} sampleMode={sampleMode} />}
                {currentPage === 'alerts' && <AlertsPage managerData={managerData} onAuditLog={addAuditLog} sampleMode={sampleMode} />}
                {currentPage === 'audit' && <AuditLogsPage logs={auditLogs} />}
                {currentPage === 'settings' && <SettingsPage onAuditLog={addAuditLog} />}

                <div className="px-6 pb-6 pt-2">
                  <AgentStatusPanel activeAgentId={activeAgentId} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {currentPage === 'dashboard' && (
          <button onClick={() => setChatOpen(!chatOpen)} className="fixed bottom-6 right-6 w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-200 flex items-center justify-center z-40">
            {chatOpen ? <FiX className="w-5 h-5" /> : <FiMessageSquare className="w-5 h-5" />}
          </button>
        )}

        <ChatDrawer open={chatOpen} onClose={() => setChatOpen(false)} messages={chatMessages} onSend={handleChatSend} loading={chatLoading} />
      </div>
    </ErrorBoundary>
  )
}

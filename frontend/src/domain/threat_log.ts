import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'threat_log'
export const ENTITY = '威胁记录'
export const NAME = '威胁记录'
export const OPERATION_TERM = "确认威胁"
export const FIELDS = ["威胁类型", "影响范围", "严重程度", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["威胁类型", "影响范围", "严重程度"]
export const STATUS_ORDER = ["待确认", "已确认", "已上报", "已处置"]
export const ACTION_RULES: Record<string, string> = {"确认威胁": "已确认", "上报保护站": "已上报", "登记处置": "已处置"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const severity = values['严重程度']?.trim()
  if (severity && !['轻微', '中等', '严重', '极重'].includes(severity)) {
    issues.push(`严重程度「${severity}」不在标准范围（轻微/中等/严重/极重）`)
  }
  const threatType = values['威胁类型']?.trim()
  if (threatType === '入侵物种') {
    const invasiveRows = _allRows['invasive_sp'] ?? []
    if (invasiveRows.length === 0) {
      issues.push('威胁类型为入侵物种但入侵物种模块无记录')
    }
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const reported = rows.filter(r => r.status === '已上报' || r.status === '已处置').length
  const disposed = rows.filter(r => r.status === '已处置').length
  const disposeRate = total > 0 ? Math.round((disposed / total) * 100) : 0
  // 威胁类型分布
  const byType: Record<string, number> = {}
  for (const r of rows) {
    const t = String(r['威胁类型'] ?? '未知')
    byType[t] = (byType[t] || 0) + 1
  }
  // 严重程度分布
  const bySeverity: Record<string, number> = {}
  for (const r of rows) {
    const s = String(r['严重程度'] ?? '未知')
    bySeverity[s] = (bySeverity[s] || 0) + 1
  }
  return { total, reported, disposed, disposeRate, byType, bySeverity }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const threatType = String(r['威胁类型'] ?? '')
    const range = String(r['影响范围'] ?? '')
    if (!threatType) anomalies.push({ id: Number(r.id), reason: '缺少威胁类型' })
    if (!range) anomalies.push({ id: Number(r.id), reason: '缺少影响范围' })
    // 严重威胁长时间未上报
    if (r.status === '已确认' && String(r['严重程度'] ?? '') === '极重') {
      const lastRecord = String(r['最后记录'] ?? '')
      if (lastRecord) {
        const days = Math.floor((Date.now() - new Date(lastRecord).getTime()) / 86400000)
        if (days > 7) anomalies.push({ id: Number(r.id), reason: `极重威胁已确认${days}天未上报` })
      }
    }
  }
  return { anomalies, total: anomalies.length }
}

export function domainSnapshot(rows: EntryRow[]) {
  const stats = aggregations(rows)
  const anomalyCheck = detectAnomalies(rows)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
    aggregations: stats,
    anomalyCount: anomalyCheck.total,
  }
}
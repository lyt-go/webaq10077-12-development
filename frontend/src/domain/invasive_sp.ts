import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'invasive_sp'
export const ENTITY = '入侵物种'
export const NAME = '入侵物种'
export const OPERATION_TERM = "确认入侵"
export const FIELDS = ["物种名称", "入侵范围", "危害等级", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["物种名称", "入侵范围", "危害等级"]
export const STATUS_ORDER = ["待确认", "已确认", "已通知", "已防治"]
export const ACTION_RULES: Record<string, string> = {"确认入侵": "已确认", "发送通知": "已通知", "登记防治": "已防治"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const species = values['物种名称']?.trim()
  if (species) {
    const speciesRows = _allRows['plant_species'] ?? []
    if (speciesRows.some(row => String(row['物种名称'] ?? '') === species)) {
      issues.push(`物种「${species}」已在植物种类中登记为常规物种`)
    }
  }
  const level = values['危害等级']?.trim()
  if (level && !['轻度', '中度', '重度', '极重'].includes(level)) {
    issues.push(`危害等级「${level}」不在标准范围`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const notified = rows.filter(r => r.status === '已通知' || r.status === '已防治').length
  const treated = rows.filter(r => r.status === '已防治').length
  const treatRate = total > 0 ? Math.round((treated / total) * 100) : 0
  // 危害等级分布
  const byLevel: Record<string, number> = {}
  for (const r of rows) {
    const level = String(r['危害等级'] ?? '未知')
    byLevel[level] = (byLevel[level] || 0) + 1
  }
  return { total, notified, treated, treatRate, byLevel }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const species = String(r['物种名称'] ?? '')
    const range = String(r['入侵范围'] ?? '')
    if (!species) anomalies.push({ id: Number(r.id), reason: '缺少物种名称' })
    if (!range) anomalies.push({ id: Number(r.id), reason: '缺少入侵范围' })
    if (r.status === '已确认' && !r.pending) {
      // 长时间未处理已确认的入侵
      const lastRecord = String(r['最后记录'] ?? '')
      if (lastRecord) {
        const days = Math.floor((Date.now() - new Date(lastRecord).getTime()) / 86400000)
        if (days > 30) anomalies.push({ id: Number(r.id), reason: `入侵物种「${species}」已确认${days}天未处理` })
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
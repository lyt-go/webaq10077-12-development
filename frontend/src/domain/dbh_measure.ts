import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'dbh_measure'
export const ENTITY = '胸径测定'
export const NAME = '胸径测定'
export const OPERATION_TERM = "登记测定"
export const FIELDS = ["乔木编号", "胸径数值", "测定日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["乔木编号", "胸径数值", "测定日期"]
export const STATUS_ORDER = ["待测定", "已测定", "已比对", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记测定": "已测定", "比对增量": "已比对", "归档数据": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const treeId = values['乔木编号']?.trim()
  if (!treeId) return issues
  // 乔木编号是否在藤本调查中被攀附
  const lianaRows = _allRows['liana_survey'] ?? []
  if (lianaRows.some(row => String(row['攀附乔木'] ?? '') === treeId)) {
    issues.push(`乔木编号「${treeId}」在藤本调查中被攀附引用`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const compared = rows.filter(r => r.status === '已比对' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const compareRate = total > 0 ? Math.round((compared / total) * 100) : 0
  // 胸径统计
  let totalDbh = 0, maxDbh = 0, minDbh = Infinity
  for (const r of rows) {
    const dbh = parseFloat(String(r['胸径数值'] ?? '0')) || 0
    totalDbh += dbh
    if (dbh > maxDbh) maxDbh = dbh
    if (dbh < minDbh) minDbh = dbh
  }
  const avgDbh = total > 0 ? Math.round((totalDbh / total) * 10) / 10 : 0
  if (minDbh === Infinity) minDbh = 0
  return { total, compared, archived, compareRate, avgDbh, maxDbh, minDbh }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Set<string>()
  for (const r of rows) {
    const treeId = String(r['乔木编号'] ?? '')
    const dbh = parseFloat(String(r['胸径数值'] ?? '-1'))
    if (treeId && seen.has(treeId)) {
      anomalies.push({ id: Number(r.id), reason: `乔木编号「${treeId}」重复测定` })
    }
    if (treeId) seen.add(treeId)
    if (dbh < 0) anomalies.push({ id: Number(r.id), reason: `胸径数值${dbh}为负数` })
    if (dbh > 500) anomalies.push({ id: Number(r.id), reason: `胸径数值${dbh}cm过大` })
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
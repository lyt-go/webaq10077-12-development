import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'litter_layer'
export const ENTITY = '凋落物层'
export const NAME = '凋落物层'
export const OPERATION_TERM = "登记测量"
export const FIELDS = ["凋落物厚度", "分解程度", "收集日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["凋落物厚度", "分解程度", "收集日期"]
export const STATUS_ORDER = ["待测量", "已测量", "已复核", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记测量": "已测量", "复核数据": "已复核", "归档记录": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const decompose = values['分解程度']?.trim()
  if (decompose && !['未分解', '半分解', '完全分解'].includes(decompose)) {
    issues.push(`分解程度「${decompose}」不在标准范围（未分解/半分解/完全分解）`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const checked = rows.filter(r => r.status === '已复核' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const checkRate = total > 0 ? Math.round((checked / total) * 100) : 0
  // 分解程度分布
  const byDecompose: Record<string, number> = {}
  for (const r of rows) {
    const level = String(r['分解程度'] ?? '未知')
    byDecompose[level] = (byDecompose[level] || 0) + 1
  }
  // 凋落物厚度统计
  let totalThickness = 0
  for (const r of rows) {
    totalThickness += parseFloat(String(r['凋落物厚度'] ?? '0')) || 0
  }
  const avgThickness = total > 0 ? Math.round((totalThickness / total) * 10) / 10 : 0
  return { total, checked, archived, checkRate, byDecompose, avgThickness }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const thickness = parseFloat(String(r['凋落物厚度'] ?? '-1'))
    // 厚度异常
    if (thickness < 0) anomalies.push({ id: Number(r.id), reason: `凋落物厚度${thickness}为负数` })
    if (thickness > 50) anomalies.push({ id: Number(r.id), reason: `凋落物厚度${thickness}cm过大` })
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
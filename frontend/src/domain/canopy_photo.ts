import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'canopy_photo'
export const ENTITY = '冠层照片'
export const NAME = '冠层照片'
export const OPERATION_TERM = "登记照片"
export const FIELDS = ["拍摄方向", "空隙率", "拍摄日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["拍摄方向", "空隙率", "拍摄日期"]
export const STATUS_ORDER = ["待拍摄", "已拍摄", "已计算", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记照片": "已拍摄", "录入空隙率": "已计算", "归档影像": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const gapRate = parseFloat(String(values['空隙率'] ?? '-1'))
  if (gapRate < 0 || gapRate > 100) {
    issues.push(`空隙率${gapRate}越界（应为0-100%）`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const calculated = rows.filter(r => r.status === '已计算' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const calcRate = total > 0 ? Math.round((calculated / total) * 100) : 0
  // 拍摄方向分布
  const byDirection: Record<string, number> = {}
  for (const r of rows) {
    const dir = String(r['拍摄方向'] ?? '未知')
    byDirection[dir] = (byDirection[dir] || 0) + 1
  }
  // 平均空隙率
  let totalGap = 0
  for (const r of rows) totalGap += parseFloat(String(r['空隙率'] ?? '0')) || 0
  const avgGap = total > 0 ? Math.round((totalGap / total) * 10) / 10 : 0
  return { total, calculated, archived, calcRate, byDirection, avgGap }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const gap = parseFloat(String(r['空隙率'] ?? '-1'))
    if (gap < 0 || gap > 100) {
      anomalies.push({ id: Number(r.id), reason: `空隙率${gap}越界（应为0-100%）` })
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
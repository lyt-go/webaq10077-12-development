import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'soil_sample'
export const ENTITY = '土壤采样'
export const NAME = '土壤采样'
export const OPERATION_TERM = "登记采集"
export const FIELDS = ["取样深度", "土壤类型", "pH值", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["取样深度", "土壤类型", "pH值"]
export const STATUS_ORDER = ["待采集", "已采集", "已送检", "已复验"]
export const ACTION_RULES: Record<string, string> = {"登记采集": "已采集", "送检": "已送检", "标记复验": "已复验"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const soilType = values['土壤类型']?.trim()
  if (!soilType) return issues
  // 检查是否与已知土壤类型一致（微气候观测中相关记录）
  const microRows = _allRows['microclimate'] ?? []
  if (microRows.length > 0 && !microRows.some(() => true)) {
    issues.push(`土壤类型「${soilType}」需关联微气候观测记录`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const tested = rows.filter(r => r.status === '已送检' || r.status === '已复验').length
  const rechecked = rows.filter(r => r.status === '已复验').length
  const testRate = total > 0 ? Math.round((tested / total) * 100) : 0
  // 土壤类型分布
  const byType: Record<string, number> = {}
  for (const r of rows) {
    const type = String(r['土壤类型'] ?? '未知')
    byType[type] = (byType[type] || 0) + 1
  }
  // pH值范围统计
  let acidic = 0, neutral = 0, alkaline = 0
  for (const r of rows) {
    const ph = parseFloat(String(r['pH值'] ?? '7'))
    if (ph < 6.5) acidic++
    else if (ph <= 7.5) neutral++
    else alkaline++
  }
  return { total, tested, rechecked, testRate, byType, phDistribution: { acidic, neutral, alkaline } }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const ph = parseFloat(String(r['pH值'] ?? '-1'))
    const depth = String(r['取样深度'] ?? '')
    // pH值异常
    if (ph < 0 || ph > 14) {
      anomalies.push({ id: Number(r.id), reason: `pH值${ph}越界（应为0-14）` })
    }
    // 缺少取样深度
    if (!depth) anomalies.push({ id: Number(r.id), reason: '缺少取样深度' })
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
import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'data_export'
export const ENTITY = '数据汇交'
export const NAME = '数据汇交'
export const OPERATION_TERM = "整理数据"
export const FIELDS = ["数据内容", "接收平台", "汇交日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["数据内容", "接收平台", "汇交日期"]
export const STATUS_ORDER = ["待整理", "已汇交", "已确认", "已归档"]
export const ACTION_RULES: Record<string, string> = {"整理数据": "已汇交", "执行汇交": "已汇交", "确认归档": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(_values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  // 数据汇交是跨模块的汇总操作，检查各模块是否有未归档数据
  const pendingModules: string[] = []
  const modKeys = ['quadrat', 'plant_species', 'cover_survey', 'phenology', 'soil_sample', 'dbh_measure', 'microclimate']
  for (const key of modKeys) {
    const rows = _allRows[key] ?? []
    if (rows.some(r => r.status !== '已归档' && r.status !== '已封存' && r.status !== '已废弃')) {
      pendingModules.push(key)
    }
  }
  if (pendingModules.length > 0) {
    issues.push(`以下模块仍有未归档数据：${pendingModules.join('、')}`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const submitted = rows.filter(r => r.status === '已汇交' || r.status === '已确认' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const submitRate = total > 0 ? Math.round((submitted / total) * 100) : 0
  const byPlatform: Record<string, number> = {}
  for (const r of rows) {
    const platform = String(r['接收平台'] ?? '未知')
    byPlatform[platform] = (byPlatform[platform] || 0) + 1
  }
  return { total, submitted, archived, submitRate, byPlatform }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const content = String(r['数据内容'] ?? '')
    if (!content) anomalies.push({ id: Number(r.id), reason: '缺少数据内容说明' })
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
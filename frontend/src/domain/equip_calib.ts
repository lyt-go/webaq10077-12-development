import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'equip_calib'
export const ENTITY = '仪器校准'
export const NAME = '仪器校准'
export const OPERATION_TERM = "登记校准"
export const FIELDS = ["仪器名称", "校准日期", "校准结果", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["仪器名称", "校准日期", "校准结果"]
export const STATUS_ORDER = ["待校准", "已校准", "已停用", "已维修"]
export const ACTION_RULES: Record<string, string> = {"登记校准": "已校准", "暂停使用": "已停用", "送修设备": "已维修"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(_values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  // 仪器校准与各测量模块关联，停用设备会影响相关模块的数据采集
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const active = rows.filter(r => r.status === '已校准').length
  const stopped = rows.filter(r => r.status === '已停用').length
  const repaired = rows.filter(r => r.status === '已维修').length
  const activeRate = total > 0 ? Math.round((active / total) * 100) : 0
  const byEquip: Record<string, number> = {}
  for (const r of rows) {
    const name = String(r['仪器名称'] ?? '未知')
    byEquip[name] = (byEquip[name] || 0) + 1
  }
  return { total, active, stopped, repaired, activeRate, byEquip }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Map<string, string>()
  for (const r of rows) {
    const name = String(r['仪器名称'] ?? '')
    if (name && seen.has(name)) {
      anomalies.push({ id: Number(r.id), reason: `仪器「${name}」有重复校准记录` })
    }
    if (name) seen.set(name, String(r.id))
    // 停用设备未送修
    if (r.status === '已停用') {
      const result = String(r['校准结果'] ?? '')
      if (!result.includes('偏差') && !result.includes('故障')) {
        anomalies.push({ id: Number(r.id), reason: `仪器「${name}」已停用但校准结果未说明原因` })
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
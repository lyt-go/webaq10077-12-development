import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'microclimate'
export const ENTITY = '小气候观测'
export const NAME = '小气候观测'
export const OPERATION_TERM = "登记观测"
export const FIELDS = ["观测时刻", "气温", "相对湿度", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["观测时刻", "气温", "相对湿度"]
export const STATUS_ORDER = ["待记录", "已记录", "已复查", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记观测": "已记录", "标记复查": "已复查", "归档数据": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(_values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  // 小气候观测与物候记录有数据关联，可比对同时间段的温湿度
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const checked = rows.filter(r => r.status === '已复查' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const checkRate = total > 0 ? Math.round((checked / total) * 100) : 0
  // 气温统计
  let totalTemp = 0, maxTemp = -Infinity, minTemp = Infinity
  let totalHumidity = 0
  for (const r of rows) {
    const temp = parseFloat(String(r['气温'] ?? '0')) || 0
    const hum = parseFloat(String(r['相对湿度'] ?? '0')) || 0
    totalTemp += temp
    totalHumidity += hum
    if (temp > maxTemp) maxTemp = temp
    if (temp < minTemp) minTemp = temp
  }
  const avgTemp = total > 0 ? Math.round((totalTemp / total) * 10) / 10 : 0
  const avgHumidity = total > 0 ? Math.round((totalHumidity / total) * 10) / 10 : 0
  if (minTemp === Infinity) minTemp = 0
  if (maxTemp === -Infinity) maxTemp = 0
  return { total, checked, archived, checkRate, avgTemp, maxTemp, minTemp, avgHumidity }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const temp = parseFloat(String(r['气温'] ?? '0'))
    const hum = parseFloat(String(r['相对湿度'] ?? '0'))
    if (temp < -50 || temp > 60) anomalies.push({ id: Number(r.id), reason: `气温${temp}℃异常（超出-50~60范围）` })
    if (hum < 0 || hum > 100) anomalies.push({ id: Number(r.id), reason: `相对湿度${hum}%越界（应为0-100）` })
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
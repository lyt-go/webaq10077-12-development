import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'quadrat'
export const ENTITY = '固定样方'
export const NAME = '固定样方'
export const OPERATION_TERM = "设立样方"
export const FIELDS = ["样方编号", "样方尺寸", "设立日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["样方编号", "样方尺寸", "设立日期"]
export const STATUS_ORDER = ["待设立", "已设立", "已废弃", "已复测"]
export const ACTION_RULES: Record<string, string> = {"设立样方": "已设立", "标记废弃": "已废弃", "登记复测": "已复测"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const quadratId = values['样方编号']?.trim()
  if (!quadratId) return issues
  // 样方编号是否在覆盖度测量中有记录
  const coverRows = _allRows['cover_survey'] ?? []
  if (coverRows.some(row => row['样方编号'] === quadratId)) {
    issues.push(`样方编号「${quadratId}」在覆盖度测量中已有记录`)
  }
  // 样方编号是否在土壤采样中有记录
  const soilRows = _allRows['soil_sample'] ?? []
  if (soilRows.some(row => row['样方编号'] === quadratId)) {
    issues.push(`样方编号「${quadratId}」在土壤采样中已有记录`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const active = rows.filter(r => r.status === '已设立' || r.status === '已复测').length
  const abandoned = rows.filter(r => r.status === '已废弃').length
  const resurveyed = rows.filter(r => r.status === '已复测').length
  const activeRate = total > 0 ? Math.round((active / total) * 100) : 0
  const resurveyRate = total > 0 ? Math.round((resurveyed / total) * 100) : 0
  // 样方尺寸分布
  const bySize: Record<string, number> = {}
  for (const r of rows) {
    const size = String(r['样方尺寸'] ?? '未知')
    bySize[size] = (bySize[size] || 0) + 1
  }
  return { total, active, abandoned, resurveyed, activeRate, resurveyRate, bySize }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const all = _allRows ?? allRows()
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Set<string>()
  for (const r of rows) {
    const quadratId = String(r['样方编号'] ?? '')
    // 重复样方编号
    if (quadratId && seen.has(quadratId)) {
      anomalies.push({ id: Number(r.id), reason: `样方编号「${quadratId}」重复` })
    }
    if (quadratId) seen.add(quadratId)
    // 已废弃但仍有覆盖度记录
    if (r.status === '已废弃') {
      const coverRows = all['cover_survey'] ?? []
      if (coverRows.some(cr => String(cr['样方编号'] ?? '') === quadratId)) {
        anomalies.push({ id: Number(r.id), reason: `已废弃样方「${quadratId}」在覆盖度测量中仍有记录` })
      }
    }
    // 长时间未复测（超过365天未更新最后记录）
    const lastRecord = String(r['最后记录'] ?? '')
    if (r.status === '已设立' && lastRecord) {
      const days = Math.floor((Date.now() - new Date(lastRecord).getTime()) / 86400000)
      if (days > 365) {
        anomalies.push({ id: Number(r.id), reason: `样方「${quadratId}」超过365天未复测（已${days}天）` })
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
import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'volunteer_mgr'
export const ENTITY = '志愿者调度'
export const NAME = '志愿者调度'
export const OPERATION_TERM = "安排任务"
export const FIELDS = ["志愿者姓名", "参与日期", "工作内容", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["志愿者姓名", "参与日期", "工作内容"]
export const STATUS_ORDER = ["待安排", "已安排", "已完成", "已确认"]
export const ACTION_RULES: Record<string, string> = {"安排任务": "已安排", "标记完成": "已完成", "确认时长": "已确认"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(_values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  // 志愿者任务与调查模块关联，可检查已确认时长的任务数量
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const completed = rows.filter(r => r.status === '已完成' || r.status === '已确认').length
  const confirmed = rows.filter(r => r.status === '已确认').length
  const completeRate = total > 0 ? Math.round((completed / total) * 100) : 0
  // 志愿者参与统计
  const byVolunteer: Record<string, number> = {}
  for (const r of rows) {
    const name = String(r['志愿者姓名'] ?? '未知')
    byVolunteer[name] = (byVolunteer[name] || 0) + 1
  }
  return { total, completed, confirmed, completeRate, byVolunteer }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const name = String(r['志愿者姓名'] ?? '')
    const date = String(r['参与日期'] ?? '')
    if (!name) anomalies.push({ id: Number(r.id), reason: '缺少志愿者姓名' })
    if (!date) anomalies.push({ id: Number(r.id), reason: '缺少参与日期' })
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
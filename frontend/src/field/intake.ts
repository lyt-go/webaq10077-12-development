import { createEntry, moduleMeta } from '@/api/local-service'
import { listRows } from '@/data/local-store'
import type { Notebook, Survey } from './interpret'
import catalog from './catalog.json'

export type Slip = { number: string, key: string, notebook: Notebook, result: Survey }
const store = 'quadrat-surveyor:field:v1'
export function slips(): Slip[] {
  return JSON.parse(localStorage.getItem(store) || '[]')
}
export function issue(key: string, notebook: Notebook, result: Survey) {
  const batch = slips()
  const number = `${notebook.plot}-${key}-${String(batch.length+1).padStart(3,'0')}`
  localStorage.setItem(store, JSON.stringify([...batch, { number, key, notebook, result }]))
  return number
}
export function receive(number: string, target: string) {
  const slip = slips().find(item => item.number === number)
  if (!slip || catalog.find(item => item.key === slip.key)?.target !== target) throw new Error('未找到对应的外业单')
  if (listRows(target).some(row => row['登记编号'] === number)) throw new Error('已接收，请在工作台核对')
  const fields = moduleMeta(target).fields.slice(0,3)
  const values = Object.fromEntries(fields.map((name,i) => [name, slip.result.fields[i]]))
  const result = createEntry(target, { ...values, 登记编号: number, 调查员: slip.notebook.observer,
    最后记录: slip.notebook.day, 备注: `${slip.notebook.plot} · ${slip.result.finding}` })
  if (!result.ok) throw new Error(result.message)
}

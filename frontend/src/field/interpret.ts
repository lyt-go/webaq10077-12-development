import { listRows } from '@/data/local-store'

export type Notebook = {
  plot: string, area: string, observer: string, day: string,
  labels: string[], values: number[], humidity?: number[]
}
export type Survey = { finding: string, fields: [string, string, string] }

function record(finding: string, a: string, b: string | number, c: string | number): Survey {
  return { finding, fields: [a, String(b), String(c)] }
}

export function interpret(key: string, book: Notebook): Survey {
  const { labels, values, day, plot, area } = book
  if (labels.length !== values.length || !values.length || !values.every(Number.isFinite)) {
    throw new Error('请为每个测点填写有效读数')
  }
  const total = values.reduce((sum, n) => sum + n, 0)
  const high = Math.max(...values)
  const at = values.indexOf(high)
  const peak = labels[at]
  const tree = '青冈'
  switch (key) {
    case 'boundary': {
      const [east, west, south, north] = values
      if (east !== west || south !== north || Math.min(...values) <= 0) throw new Error('矩形对边不符，请重测')
      return record(`面积 ${east * south} 平方米`, plot, `${east}×${south} 米`, day)
    }
    case 'flora': {
      const latin: Record<string,string> = { 青冈: 'Quercus glauca', 白栎: 'Quercus fabri', 麻栎: 'Quercus acutissima' }
      return record(`${peak} 匹配 ${high} 项`, peak, latin[peak], '乔木')
    }
    case 'transect': {
      if (total > 1000) throw new Error('总截长大于十米，请核对样线')
      return record(`${tree} 总截长 ${total} 厘米`, tree, total / 10, day)
    }
    case 'regrowth':
      return record(`${peak} 最多，合计 ${total} 株`, tree, total, '天然更新')
    case 'acidity': {
      const acidity = Math.min(...values)
      const depth = labels[values.indexOf(acidity)]
      return record(`最低 pH ${acidity}，${depth} 厘米`, depth, '黄棕壤', acidity)
    }
    case 'litter': {
      const mean = total / values.length
      return record(`平均厚度 ${mean} 毫米`, `${mean} mm`, '半分解', day)
    }
    case 'sky':
      if (high > 10000) throw new Error('天空像素不能超过一万')
      return record(`${peak} 空隙率 ${high / 100}%`, peak, high / 100, day)
    case 'climbers':
      return record(`最大藤径 ${high} 毫米，宿主 ${peak}`, '爬山虎', peak, high)
    case 'girth': {
      const median = [...values].sort((a,b) => a-b)[Math.floor(values.length/2)]
      const diameter = (median / Math.PI).toFixed(1)
      return record(`围长中位数 ${median} 厘米，胸径 ${diameter} 厘米`, `${plot}-T1`, diameter, day)
    }
    case 'incursion': {
      const cells = labels.filter((_, i) => values[i] > 0)
      if (!cells.length) throw new Error('未发现斑块')
      return record(`${cells.join('、')} 合计 ${total} 平方米`, '豚草', `${area} ${total} 平方米`, total >= 20 ? '重度' : total >= 5 ? '中度' : '轻度')
    }
    case 'weather': {
      const humidity = book.humidity?.[at]
      if (humidity == null) throw new Error('缺同期湿度')
      return record(`最高温 ${high}℃，同期湿度 ${humidity}%`, `${day} ${peak}`, high, humidity)
    }
    case 'flower':
      return record(`${peak} 日开花 ${high} 枝`, tree, '开花期', `${day.slice(0,8)}${peak}`)
    case 'parcel':
      return record(`共 ${total} 页，${peak} 最多`, book.observer, day, `${area} 校对${peak} ${high} 页`)
    case 'gauge': {
      const error = Math.max(...values.map((x,i) => Math.abs(x - Number(labels[i]))))
      return record(`最大偏差 ${error.toFixed(2)} 厘米`, `卡尺-${plot}`, day, error > 0.05 ? '超差' : '合格')
    }
    case 'annual': {
      const count = listRows('quadrat').filter(row => row.status !== '已废弃').length
      const absent = labels.filter((_, i) => !values[i])
      const finding = `${area} 复访覆盖 ${(4 - absent.length)*25}%，${absent.length ? '缺'+absent.join('、') : '四季齐全'}`
      return record(finding, day.slice(0,4), count, finding)
    }
    case 'roster':
      if (high <= 0) throw new Error('今日无人可排班')
      return record(`${peak} 可值守 ${high} 小时`, peak, day, `${area} 值守 ${high} 小时`)
    case 'disturbance':
      return record(`${peak} 痕迹 ${high} 处`, peak, `${area} ${plot}`, high >= 8 ? '严重' : '中等')
    case 'ridge': {
      const gain = values.slice(1).reduce((n,x,i) => n + Math.max(0, x-values[i]),0)
      return record(`累计爬升 ${gain} 米，经 ${peak}`, `${area}线 ${gain} 米`, labels[0], labels[labels.length-1])
    }
    default: throw new Error('未知调查类型')
  }
}

<template>
  <section class="page">
    <div class="page-head"><h2>外业接收</h2><RouterLink to="/field">继续调查</RouterLink></div>
    <div class="filter-bar"><label class="filter-item">查找单据<input aria-label="查找单据" v-model="query" placeholder="单号、站点或调查员"/></label>
      <button class="btn" @click="load">重新读取</button>
      <button class="btn" @click="download" :disabled="!matches.length">导出交接册</button>
    </div>
    <p role="status">{{ message }}</p>
    <div v-if="!matches.length">暂无符合条件的外业单</div>
    <article v-for="item in matches" :key="item.number" class="receipt">
      <h3>{{ item.number }} · {{ item.product }}</h3>
      <p>{{ item.notebook.observer }} · {{ item.notebook.day }} · {{ item.result.finding }}</p>
      <details><summary>核对原始读数</summary><ul><li v-for="(label,i) in item.notebook.labels" :key="label">{{ label }}：{{ item.notebook.values[i] }}（{{ item.unit }}）</li></ul></details>
      <p>{{ item.result.fields.join(' / ') }}</p>
      <button v-if="!item.received" class="btn primary" @click="accept(item.number,item.target)">接收至{{ item.name }}</button>
      <span v-else>已接收 · {{ item.received }}</span>　<RouterLink :to="'/' + item.target">前往{{ item.name }}</RouterLink>
    </article>
  </section>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import catalog from '@/field/catalog.json'
import { receive, slips } from '@/field/intake'
import { moduleMeta } from '@/api/local-service'
import { listRows } from '@/data/local-store'
const message = ref(''), query = ref('')
function read() {
  return slips().reverse().map(slip => {
    const meta = catalog.find(entry => entry.key === slip.key)!
    const received = listRows(meta.target).find(row => row['登记编号'] === slip.number)?.status
    return {...slip,...meta,received,name:moduleMeta(meta.target).name}
  })
}
const items = ref(read())
const matches = computed(() => items.value.filter(item => [item.number,item.notebook.area,item.notebook.observer].some(s=>s.includes(query.value.trim()))))
function load() { items.value = read(); message.value = '' }
function accept(number: string, target: string) {
  try { receive(number,target); load(); message.value = `${number} 已接收` }
  catch(error) { message.value = String(error) }
}
function download() {
  const file = new Blob([JSON.stringify(matches.value,null,2)], {type:'application/json'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file); link.download = '交接册.json'; link.click(); URL.revokeObjectURL(link.href)
}
</script>
<style scoped>
.receipt { padding: 1rem; margin-bottom: 1rem; background: white; border-radius: 8px; border: 1px solid #dae7dc }
summary { cursor:pointer; color: #165838 }
</style>

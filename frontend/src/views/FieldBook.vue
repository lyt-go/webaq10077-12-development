<template>
  <section class="page fieldbook">
    <header class="page-head"><div><h2>外业手簿</h2><p>选取调查项目，核对原始读数后转交工作台。</p></div>
      <RouterLink to="/intake">待接收单据</RouterLink></header>
    <div class="filter-bar">
      <label class="filter-item">调查项目<select v-model="key" aria-label="调查项目"><option v-for="item in catalog" :key="item.key" :value="item.key">{{ item.title }}</option></select></label>
      <label class="filter-item">站点<select v-model="plot" aria-label="站点"><option value="N17">北坡 N17</option><option value="E08">东谷 E08</option><option value="W12">西溪 W12</option></select></label>
      <button class="btn" @click="read">读取手簿</button>
    </div>
    <p>{{ item.desc }}</p>
    <p role="status">{{ message }}</p>
    <section v-if="book" class="measurements">
      <h3>{{ book.plot }} · {{ item.title }} · {{ book.day }}</h3><p>{{ book.observer }} / {{ item.unit }}</p>
      <label v-for="(label,i) in book.labels" :key="label">{{ label }}
        <input type="number" step="any" v-model.number="book.values[i]" :aria-label="label" @input="result=null"/>
        <meter :max="Math.max(1,...book.values)" :value="book.values[i]"></meter>
      </label>
      <button class="btn" @click="calculate">生成{{ item.product }}</button>
      <div v-if="result" class="summary"><h3>{{ result.finding }}</h3><p>{{ target.name }} · {{ result.fields.join(' / ') }}</p>
        <button class="btn primary" @click="send">转交{{ target.name }}</button></div>
    </section>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import catalog from '@/field/catalog.json'
import { interpret, type Notebook, type Survey } from '@/field/interpret'
import { issue } from '@/field/intake'
import { moduleMeta } from '@/api/local-service'
const key = ref(catalog[0].key), plot = ref('N17'), message = ref('')
const item = computed(() => catalog.find(entry => entry.key === key.value)!)
const target = computed(() => moduleMeta(item.value.target))
const book = ref<Notebook|null>(null), result = ref<Survey|null>(null)
let loadId = 0
function clear() { loadId++; book.value = null; result.value = null; message.value = '' }
watch([key,plot],clear)
async function read() {
  clear()
  const id = loadId
  message.value = '正在读取…'
  try {
    const response = await fetch(`/observations/${key.value}/${plot.value}.json`)
    if (!response.ok) throw new Error(String(response.status))
    const data = await response.json()
    if (loadId === id) { book.value = data; message.value = '' }
  } catch { if (loadId === id) message.value = '读取失败，请重新读取手簿' }
}
function calculate() {
  if (!book.value) return
  message.value = ''
  try { result.value = interpret(key.value,book.value) }
  catch (error) { message.value = String(error) }
}
function send() {
  if (!book.value || !result.value) return
  const number = issue(key.value, book.value, result.value)
  clear()
  message.value = `已转交 ${number}`
}
</script>
<style scoped>
select,input { padding: .55rem; border: 1px solid #b6c8bf; border-radius: 5px; background:white; font:inherit }
.measurements label { display:grid; grid-template-columns:8rem minmax(5rem,10rem) 1fr; gap:1rem; align-items:center; margin: 12px 0 }
meter { width:100%; height: 1.5rem }
.summary { background:#edf6f1; padding:1rem; margin:1rem 0; border-radius:10px }
</style>

<template>
  <section class="page">
    <header class="page-head"><div><h2>站点对照</h2><p>按所选调查项目复核三站的手簿，勾选需转交的结果。</p></div>
      <RouterLink to="/intake">核对交接册</RouterLink></header>
    <div class="filter-bar">
      <label class="filter-item">对照项目<select v-model="key" aria-label="对照项目"><option v-for="entry in catalog" :key="entry.key" :value="entry.key">{{ entry.title }}</option></select></label>
      <button class="btn" @click="read">对照三站</button>
      <button class="btn primary" :disabled="!chosen.length" @click="submit">转交选中站点</button>
    </div>
    <p role="status">{{ status }}</p>
    <article v-for="site in sites" :key="site.code" class="station">
      <label><input v-model="chosen" type="checkbox" :value="site.code" :disabled="!site.data"/> {{ site.code }} · {{ site.name }}</label>
      <div v-if="site.data">
        <h3>{{ site.data.result.finding }}</h3>
        <p>{{ site.data.book.day }}　{{ site.data.book.observer }}　{{ item.unit }}</p>
        <div class="measure" v-for="(value,i) in site.data.book.values" :key="i">
          <span>{{ site.data.book.labels[i] }}</span><meter :max="maxValue" :value="value"></meter><b>{{ value }}</b>
        </div>
      </div>
      <p v-else>{{ site.error }}</p>
    </article>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import catalog from '@/field/catalog.json'
import { interpret, type Notebook, type Survey } from '@/field/interpret'
import { issue } from '@/field/intake'

type Site = {code:string, name:string, error:string, data?: {book:Notebook,result:Survey}}
const key = ref(catalog[0].key), sites = ref<Site[]>([]), status = ref('')
const chosen = ref<string[]>([])
const item = computed(() => catalog.find(entry => entry.key === key.value)!)
const maxValue = computed(() => Math.max(1,...sites.value.flatMap(site=>site.data?.book.values ?? [])))
let round = 0
function reset() { round++; chosen.value=[]; sites.value=[]; status.value='' }
watch(key,reset)
async function read() {
  reset()
  const current=round
  sites.value = [['N17','北坡'],['E08','东谷'],['W12','西溪']].map(([code,name]) => ({code,name,error:'等待读数'}))
  for (const site of sites.value) {
    try {
      const response=await fetch(`/observations/${key.value}/${site.code}.json`)
      if (!response.ok) throw new Error(String(response.status))
      const book: Notebook = await response.json()
      if (current !== round) return
      site.data={book,result:interpret(key.value,book)}
    } catch {
      if (current !== round) return
      site.error='未获得有效结果'
    }
  }
}
function submit() {
  const numbers:string[]=[]
  for (const site of sites.value) {
    if (site.data && chosen.value.includes(site.code)) numbers.push(issue(key.value,site.data.book,site.data.result))
  }
  status.value='已转交 '+numbers.join('、')
  chosen.value=[]
}
</script>
<style scoped>
.station { margin:1rem 0; padding:1rem; border-left:4px solid #387967; background:white }
.measure { display:grid; grid-template-columns:8rem 1fr 4rem; gap:.8rem; align-items:center }
meter { width:100%; height:1.4rem }
select { font:inherit; padding:.5rem }
</style>

<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">生态样方调查记录</h1>
      <nav class="nav-list">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
      <RouterLink class="nav-item" to="/field">外业手簿</RouterLink>
        <RouterLink class="nav-item" to="/intake">外业接收</RouterLink>
      <RouterLink class="nav-item" to="/compare">站点对照</RouterLink>
      </nav>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">记录固定样方内的植物种类、覆盖度和更新幼苗，按样方追踪群落演替变化。</span>
      </header>
      <RouterView :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
const navItems = [{ label: "运营概览", path: "/" }, { label: "固定样方", path: "/quadrat" }, { label: "植物种类", path: "/plant_species" }, { label: "覆盖度测量", path: "/cover_survey" }, { label: "更新幼苗", path: "/seedling_log" }, { label: "土壤采样", path: "/soil_sample" }, { label: "凋落物层", path: "/litter_layer" }, { label: "冠层照片", path: "/canopy_photo" }, { label: "藤本调查", path: "/liana_survey" }, { label: "胸径测定", path: "/dbh_measure" }, { label: "入侵物种", path: "/invasive_sp" }, { label: "小气候观测", path: "/microclimate" }, { label: "物候记录", path: "/phenology" }, { label: "数据汇交", path: "/data_export" }, { label: "仪器校准", path: "/equip_calib" }, { label: "年度报告", path: "/season_report" }, { label: "志愿者调度", path: "/volunteer_mgr" }, { label: "威胁记录", path: "/threat_log" }, { label: "踏查路线", path: "/trail_plan" }]
</script>

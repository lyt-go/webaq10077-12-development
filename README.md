# 生态样方调查记录

记录固定样方内的植物种类、覆盖度和更新幼苗，按样方追踪群落演替变化。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 固定样方 | `quadrat` | 固定样方 | 样方编号、样方尺寸、设立日期 |
| 植物种类 | `plant_species` | 植物种类 | 物种名称、拉丁学名、生活型 |
| 覆盖度测量 | `cover_survey` | 覆盖度测量 | 物种名称、覆盖百分比、测量日期 |
| 更新幼苗 | `seedling_log` | 更新幼苗 | 母树物种、幼苗数量、更新方式 |
| 土壤采样 | `soil_sample` | 土壤采样 | 取样深度、土壤类型、pH值 |
| 凋落物层 | `litter_layer` | 凋落物层 | 凋落物厚度、分解程度、收集日期 |
| 冠层照片 | `canopy_photo` | 冠层照片 | 拍摄方向、空隙率、拍摄日期 |
| 藤本调查 | `liana_survey` | 藤本调查 | 藤本物种、攀附乔木、基部直径 |
| 胸径测定 | `dbh_measure` | 胸径测定 | 乔木编号、胸径数值、测定日期 |
| 入侵物种 | `invasive_sp` | 入侵物种 | 物种名称、入侵范围、危害等级 |
| 小气候观测 | `microclimate` | 小气候观测 | 观测时刻、气温、相对湿度 |
| 物候记录 | `phenology` | 物候记录 | 物种名称、物候期、记录日期 |
| 数据汇交 | `data_export` | 数据汇交 | 数据内容、接收平台、汇交日期 |
| 仪器校准 | `equip_calib` | 仪器校准 | 仪器名称、校准日期、校准结果 |
| 年度报告 | `season_report` | 年度报告 | 报告年度、样方数量、主要发现 |
| 志愿者调度 | `volunteer_mgr` | 志愿者调度 | 志愿者姓名、参与日期、工作内容 |
| 威胁记录 | `threat_log` | 威胁记录 | 威胁类型、影响范围、严重程度 |
| 踏查路线 | `trail_plan` | 踏查路线 | 路线名称、起点、终点 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `quadrat-surveyor-webaq10077:entries` 这一项，或调用 `resetModule(模块)`。

## 外业调查

外业手簿提供北坡 N17、东谷 E08、西溪 W12 三站的示例读数。选择项目和站点后读取手簿，可更正读数并生成调查结果。站点对照可在相同量程下核对同项目的三份手簿并转交选中的站点。示例读数仅用于演示。

外业接收按单号、站点名、调查员查找记录，展开可核对读数。接收后到对应工作台办理登记后的动作。导出交接册会下载当前匹配的记录及办理状态。调查单和工作台数据均保存在当前浏览器中。现场路线图册在 /desk.html，可查看北岭步道剖面。

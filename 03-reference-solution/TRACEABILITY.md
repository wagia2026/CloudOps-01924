# 需求实现对照

路径相对 03-reference-solution。

| 需求 | 实现位置 | 核查方式 |
|---|---|---|
| R01、R02 / D01–D09、D11 | scripts/validate-data.ts、stage-assets.ts、src/infrastructure/load.ts。虚构设备、监控、配置、操作、场景及回放快照 | validate:data、构建、损坏响应测试 |
| R03 / B01、B02、B05 | src/domain/select.ts 与 features/pages.tsx。总览指标、两类分布、双线趋势、设备和最近告警 | rules.test.ts、dashboard.spec.ts |
| R04 / B01、B02 | series、Performance、shared/Chart.tsx。五项指标、三个窗口、组合筛选、等时均值、覆盖率和空值断线 | 单元样例、浏览器窗口与筛选 |
| R05 / B05 | features/tables.tsx、Detail。设备清单、排序、质量、配置、历史及关联事件 | 搜索、排序、详情和键盘操作 |
| R06 / B03–B04 | domain/model.ts、Alerts。阈值迟滞、生命周期、确认、事件历史和跳转 | 独立样例、回放和跨页测试 |
| R07 / B06–B07、B09、D10 | application/commands.ts、store.ts。S01–S11、命令去重、原子更新、持久化与重置 | store.test.ts 和浏览器场景 |
| R08 / B08 | normalize、ingest、load、错误边界和 Chart。隔离、空结果、过期、加载失败和重试 | 注入损坏数据、失效请求、图表故障 |
| R09 | app/theme.css、main.tsx、原生 dialog 与表格。左侧导航和顶部操作区 | 三种视口、Esc、焦点恢复，详见复核表 |
| R10、R11 | package-lock.json、README、测试与本地服务。无真实云端接入 | 干净目录安装、开发启动与生产预览。外部授权、发布和正式验收另行处理 |

B10 与 D11 的独立正式答案按本次范围留给人工验收。

## V2.1 增量追踪

| 需求 | 路径 | 核查 |
|---|---|---|
| S-R01、S-B05 | src/app/main.tsx、application/service/store.ts、infrastructure/service/load.ts | 默认页、设备异常隔离、服务加载错误重试、旧请求 |
| S-R02、S-B01–04 | domain/service/history.ts、features/service/Page.tsx、Trends.tsx | history 单元与集成、service.spec.ts 两种屏宽切换、焦点、零请求及非法输入 |
| S-R03、S-B06 | scripts/validate-service-data.ts、RECONCILIATION.md | 服务公开约束、双基线 SHA-256 |
| S-R04 | app/service.css、shared/plot.ts、screenshots | 375、1280，五页检查 |
| S-R05 | README、FINAL_TASK、SOURCES、AUTHORIZATION_DRAFT、TEST_REPORT | 本地交付，授权和独立验收待确认 |
| S-R06 | 独立目录、独立 store、服务事件只读 | 未引入设备关联、服务确认或后端 |

原 R09 曾与 V2.0 顶部导航实现不一致。此次保留原始委托与 SVG 草图，修正实际页面为左侧导航。

## 最终复核证据索引 · #10935 / #01924

以下图片名均在 screenshots 下，以 375- 或 1280- 为前缀，扩展名为 .png。命令结果见 verification/reviewC.log，开发环境操作见 reviewB-browser.log。具体用例位于 03-reference-solution/tests。覆盖指列出的核查路径，不表示穷尽所有输入组合。

| 需求 | 实际功能及证据 | 结论 |
|---|---|---|
| R01、R02 | 虚构三域设备清单、原始窗口与操作历史，validate:data、INPUTS.sha256、servers；浏览器清点 24 行 | 已复验 |
| R03 | overview、server-detail；rules.test.ts 的时效、健康、均值，dashboard.spec.ts 离线过期及详情 | 已复验 |
| R04 | performance；选择 1 小时单设备查看数据表，24 小时无匹配后清除，单元测试等时权重和缺口 | 已复验 |
| R05 | servers、server-detail；搜索、健康和类型组合、排序、键盘关闭与焦点，dashboard.spec.ts | 已复验 |
| R06 | alerts、ack、paused、recovered；设备过滤、确认更新、升级和复发；rules.test.ts 降级与迟滞 | 已复验 |
| R07 | persist、load-failure；dashboard.spec.ts 的刷新、重置、确认持久化及 S01–S11 相关路径，store.test.ts 重放和拒绝 | 已复验 |
| R08 | invalid、idle、empty、service-error、load-failure；损坏响应、错误隔离和图表降级测试 | 已复验 |
| R09 | app/main.tsx、app/service.css；review.spec.ts 键盘切换五页，测量导航右缘不超出主体左缘及页面宽度；两种屏宽十张页面图 | 已修正并复验 |
| R10、R11 | README、锁文件、安装和构建日志、SOURCES、LICENSE；无真实接入，禁止的公开发布和独立评审材料不在本次执行范围 | 工程部分完成，权利及外部交付未确认 |
| S-R01、S-B05 | history、service-error；service.spec.ts 双向加载隔离，设备采样后服务窗口保持 | 已复验 |
| S-R02、S-B01–04 | ledger24、gateway6、queue1、detail、invalid、empty、idle；review.spec.ts 三服务 × 三预设 × 两宽度，核对每桶合计、比例和匹配告警 ID、顺序、标题；history.test.ts 自定义边界与并发 | 已复验 |
| S-R03、S-B06 | history、ledger24；公开约束与 RECONCILIATION.md 对照，运行时读取页面数值，原始四文件摘要核验 | 已复验 |
| S-R04 | 375、1280 键盘和浏览器布局检查，趋势悬浮、详情、数据表；桌面 Chromium 模拟视口 | 已复验，未测真机 |
| S-R05、S-R06 | 需求、源码、说明、授权草案、第三方声明。服务事件只读、独立数据目录及存储。未接入云端 | 独立验收及授权待确认 |

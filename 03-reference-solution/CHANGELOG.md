# 2.1.0 · 订单 #10935 / 题号 #01924

- 原输入和原六文档保留。新增服务输入、独立清单、说明、公开对账、原创布局草图及数据脚本。未改动冻结服务输入。
- src/domain/service/history.ts 实现整数合计、精确比例、五分钟桶及事件过滤。src/application/service/store.ts 一次发布筛选结果并拒绝过期响应。src/infrastructure/service/load.ts 校验被构建摘要绑定的文件。设备与服务分别加载，错误局部重试。
- src/features/service 新增服务页及联动趋势。src/app/main.tsx 组合独立入口，service.css 复用主题。shared/plot.ts 提取 ECharts 注册配置，设备 Chart.tsx 导入同一实例。设备领域、状态、数据加载代码不变。
- package.json、锁文件版本更新，未新增三方依赖。Vite 及 staging 独立处理两套清单。原设备端到端测试仅在初始导航后显式进入运维总览，原断言保持。新增 history 单元、集成和 service 端到端测试。
- 新增整合题面、来源说明、未签署授权草案、更新的运行与测试资料。阶段一报告、原视觉报告为历史材料。无 Git 仓库，以 SHA256SUMS.txt 固定本次文件内容，清单本身不自签。

## Reviewed · 最终交付复核

按 R09 将顶部导航改回左侧，窄屏压缩为竖排图文按钮，选中条置于文字外缘。改动仅涉及 app/main.tsx 的导航标识及 app/service.css 的布局适配。新增 tests/e2e/review.spec.ts，未改原测试、状态机、公式、设备及服务基线。公开标书值仅用于测试核验。补齐 LICENSE 草案、decimal.js 许可、追踪表和复验资料。本轮记录以 TEST_REPORT.md 为准，原始需求与早期说明保留历史语境。

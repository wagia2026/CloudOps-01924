# V2.1 架构增量说明
已核对冻结包实际结构：src/domain/model.ts、select.ts；application/store.ts、commands.ts；infrastructure/load.ts；features/pages.tsx、tables.tsx；app/main.tsx、theme.css；shared/Chart.tsx。以下是扩展建议，不宣称现有代码已满足隔离。

新增 domain/service/（类型、纯聚合与过滤）、application/service/（独立服务快照及筛选）、infrastructure/service/（加载、校验）、features/service/（页面及详情）。复用 shared 图表和设计令牌；app 组合导航，默认服务回溯入口。不得让服务领域导入设备领域状态或 UI。共享纯时间工具可抽取，需回归测试。

服务数据采用独立 manifest 与加载状态；校验后原子发布，筛选一次提交，卡片、趋势、告警共享同一派生视图。异步请求使用代号防止旧响应覆盖。服务历史时钟固定，设备模拟不推进服务历史。服务加载失败局部隔离；设备失败不应阻断已有效服务页。保留原设备持久化和场景逻辑。新增构建 staging 路径，兼容 Vite base；禁止手改生成副本。

保留现有依赖与锁定环境，新增依赖须说明理由和许可。新增服务生成/校验 npm scripts，原命令继续有效。单元测试覆盖边界、加权错误率、零分母、告警过滤；集成测试覆盖快照一致性及隔离；E2E覆盖服务/时间组合、空窗、详情、清除、375/1280及旧四页回归。使用独立小型手算夹具，不读取私有验收答案。实际运行并保存日志。

最终合并题面、数据说明、原创草图、参考成品、正式 Rubric、来源授权及复验记录。开发期间不得访问私有答案；最终交付由项目方合并。原文件若需修订须记录差异，不得静默改变原业务规则。

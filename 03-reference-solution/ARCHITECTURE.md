# CloudOps V2.0 技术架构规范
状态：参考实现开发基线，尚未编码验证。
上游：../01-requirements/REQUIREMENTS.md（R01–R11）、BUSINESS_RULES.md（B01–B10）、../02-input-assets/DATA_SCHEMA.md（D01–D11）。本文件不改变上游业务口径，也不限制被评测模型的技术选型。

## A01 技术与运行边界
React + TypeScript strict + Vite + Zustand + Zod + ECharts + Tailwind CSS；Vitest、Playwright、ESLint。选定兼容的 Node LTS 与 npm 版本后写入 engines、.nvmrc 和 README，提交 package-lock.json；不得使用浮动 CDN、付费 API、真实凭证或后端。单浏览器标签页、静态数据、手动模拟时钟，不引入微服务、事件总线或定时随机采集。

## A02 模块及依赖
```
03-reference-solution/
  src/app/                 # 组合根、路由、注入适配器
  src/domain/              # types, thresholds, health, aggregation, alert-machine, replay
  src/application/         # ports, store, commands, selectors, clock, scenarios
  src/infrastructure/      # data-provider, validation, persistence, logging
  src/features/            # overview, performance, servers, alerts
  src/shared/              # UI组件、charts、error-boundary、styles
  scripts/                 # generate-data.ts, validate-data.ts, stage-assets.ts
  tests/{fixtures,unit,integration,e2e}/
```
依赖方向：domain 只依赖自身及标准语言能力；application 依赖 domain 与自身 ports；infrastructure 实现 ports，可依赖 domain 类型；features 依赖 application 公共读写接口及 shared；app 负责组合。shared 不依赖 features；feature 间禁止直接导入内部实现，跨页跳转通过 app 路由/公开导航接口。禁止循环依赖；使用 ESLint 边界规则及依赖图检查。领域层不得导入 React、Zustand、ECharts、浏览器存储或 fetch。

## A03 数据入口与构建
唯一正式数据位于 ../02-input-assets/data/，按 D01–D11 验证。构建/开发启动前用 stage-assets 脚本复制原始字节到生成的静态资源目录（gitignore）；禁止手改副本。Vite base 路径兼容静态部署，fetch 使用 base URL；加载全部文件并验证 manifest 哈希、结构、引用、时间网格、数量、回放一致性，失败不得发布部分基线。浏览器哈希使用 Web Crypto（localhost/HTTPS）；CLI 使用 Node crypto。原始字节校验在 JSON 解析前完成。生成器输出与验证器分离，独立验算不调用被测函数。alerts.json 仅作回放校验，不是运行时第二权威。

## A04 领域状态与契约
业务快照包含版本、模拟时间、设备清单、采样记录、活动及历史事件、配置、已接受命令ID、操作日志。按设备及时间建立索引，派生索引不持久化。连接、健康、质量、告警等级及处理状态独立。连接未知/过期不计在线；当前指标取最新合法记录，不回填旧值；恰好10分钟有效。历史按自身时刻状态计算。领域纯函数输入明确的时间和配置，不读系统时间、不修改输入。健康及告警共享 B03 迟滞函数；健康仅使用有效当前证据，暂停事件不当作有效证据。告警 ID 按 D06 每键序号生成，回放先采样后确认。保留事件转换及确认记录。

## A05 命令与原子更新
公开命令 LOAD_SNAPSHOT、INGEST_METRICS（内部）、ACK_ALERT、APPLY_SCENARIO、REFRESH_DATA、RESET_DEMO。每个命令有唯一ID，返回 accepted/noop/rejected 与错误码；重复已接受ID无副作用。单标签页同步提交：读取最新快照→校验→构造候选状态→领域计算→一次 store.setState 发布业务快照及版本。异常不发布候选；诊断/UI加载状态可独立更新。禁止在组件中直接 setState 修改业务字段。异步加载捕获业务版本和请求代号，返回时二者均匹配才可提交；重置使旧请求失效。刷新校验基线并重放当前日志，不推进时间；S09 注入一次失败，保留快照，不增加业务版本。重复相同记录忽略，冲突记录隔离，迟到/未来记录不得改变当前状态；不实现历史回填。场景推进与批次采样作为同一事务，按 B07/D08 处理。

## A06 读取与联动
Selectors 是唯一视图计算入口：overview 全局KPI、分布、最近五条告警；performance 按筛选和窗口计算趋势、覆盖率、时段平均；servers 搜索/组合筛选/排序及详情；alerts 按等级/类型/设备/处理状态筛选。当前KPI不受筛选及历史窗口影响。使用细粒度订阅和稳定引用，必要时缓存；不要求无关组件绝对零渲染，但无关业务结果不得变化。图表只消费视图模型，null 断线，禁止补零。确认不改变资源或健康；离线不改历史；资源缺失不恢复告警。导航与筛选属于 UI 状态，详情关闭保留列表条件并恢复焦点。

## A07 异常边界
字段非法归一化为 null+invalid；缺失为 missing；离线为 offline。记录级隔离未知设备、非法时间、连接及冲突键；正式基线结构/引用/哈希/回放错误整体拒绝。共享加载失败保留最近有效快照并显示加载过期提示及最后成功加载时间；无快照显示重试页。采样过期与加载过期分开。局部图表使用 React error boundary，并捕获异步初始化/更新错误，提供重试或数据表；卸载时 dispose 图表及监听器。核心计算失败回滚候选；日志包含错误码、对象ID、模拟时间、处理结果，不含隐私。空集合和零分母返回 null，UI 显示暂无数据。

## A08 持久化
按 D10 保存版本化操作日志，不保存派生指标或复制正式数据。初始化先校验基线，再验证并顺序重放日志；不兼容、损坏或重放失败整体丢弃本项目日志并提示。存储写失败不回滚已提交内存状态，但提示不能跨刷新保存。reset 清理本项目键，不清除其他应用数据。只保证单标签页一致性。系统时钟仅用于加载诊断，不用于业务采样和告警。

## A09 验证及构建门槛
package scripts 至少提供 dev、build、preview、typecheck、lint、generate:data、validate:data、test、test:e2e、check:deps。单元测试覆盖 B03 边界、B04 生命周期、B02 分母/舍入、B05 优先级；集成测试覆盖原子提交、版本竞争、重放、失败快照、幂等；E2E 覆盖四页导航、筛选、详情、S02–S10、刷新与重置、1280/768布局。S11 仅测试入口。独立 golden 夹具及预期由评测目录提供；不得调用生产函数生成预期。测试命令须真实运行，失败不得宣称通过。正式 Rubric 另行定稿。

## A10 变更控制
上游冲突先记录并暂停受影响实现；不得私自调整业务规则。架构新增依赖须说明必要性、许可及替代方案。技术选型为参考实现决策，实际版本与运行验证待工程初始化。客户合规确认未完成，不得公开发布或提交订单。

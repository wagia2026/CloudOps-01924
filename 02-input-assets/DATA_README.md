# CloudOps V2.0 输入数据

这是数据阶段增量包，按原目录合并。字段详表见原包 02-input-assets/DATA_SCHEMA.md，规则见 01-requirements/BUSINESS_RULES.md。唯一正式输入为本目录下 data/。所有名称、设备规格、操作与负载均为 AI 辅助编写的本地合成数据，无外部数据、身份、凭证或网络采集。项目授权仍由项目方确认。

## 复现

锁定 Node 24.15.0 和 npm 11.12.1。从包根执行以下命令。Windows PowerShell 若限制 npm.ps1，使用 npm.cmd。

```sh
cd 03-reference-solution
npm ci
npm run typecheck
npm run validate:data
npm run generate:data
npm run validate:data
```

首次校验检查交付原件。重生成会覆盖七个同名文件，建议在独立副本操作。若仅复制脚本工程，从空数据目录开始可省略首次校验。生成与校验只需 Node 内置模块，可直接运行 node scripts/generate-data.ts 和 node scripts/validate-data.ts。开发依赖仅用于严格类型检查，TypeScript 为 Apache-2.0，@types/node 和间接依赖 undici-types 为 MIT，版本见锁文件。

## 数据与回放

- servers.json 以 id 唯一标识设备，name 为显示名，type、zone 为类型和虚拟区域，vcpu、memoryGiB、diskGiB、os 为配置。连接和健康不在清单存储。
- metrics.json 按 timestamp、serverId 排序。UTC 2026-12-27 10:05 至 2026-12-28 10:00，含两端，每五分钟每设备一条。connection 为 online/offline。cpuUsage、memoryUsage、diskUsage 用百分比，networkIn、networkOut 用 Mbps。quality 同名标记 valid、missing 或 offline。空值不补零，不回填。
- config.json 固定规则版本、初始时钟、采样与窗口、过期时间、显示精度和三组阈值。阈值分别控制预警、严重、降级和恢复。网络不触发告警。
- actions.json 为按 timestamp、id 排序的 ack 历史，alertId 指向当时待确认事件。模拟值班策略在进入待确认五分钟后确认，Web CPU 留待人工处理。相同时刻采样优先。
- alerts.json 为按 id 排序的派生快照。serverId 与 kind 组成活动键，序号从 1 开始。severity、status 记录等级和状态，startedAt、updatedAt、lastObservedAt、recoveredAt 区分开始、业务变更、末次有效观察及恢复。triggerValue、lastValue 为触发及末次值，acknowledgments 和 transitions 保留历史。独立校验器按键回放并逐字段比较，失败时按报错定位，禁止手改快照。
- scenarios.json 只存 S01–S11 输入。id、label 标识场景，operation、advanceMinutes、targetServerId、patch、requiresOnline 描述操作、推进分钟、目标、原始覆盖值及在线前提。S06 空值为缺失，S08 的 150 仅供运行时隔离为 invalid，S11 无设备目标，仅推进时钟。操作日志不写入基线。
- manifest.json 记录 schemaVersion、datasetVersion、rulesVersion、seed、initialTime、generatorVersion、runtimeVersion 和 files。先核对其余六文件原始字节 SHA-256，再解析。清单自身不自签，需从可信来源取得。比较两次生成时连同清单逐文件比较哈希。

## 合成方法

固定种子 20261228，32 位线性同余递推 (1664525 × state + 1013904223) mod 2^32。按时间、设备 ID 顺序取样，UTC 日内负载同时驱动 CPU、内存和流量，磁盘缓慢增长。Web 偏出站，缓存偏内存，数据库配置较高，备份在 UTC 凌晨集中运行。基线叠加可重复的过载、磁盘占用、采集缺失和断连片段，独立于场景输入。缺失、离线暂停资源判断，升级重置确认，降级保留确认。输出按脚本字段顺序紧凑 JSON，UTF-8 无 BOM，末尾单个 LF。不要经编辑器或 Git 自动转换换行。

本阶段只验证输入及历史回放，未执行应用交互、独立 KPI 验算或正式验收。

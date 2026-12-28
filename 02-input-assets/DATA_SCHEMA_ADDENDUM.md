# V2.1 服务数据契约
正式新增输入位于 02-input-assets/service-data/，与原 data/ 隔离，原七文件字节及 manifest 不变。

- services.json：数组，id 唯一，固定 gateway/ledger/queue；name 分别网关/账本/队列，description 非空虚构说明。
- service-metrics.json：数组，serviceId 外键，timestamp UTC ISO 8601 Z（统一毫秒格式），requestCount、failureCount 非负安全整数，failureCount≤requestCount。每服务288桶，共864条；时间从2026-12-27T10:05:00.000Z至2026-12-28T10:00:00.000Z。唯一键(serviceId,timestamp)，按时间再ID排序。允许真实零请求桶，至少一个非空故障峰值；不允许缺失基线桶。
- service-alerts.json：数组，id 唯一，serviceId 外键，occurredAt 同桶结束时间，severity=warning|critical，title、description 非空；引用桶须存在且 failureCount>0。每服务至少一个事件；至少两个不同时间窗有不同匹配结果。按时间再ID排序。历史事件不参与设备告警机。
- service-manifest.json：schemaVersion、datasetVersion、seed、generatorVersion、initialTime、files（文件名映射 SHA-256 十六进制及字节数）；覆盖其余三个 JSON 原始字节，清单不自签。UTF-8、LF、固定序列化顺序。

生成器固定种子，合理昼夜负载、局部错误峰值、非负整数分配，满足公开总量约束；不得修改旧数据。至少包含一个零请求桶、不同服务的非同步峰值、1h与6h可区分结果。生成两次哈希一致。独立校验器检查结构、外键、唯一键、完整时间网格、公开总量、告警引用及哈希；禁止调用生成器内部函数作为唯一校验。

附 SERVICE_DATA_README.md、RECONCILIATION.md（公开总量对账与方法）、原创布局草图 SVG/PNG；草图为服务页输入而非最终成品截图。新增 scripts/generate-service-data.ts、validate-service-data.ts，提供 npm 命令。冻结后将数据、脚本、校验报告单独打包供独立验算，不含私有答案。

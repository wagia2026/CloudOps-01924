# CloudOps V2.1 服务输入 · #10935 / #01924

第一阶段数据增量包。正式目录 02-input-assets/service-data/，与设备 data/ 平级。三项服务均为虚构业务，不映射设备，不读取设备时钟、操作日志或数据。不含网页、历史设备基线或私有验收文件。补充文档按原文保留，根目录 ADDENDUM_README.md 是收到的补充包说明，实施状态见 SERVICE_VALIDATION.md。

## 复现

Node 24.15.0 和 npm 11.12.1。进入解压后的 CloudOps，执行以下命令。Windows 可用 npm.cmd。两份脚本仅依赖 Node 内置模块，无需安装应用依赖或联网。建议在副本重生成，会覆盖四份服务 JSON。

~~~sh
cd 03-reference-solution
npm run validate:service-data
npm run generate:service-data
npm run validate:service-data
~~~

也可直接用 node scripts/generate-service-data.ts 和 node scripts/validate-service-data.ts。SERVICE_SHA256.txt 保存本次冻结的四文件摘要，文件名相对 service-data。清单不自签，第三方应保留外部可信副本核对。随附 package.json、package-lock.json、.nvmrc 来自原工程，仅新增两项服务命令。其他应用及设备命令依赖完整工程，勿在增量包运行。合并时保留原项目与锁文件，在 scripts 中合入上述两个 npm 命令即可。应用版本仍为 2.0.0，数据集独立为 2.1.0。

## 字段和时钟

- services.json 的 id 为 gateway、ledger、queue，name 为网关、账本、队列，description 为虚构职责。
- service-metrics.json 以 serviceId 和 timestamp 为联合主键，服务 ID 引用清单。timestamp 为 UTC 毫秒 ISO 桶结束，requestCount 和 failureCount 为请求、失败次数，非负安全整数且失败不超过请求。每服务 288 桶，窗口 (2026-12-27T10:00:00.000Z, 2026-12-28T10:00:00.000Z]，每五分钟一桶。按时间、服务 ID 升序。零请求有采样且比例未定义，缺桶不补零。
- service-alerts.json 的 id 唯一，serviceId、occurredAt 引用同一服务的桶结束，severity 为 warning 或 critical，title、description 说明事件。文件按时间、ID 升序，后续展示按时间倒序、同时间 ID 升序。事件无确认状态。
- service-manifest.json 的 schemaVersion、datasetVersion、seed、generatorVersion、initialTime 分别标识契约、数据、种子、算法版本和固定截止时间。files 中 sha256 为原始字节摘要，bytes 为长度。文件紧凑 UTF-8 无 BOM，单 LF 结尾，键顺序固定。

## 生成方法与边界

固定种子 192410935。按时间再服务顺序使用 32 位线性同余序列，递推乘数 1664525、增量 1013904223。日间主峰叠加晚间次峰，网关流量较大，账本低流量，队列周期批处理并含空闲桶。账本独立分配公开预算，其余服务共享剩余预算。先按负载分请求，再按请求数乘局部故障强度分配失败，以整数最大余数法处理尾差，同余数按原始顺序，越界立即终止。各服务故障峰错开。

补充契约未规定告警数值门槛。本版仅为生成历史点事件，选取失败至少 2 次且桶错误率至少 5% 的桶，达到 10% 标为 critical，其余标 warning。该取样选择不构成生产检测规则，不替代原设备告警机制，也不承诺检测全部异常。

数据及 SVG 为本地 AI 辅助原创合成，未接触真实服务、账户、凭证或外部素材。SVG 为 1280 与 375 宽度的布局草图，仅使用系统字体引用，无嵌入字体。标书依据为用户提供的摘要。授权、选题不重复与平台确认尚待项目方核实。

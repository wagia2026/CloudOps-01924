# CloudOps — 数据契约
版本：2.0 | UTF-8 JSON | 业务规则见 ../01-requirements/BUSINESS_RULES.md

## D01 文件与权威关系
所有文件放在 data/。除manifest、config外均为JSON数组。servers.json为设备身份权威；metrics.json为连接和采样权威；actions.json为历史确认权威；alerts.json是依据规则回放生成的初始事件校验快照，不是第二个可独立修改的状态源。scenarios.json定义场景输入；manifest.json定义版本及校验值。初始化回放metrics和actions并与alerts语义比较，不一致则拒绝基线。所有文件禁止真实身份、IP、凭证或生产数据。

## D02 通用约束
ID为非空ASCII字符串，匹配 ^[a-zA-Z0-9_-]+$；时间为UTC ISO 8601秒精度 YYYY-MM-DDTHH:mm:ssZ，必须是真实日期。数值为有限JSON number，禁止字符串数字、NaN、Infinity。除明确nullable字段外不得null；必填字段不得省略。未知字段在正式基线校验中拒绝。数组按规定排序；引用必须存在。百分比0–100，网络Mbps≥0；无效运行时输入按B08归一化。正式数据不得包含非法数值，非法场景原始输入除外。

## D03 servers.json
| 字段 | 类型 | 约束 |
|---|---|---|
| id | string | 唯一；如 db-node-01 |
| name | string | 非空，显示名称唯一 |
| type | enum | web/app/db/cache/backup |
| zone | enum | zone-a/zone-b/zone-c |
| vcpu | integer | >0 |
| memoryGiB | number | >0 |
| diskGiB | number | >0 |
| os | string | 非空虚构配置标签 |
基线24条，类型数量8/6/4/4/2，每区域至少一台，按id升序。不保存当前连接、健康或指标副本。

## D04 metrics.json
| 字段 | 类型 | 约束 |
|---|---|---|
| serverId | string | 引用设备 |
| timestamp | string | UTC五分钟网格 |
| connection | enum | online/offline |
| cpuUsage | number/null | % |
| memoryUsage | number/null | % |
| diskUsage | number/null | % |
| networkIn | number/null | Mbps |
| networkOut | number/null | Mbps |
| quality | object | 五个指标同名键，值valid/missing/invalid/offline |
唯一键(serverId,timestamp)。valid对应合法非null数值；其他质量对应null；offline连接时五项均null且quality均offline；online不得使用offline质量。正式基线允许missing，不含invalid（运行时归一化后可有）。过期为按时钟派生的状态，不写入采样质量。初始窗口(T0−24h,T0]每设备每时刻一条，共6912条，按timestamp、serverId升序。

示例：
```json
{"serverId":"db-node-01","timestamp":"2026-12-28T10:00:00Z","connection":"online","cpuUsage":45,"memoryUsage":55,"diskUsage":50,"networkIn":20,"networkOut":10,"quality":{"cpuUsage":"valid","memoryUsage":"valid","diskUsage":"valid","networkIn":"valid","networkOut":"valid"}}
```

## D05 actions.json
历史确认操作数组，每项：id:string唯一，type固定ack，alertId:string引用回放时已存在的活动事件，timestamp:UTC时间且不晚于T0。按timestamp、id升序。历史确认须在首次采样之后，同一时刻采样先于确认。禁止生成无效或重复确认作为正式历史。运行时操作日志另含场景命令，不写回此文件。

## D06 alerts.json
| 字段 | 类型 | 约束 |
|---|---|---|
| id | string | serverId_kind_序号，序号从1开始 |
| serverId | string | 引用设备 |
| kind | enum | cpu/memory/disk/connection |
| severity | enum | warning/critical，恢复后保留最后等级 |
| status | enum | pending/acknowledged/recovered |
| startedAt | timestamp | 首次触发 |
| updatedAt | timestamp | 最后业务转换 |
| lastObservedAt | timestamp | 最后有效异常或恢复观察 |
| triggerValue | number/string | 资源百分比或offline |
| lastValue | number/string | 资源百分比或online/offline |
| recoveredAt | timestamp/null | 仅recovered非空 |
| acknowledgments | array | 每项timestamp、severity |
| transitions | array | 每项timestamp、type、severity、status |
transitions.type取created/upgraded/downgraded/acknowledged/recovered；首项created，最后项与当前severity/status一致；时间非递减，同时间按回放顺序。startedAt≤updatedAt≤T0，startedAt≤lastObservedAt≤T0；recoveredAt非空时等于最后恢复转换时间。活动键(serverId,kind)唯一。序号按每键创建顺序递增。按id升序输出。初始窗口之前不假设存在事件；首个采样即异常则在首个时刻创建。

## D07 config.json
```json
{"rulesVersion":"2.0","initialTime":"2026-12-28T10:00:00Z","samplingMinutes":5,"historyHours":24,"windowsHours":[1,6,24],"staleAfterMinutes":10,"displayPrecision":1,"thresholds":{"cpu":{"warning":75,"critical":90,"downgradeBelow":85,"recoverBelow":70},"memory":{"warning":80,"critical":95,"downgradeBelow":90,"recoverBelow":75},"disk":{"warning":80,"critical":95,"downgradeBelow":90,"recoverBelow":75}}}
```
所有字段必填；阈值满足B03顺序。V2.0固定采样间隔、窗口和显示精度；修改阈值须重新生成并校验基线告警、更新规则版本及验收答案。

## D08 scenarios.json
每项必填id、label、operation、advanceMinutes、targetServerId、patch、requiresOnline。operation枚举reset/sample/failLoad/advanceClock；targetServerId为设备ID或null；patch为对象，仅允许connection及五项指标键，值为合法类型或专门测试的非法值；requiresOnline为boolean。sample推进5分钟，其他设备按B07生成；reset/failLoad推进0，target=null、patch={}；advanceClock推进15且不生成采样。场景S01–S10及测试场景S11如下：
| ID | operation | patch | requiresOnline |
|---|---|---|---|
| S01 | reset | {} | false |
| S02 | sample | cpuUsage:80 | true |
| S03 | sample | cpuUsage:95 | true |
| S04 | sample | memoryUsage:97 | true |
| S05 | sample | connection:offline | false |
| S06 | sample | cpuUsage:null | true |
| S07 | sample | connection:online,cpuUsage:45,memoryUsage:55,diskUsage:50,networkIn:20,networkOut:10 | false |
| S08 | sample | cpuUsage:150 | true |
| S09 | failLoad | {} | false |
| S10 | reset | {} | false |
| S11 | advanceClock | {} | false |
所有sample目标db-node-01；S11仅测试入口。patch是原始输入，质量由适配器产生，不允许直接写告警或KPI。

## D09 manifest.json
必填 schemaVersion:string固定2.0、datasetVersion:string非空、rulesVersion:string与config一致、seed:非负安全整数、initialTime:与config一致、generatorVersion:string、runtimeVersion:string、files:对象。files以其余六个JSON文件名为键（servers,metrics,actions,alerts,config,scenarios，含.json后缀），值为实际文件字节的SHA-256小写64位十六进制。manifest不自校验。生成器须固定随机算法、种子、排序、UTF-8、LF换行及序列化方式，不写入实时生成时间；相同条件应字节级复现。

## D10 运行时操作日志
存储对象：schemaVersion、datasetVersion、rulesVersion、operations数组。每项commandId唯一、type为applyScenario/ack、scenarioId或alertId（仅对应字段存在）、timestamp为执行后的模拟时间。按执行顺序重放，不按时间重新排序；重放验证时间及前置条件。reset清空日志；refresh/failLoad不持久化；测试用advanceClock可作为场景记录。重复命令忽略，存储失败按B09提示。

## D11 校验门槛
1. 校验manifest版本、文件存在与哈希。
2. 校验结构、字段、枚举、数值、唯一键、引用、时间网格及基线数量。
3. 检查离线空值、质量一致性、阈值配置及场景前置条件。
4. 确定性回放采样及确认，核对alerts全部字段与活动键唯一性。
5. 核对db-node-01基线满足B07；基线须包含正常、预警、严重、离线、已确认及已恢复案例。
6. 独立核算正式数据KPI及关键场景，保存于评测目录，不混入任务输入。
7. 失败输出明确文件、记录键、字段和错误原因，禁止静默修复正式基线。

本文是契约而非实际数据文件；生成脚本、JSON、机器可执行校验器及独立答案尚待制作。

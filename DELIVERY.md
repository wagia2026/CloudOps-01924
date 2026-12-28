# #01924 交付核对（候选版）

|条款|状态及证据|
|---|---|
|四件齐全|01–04 四目录，含原始需求、输入、源码与 dist、构建说明、Rubric|
|独立复跑|开发方 Windows 11 x64 / Node 24.15.0 / npm 11.12.1 / Chromium 151.0.7922.34 两次干净构建及测试记录见 04-evaluation/final-evidence/FINAL.log；本次封包未重跑 Node 或浏览器|
|明确通过条件|04-evaluation/RUBRIC.md 及 JSON，21项100分二元评分；内部权重非平台官方|
|来源授权|SOURCES.md、THIRD_PARTY_NOTICES.md、AUTHORIZATION_DRAFT.md；授权未签署，不得宣称已获许可|
|题型及独立性|运维监控；题号 #01924，指纹见 SHA256SUMS.txt；无法仅凭本包证明跨订单独立性或平台认可难度|

## 投标承诺核对
- 全量 20000 请求 / 170 失败 / 0.85%；账本 2500 请求 / 55 失败 / 2.20%，本次直接从冻结 JSON 复算。汇总采用总失败除以总请求。
- 告警承诺差异：投标写两项服务触发示例告警，冻结历史事件实际涉及 {'ledger': 8, 'gateway': 5, 'queue': 3}，共 16 条。需客户确认“两项”是否指至少两项；未修改冻结数据。
- 对账表 02-input-assets/RECONCILIATION.md；布局草图 02-input-assets/SERVICE_LAYOUT.svg。
- 375/1280 宽截图共 38 张，实际尺寸见 04-evaluation/SCREENSHOT_INDEX.md；为历史复验截图，最新整改证据另见 final-evidence。
- 设备监控等增量功能保留，是否仍属中等难度及客户认可范围待确认。
- 交付价格 $85、36小时、最多3轮修改；中标时间未提供，无法核验时限。

## 正式提交阻塞
尚无公开 GitHub 仓库或 commit，未执行匿名取回；ZIP 是发布准备材料而非符合平台匿名取回条款的最终提交。授权、隐私及跨订单独立性须由权利人确认。Evaluator-Only 为同包独立评测材料，未经确认不上传公开仓库。公开仓库应使用 CloudOps-01924 目录。真实日志仅做账户路径脱敏，见 04-evaluation/REDACTION.md。

## 告警专项补充
历史生成阈值复算事件键及等级16/16匹配，涉及三个服务；独立服务阈值未定义，标书恰好两项未证实。详见 04-evaluation/SERVICE_ALERT_RECHECK.md。用户表示已收到授权确认，但本包未附签署文件，不能独立核验授权范围。

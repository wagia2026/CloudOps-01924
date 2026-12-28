# CloudOps V2.1 · #01924 / #10935

公开仓库版。默认服务故障回溯，辅助设备监控。独立答案与原始评测日志等 Evaluator-Only 材料不纳入公开仓库；正式验收表见 04-evaluation/RUBRIC.md。

- [原始及整合需求](01-requirements/FINAL_TASK.md)
- [输入素材及对账](02-input-assets/RECONCILIATION.md)
- [参考实现、构建及启动](03-reference-solution/README.md)
- [正式验收表](04-evaluation/RUBRIC.md)（最终运行证据等 Evaluator-Only 材料不随公开仓库发布）
- [交付核对及限制](DELIVERY.md) · [来源](SOURCES.md) · [第三方许可](THIRD_PARTY_NOTICES.md) · [待签授权](AUTHORIZATION_DRAFT.md)

## 启动
在本目录执行 `cd 03-reference-solution`，使用 Node 24.15.0 / npm 11.12.1 执行 `npm ci`、`npm run dev`。浏览器访问终端本机地址。也可在工程目录执行 `npm run build`、`npm run preview`。完整测试命令见工程 README。不得重新生成冻结数据。

## 完整性
在本目录运行 `sha256sum -c SHA256SUMS.txt`。校验清单按公开仓库实际发布内容生成（不含 Evaluator-Only 材料）；dist 构建产物已强制纳入仓库。冻结数据 JSON 已在 .gitattributes 中设置 -text，克隆时保留原始字节，避免换行转换导致校验失败。

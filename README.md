# CloudOps V2.1 · #01924 / #10935

交付候选版（授权及公开发布待确认）。默认服务故障回溯，辅助设备监控。

- [原始及整合需求](01-requirements/FINAL_TASK.md)
- [输入素材及对账](02-input-assets/RECONCILIATION.md)
- [参考实现、构建及启动](03-reference-solution/README.md)
- [评分表](04-evaluation/RUBRIC.md) · [最终运行证据](04-evaluation/final-evidence/README.md)
- [交付核对及限制](DELIVERY.md) · [来源](SOURCES.md) · [第三方许可](THIRD_PARTY_NOTICES.md) · [待签授权](AUTHORIZATION_DRAFT.md)

## 启动
在本目录执行 `cd 03-reference-solution`，使用 Node 24.15.0 / npm 11.12.1 执行 `npm ci`、`npm run dev`。浏览器访问终端本机地址。也可在工程目录执行 `npm run build`、`npm run preview`。完整测试命令见工程 README。不得重新生成冻结数据。

## 完整性
在本目录运行 `sha256sum -c SHA256SUMS.txt`。正式发布时须强制纳入被 .gitignore 忽略的 dist（如 `git add -f 03-reference-solution/dist`），并在匿名克隆的最终 commit 上复跑。

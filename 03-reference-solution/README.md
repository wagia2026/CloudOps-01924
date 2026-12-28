# CloudOps V2.1 · 参考实现运行说明

本目录包含开发方参考实现。请保持同级 02-input-assets 可用。原题面与业务规则位于 ../01-requirements。以下操作在解压副本中进行。原开发方报告为 TEST_REPORT.md，截图在 screenshots，日志在 verification，其中 INPUTS.sha256 使用 CloudOps 根目录作为路径基准。历史阶段报告位于 verification/history。授权及来源文件见上级目录。

## 安装启动

使用 Node 24.15.0、npm 11.12.1。下列第一组命令从解压后的 CloudOps 根目录执行，已进入工程目录请跳过 cd。PowerShell 若限制 npm.ps1，使用 npm.cmd。首次安装需要 npm 仓库或已缓存的锁定依赖。

~~~sh
cd 03-reference-solution
npm ci
npm run dev
~~~

访问 http://127.0.0.1:5173/ 或终端实际端口。通过 localhost 或 127.0.0.1 使用 Web Crypto，不要直接双击 HTML。停止使用 Ctrl+C。生产预览在同一工程目录运行以下命令。

~~~sh
npm run build
npm run preview -- --port 4173 --strictPort
~~~

预览地址 http://127.0.0.1:4173/ 。如端口占用请关闭旧预览或另选端口。dev 和 build 执行双基线校验、复制原始字节、绑定独立清单哈希。刷新页面不会重生成数据。不要手动编辑 public 或 dist。

## 操作

选择服务和时间预设即时生效。自定义输入使用 UTC，点击应用窗口后以生效窗口为准。部分重叠时趋势只显示记录范围内的桶。图上悬停或触摸可查看桶明细，也可切换数据表。选择告警查看详情，按 Esc 或点关闭详情返回。服务筛选在同一页面会话的导航切换中保留，浏览器重新加载恢复全部服务与 24 小时。

设备界面从运维总览、性能监控、服务器管理、告警中心进入。模拟场景目标为 db-node-01，S11 测试入口为 /?test 再进入运维总览。刷新数据保留同源本地设备操作，系统重置清除项目日志。单标签使用。设备时钟修改不影响固定服务快照。

## 复验

~~~sh
npm run validate:data
npm run validate:service-data
npm run typecheck
npm run lint
npm run check:deps
npm test
npm run build
npx playwright install chromium
npm run test:e2e
~~~

已有浏览器可跳过安装并设置 CHROME_PATH 指向兼容 Chromium 可执行文件。测试预览使用本机 4181 端口。无需执行生成命令。冻结输入复核可在 CloudOps 根目录使用 sha256sum -c SHA256SUMS.txt。文件索引见 FILES.txt。


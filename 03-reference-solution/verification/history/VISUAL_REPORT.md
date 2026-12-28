# 视觉升级与回归记录

本次修改 src/app/main.tsx、src/app/theme.css、src/features/pages.tsx、src/features/tables.tsx、src/shared/Chart.tsx，新增 src/shared/Icon.tsx。设计和运行截图见 DESIGN_SPEC.md 及 screenshots。原冻结版和原验收 ZIP 保持独立，旧 TEST_REPORT.md 记录开发阶段。

与冻结包逐文件对照，仅上述五个已有展示文件变化。正式输入、核心文档、生成与校验脚本、计算公式、告警、状态、数据读取、测试和锁文件均未改动。未引入外部图片、第三方图标包或新增依赖。

2026-12-28 Windows，Node 24.15.0，npm 11.12.1，本机 Chromium。执行 npm run typecheck、npm run lint、npm run check:deps、npm test、npm run build（含 validate:data）、npm run test:e2e，均退出 0。5 项单元、3 项集成、7 项端到端测试通过，构建 6.22 秒，浏览器测试 16.2 秒。Playwright 通过 CHROME_PATH 使用本机浏览器。

在 320、390、768、1024、1280、1440、1920px 宽度逐页加载四个页面，检查文档与主要容器横向溢出，未发现整页溢出。实际查看截图并修正 Tailwind ring 工具类造成的额外边框及中心数字偏移。生产预览重新抓取四页。

限制与待核查项：热力图悬浮使用浏览器原生提示，触屏精确读数可通过设备筛选与数据表查看。窄屏宽表及矩阵需内部滑动。未逐一验证其他浏览器、系统字体和所有缩放比例。原始界面缺少装饰元素计数定义，未声称达到可量化的 30% 减少比例。构建保留 Zod 注释处理提示，测试有终端颜色环境变量提示。以上为开发自检，独立验收待进行。

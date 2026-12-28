# CloudOps V2.0 数据校验报告

复核日期 2026-12-28。Windows，Node.js v24.15.0，npm 11.12.1。数据阶段校验通过。

## 执行记录

在 03-reference-solution 下对交付原件执行 npm run validate:data，退出码 0。另建空目录，仅复制脚本工程，依次执行以下命令，退出码均为 0。离线安装使用本机 npm 缓存，首次联网安装可用 npm ci。

~~~sh
npm ci --offline --no-audit
npm run typecheck
npm run generate:data
npm run validate:data
~~~

原件与复现副本均通过以下检查。

- 清单版本及六个文件的原始字节 SHA-256 一致。
- 24 台服务器的类型分布、区域、标识唯一性和引用有效。6912 条采样覆盖 UTC 五分钟网格，时间、排序、范围、质量及离线空值通过检查。
- 独立按设备和告警类型回放全部采样及确认操作，核对迟滞、暂停、等级转换、确认与恢复记录，告警快照逐字段一致。
- db-node-01 基线条件与 S01–S11 场景输入校验通过。未验证网页运行时交互。
- 逐文件比较复现副本与交付原件，含 manifest.json 在内的七份 JSON 的 SHA-256 全部一致。

## 前次异常测试及修复

在隔离副本中注入字节变动、CPU 越界、告警末值错误、无效确认引用、额外字段及错误场景前置条件，六项均被拒绝。后五项重算清单哈希后仍被拒绝。恢复后复验通过。

Windows 类型检查通配符已改为显式脚本路径。首次复现目录嵌套问题已修正。S11 使用空目标表示推进全局时钟。报告仅记录数据工程检查，不含独立业务验收答案。

## 交付 JSON 的 SHA-256

~~~text
aa63d12f90a0cf644ef2ceb3e1adf77c5945bb3e79db046a03d1999b86239e34  actions.json
a1c5060d1965f1154b1d17c7b7cf1e633c554583f0755ddbac9c9f80452fa8ad  alerts.json
169bebe78fd55ebef4ef8bad2fc4ec7e98f76220526c7bccd687378f304437f9  config.json
7ad69b5aaacbd4b27a08fbbe7b65369f02b7ebcdba53fdb8ce85ef293d8fce90  manifest.json
792cd72a24745645ec6124873e21d0c010be5ee3c7998f09a326454ae1ceb5dc  metrics.json
f954d211505618fa64b970a6fea7d57399f57d879e63baefe862f2134118f584  scenarios.json
dbd6a14c7b89c58d1d4427e77c8983705c1b58b9b6ea1665b73e586ac8664cbf  servers.json
~~~

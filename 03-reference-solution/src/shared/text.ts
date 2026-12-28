import Decimal from "decimal.js";
export const names: Record<string, string> = {
  cpuUsage: "CPU",
  memoryUsage: "内存",
  diskUsage: "磁盘",
  networkIn: "网络入",
  networkOut: "网络出",
  cpu: "CPU",
  memory: "内存",
  disk: "磁盘",
  connection: "连接",
  online: "在线",
  offline: "离线",
  unknown: "未知",
  stale: "过期",
  unavailable: "不可用",
  warning: "预警",
  critical: "严重",
  normal: "正常",
  pending: "待确认",
  acknowledged: "已确认",
  recovered: "已恢复",
  missing: "缺失",
  invalid: "无效",
  valid: "有效",
  created: "触发",
  upgraded: "升级",
  downgraded: "降级",
  web: "Web",
  app: "应用",
  backup: "备份",
  db: "数据库",
  cache: "缓存",
};
export const label = (x: string) => names[x] ?? x;
export const fmt = (x: number | null, u = "%") =>
  x === null ? "暂无数据" : new Decimal(x).toFixed(1, Decimal.ROUND_HALF_UP) + u;
export const date = (t: string) => t.slice(5, 19).replace("T", " ");
export const unit = (x: string) => (x.startsWith("network") ? " Mbps" : "%");

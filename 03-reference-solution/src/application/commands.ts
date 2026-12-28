import {
  ack,
  fields,
  normalize,
  observe,
  plus,
  type Metric,
  type State,
} from "../domain/model";
import { inventory } from "../domain/select";
export type Command = { commandId: string } & (
  | { type: "applyScenario"; scenarioId: string }
  | { type: "ack"; alertId: string }
);
export type Op = Command & { timestamp: string };
export function ingest(
  s: State,
  rows: Metric[],
  time: string,
  diagnose: (message: string) => void,
) {
  const known = new Set(s.servers.map((x) => x.id));
  const index = new Map(s.metrics.map((r) => [r.serverId + r.timestamp, r]));
  const batch: Metric[] = [];
  for (const row of rows) {
    const key = row.serverId + row.timestamp;
    const reject = (reason: string) =>
      diagnose(reason + " " + row.serverId + " " + s.time + " 已隔离");
    if (
      !known.has(row.serverId) ||
      !["online", "offline"].includes(row.connection) ||
      row.timestamp !== time ||
      !Number.isFinite(Date.parse(time)) ||
      plus(time, 0) !== time ||
      Date.parse(time) % 300000
    ) {
      reject("INVALID_RECORD");
      continue;
    }
    const r = normalize(row, {}, time),
      old = index.get(key);
    if (old) {
      if (
        old.connection !== r.connection ||
        fields.some((k) => r[k] !== old[k] || r.quality[k] !== old.quality[k])
      )
        reject("CONFLICT");
      continue;
    }
    if (time !== plus(s.time, s.config.samplingMinutes)) {
      reject("TIME");
      continue;
    }
    batch.push(r);
    index.set(key, r);
  }
  if (!batch.length) return s;
  const alerts = structuredClone(s.alerts);
  for (const r of batch) observe(alerts, r, s.config);
  const cutoff = plus(time, -s.config.historyHours * 60);
  return {
    ...s,
    time,
    alerts,
    metrics: s.metrics.filter((r) => r.timestamp > cutoff).concat(batch),
  };
}
export function apply(s: State, c: Command) {
  if (c.type === "ack") {
    const alerts = structuredClone(s.alerts);
    return ack(alerts, c.alertId, s.time) ? { ...s, alerts } : s;
  }
  const sc = s.scenarios.find((x) => x.id === c.scenarioId);
  if (!sc || !["sample", "advanceClock"].includes(sc.operation))
    throw Error("无效场景");
  const time = plus(s.time, sc.advanceMinutes);
  if (sc.operation === "advanceClock") return { ...s, time };
  const rows = inventory(s).map((d) => {
    const target = d.id === sc.targetServerId;
    if (target && sc.requiresOnline && d.connection !== "online")
      throw Error("连接不可用，请先执行 S07 恢复");
    if (!d.r) throw Error("缺少历史记录");
    return normalize(d.r, target ? sc.patch : {}, time);
  });
  return ingest(s, rows, time, (reason) => {
    throw Error(reason);
  });
}

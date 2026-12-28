export const fields = [
  "cpuUsage",
  "memoryUsage",
  "diskUsage",
  "networkIn",
  "networkOut",
] as const;
export type Field = (typeof fields)[number];
export type Server = {
  id: string;
  name: string;
  type: string;
  zone: string;
  vcpu: number;
  memoryGiB: number;
  diskGiB: number;
  os: string;
};
export type Metric = {
  timestamp: string;
  serverId: string;
  connection: "online" | "offline";
  quality: Record<Field, "valid" | "offline" | "invalid" | "missing">;
} & Record<Field, number | null>;
export const resources = {
  cpu: "cpuUsage",
  memory: "memoryUsage",
  disk: "diskUsage",
} as const;
export type Resource = keyof typeof resources;
export type Kind = Resource | "connection";
export type Level = "warning" | "critical";
export type Threshold = {
  warning: number;
  critical: number;
  downgradeBelow: number;
  recoverBelow: number;
};
export type Config = {
  thresholds: Record<Resource, Threshold>;
  initialTime: string;
  samplingMinutes: number;
  staleAfterMinutes: number;
  historyHours: number;
  windowsHours: number[];
  rulesVersion: string;
  displayPrecision: number;
};
type Ack = { timestamp: string; severity: Level };
export type Alert = {
  id: string;
  serverId: string;
  kind: Kind;
  severity: Level;
  status: "pending" | "acknowledged" | "recovered";
  startedAt: string;
  updatedAt: string;
  lastObservedAt: string;
  recoveredAt: string | null;
  triggerValue: number | string;
  lastValue: number | string;
  acknowledgments: Ack[];
  transitions: (Ack & { type: string; status: string })[];
};
export type Scenario = {
  id: string;
  label: string;
  operation: "reset" | "sample" | "failLoad" | "advanceClock";
  targetServerId: string | null;
  requiresOnline: boolean;
  advanceMinutes: number;
  patch: Partial<Metric>;
};
export type State = {
  servers: Server[];
  metrics: Metric[];
  alerts: Alert[];
  config: Config;
  scenarios: Scenario[];
  time: string;
  datasetVersion: string;
};
export function plus(t: string, m: number) {
  return new Date(Date.parse(t) + m * 60000).toISOString().slice(0, 19) + "Z";
}
export function valid(k: Field, x: unknown) {
  return (
    typeof x === "number" &&
    Number.isFinite(x) &&
    x >= 0 &&
    (k.startsWith("network") || x <= 100)
  );
}
export function normalize(
  row: Metric,
  patch: Partial<Metric>,
  timestamp: string,
) {
  const r = { ...row, ...patch, timestamp, quality: { ...row.quality } };
  for (const k of fields) {
    if (r.connection === "offline") {
      r[k] = null;
      r.quality[k] = "offline";
    } else if (
      k in patch ||
      !["invalid", "missing"].includes(r.quality[k]) ||
      r[k] !== null
    ) {
      r.quality[k] =
        r[k] == null ? "missing" : valid(k, r[k]) ? "valid" : "invalid";
      if (r.quality[k] !== "valid") r[k] = null;
    }
  }
  return r;
}
export function level(
  x: number,
  t: Threshold,
  prev?: Level,
): Level | undefined {
  if (x < t.recoverBelow) return;
  if (x >= t.critical || (prev === "critical" && x >= t.downgradeBelow))
    return "critical";
  if (prev || x >= t.warning) return "warning";
}
function transition(e: Alert, timestamp: string, type: string) {
  e.updatedAt = timestamp;
  e.transitions.push({
    timestamp,
    type,
    severity: e.severity,
    status: e.status,
  });
}
export function ack(events: Alert[], id: string, timestamp: string) {
  const e = events.find((e) => e.id === id);
  if (!e) throw Error("告警不存在");
  if (e.status !== "pending") return false;
  e.status = "acknowledged";
  e.acknowledgments.push({ timestamp, severity: e.severity });
  transition(e, timestamp, "acknowledged");
  return true;
}
// Mutations stay inside a private replay candidate.
export function observe(events: Alert[], r: Metric, c: Config) {
  const { serverId, timestamp: t } = r;
  for (const kind of ["connection", "cpu", "memory", "disk"] as const) {
    const x = kind === "connection" ? r.connection : r[resources[kind]];
    if (
      x === null ||
      (kind !== "connection" &&
        (r.connection !== "online" || r.quality[resources[kind]] !== "valid"))
    )
      continue;
    const history = events.filter(
      (e) => e.serverId === serverId && e.kind === kind,
    );
    const e = history.find((e) => e.status !== "recovered");
    const next =
      kind === "connection"
        ? x === "offline"
          ? "critical"
          : undefined
        : level(Number(x), c.thresholds[kind], e?.severity);
    if (!e) {
      if (!next) continue;
      const a: Alert = {
        id: serverId + "_" + kind + "_" + (history.length + 1),
        serverId,
        kind,
        severity: next,
        status: "pending",
        startedAt: t,
        updatedAt: t,
        lastObservedAt: t,
        recoveredAt: null,
        triggerValue: x,
        lastValue: x,
        acknowledgments: [],
        transitions: [],
      };
      transition(a, t, "created");
      events.push(a);
      continue;
    }
    e.lastObservedAt = t;
    e.lastValue = x;
    if (!next) {
      e.status = "recovered";
      e.recoveredAt = t;
      transition(e, t, "recovered");
    } else if (next !== e.severity) {
      e.severity = next;
      if (next === "critical") e.status = "pending";
      transition(e, t, next === "critical" ? "upgraded" : "downgraded");
    }
  }
}
export function replay(
  rows: Metric[],
  actions: { timestamp: string; alertId: string }[],
  config: Config,
) {
  const events: Alert[] = [];
  let i = 0;
  function drain(before: string) {
    while (i < actions.length && actions[i].timestamp < before) {
      const a = actions[i++];
      if (!ack(events, a.alertId, a.timestamp)) throw Error("重复确认");
    }
  }
  for (const r of rows) {
    drain(r.timestamp);
    observe(events, r, config);
  }
  drain("Z");
  return events.sort((a, b) => (a.id < b.id ? -1 : 1));
}

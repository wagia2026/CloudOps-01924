import {
  fields,
  resources,
  plus,
  type Resource,
  type Field,
  type State,
  type Metric,
} from "./model";

// Decimal inputs are non-negative. Keep totals and bucket weights as
// integer fractions until the final conversion for chart/display consumers.
type Ratio = { n: bigint; d: bigint };
function decimal(x: number): Ratio {
  const [mantissa, exponent = "0"] = String(x).split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  const scale = fraction.length - Number(exponent);
  const n = BigInt(whole + fraction);
  return scale < 0
    ? { n: n * 10n ** BigInt(-scale), d: 1n }
    : { n, d: 10n ** BigInt(scale) };
}
function average(values: (Ratio | null)[]): Ratio | null {
  let n = 0n,
    d = 1n,
    count = 0n;
  for (const v of values) {
    if (!v) continue;
    let a = d,
      b = v.d;
    while (b) [a, b] = [b, a % b];
    const factor = v.d / a;
    n = n * factor + v.n * (d / a);
    d *= factor;
    count++;
  }
  return count ? { n, d: d * count } : null;
}
function numeric(v: Ratio | null) {
  if (!v) return null;
  // Avoid converting large integers separately to binary floats.
  if (v.n <= Number.MAX_SAFE_INTEGER && v.d <= Number.MAX_SAFE_INTEGER)
    return Number(v.n) / Number(v.d);
  const digits = 20 + v.d.toString().length;
  return Number(String((v.n * 10n ** BigInt(digits)) / v.d) + "e-" + digits);
}
function bucket(values: (number | null)[]) {
  return average(values.map((x) => (x === null ? null : decimal(x))));
}
export function mean(values: (number | null)[]) {
  return numeric(bucket(values));
}
export const pct = (a: number, b: number) => (b ? (100 * a) / b : null);
export function inventory(s: State) {
  const latest = new Map<string, Metric>();
  for (const r of s.metrics)
    if (r.timestamp <= s.time) latest.set(r.serverId, r);
  return s.servers.map((server) => {
    const r = latest.get(server.id);
    const connection = !r
      ? "unknown"
      : plus(r.timestamp, s.config.staleAfterMinutes) < s.time
        ? "stale"
        : r.connection;
    const value = (k: Field) =>
      connection === "online" && r?.quality[k] === "valid" ? r[k] : null;
    const events = s.alerts.filter((e) => e.serverId === server.id);
    const levels = events
      .filter(
        (e) =>
          e.status !== "recovered" &&
          e.kind !== "connection" &&
          value(resources[e.kind as Resource]) !== null,
      )
      .map((e) => e.severity);
    const health = levels.includes("critical")
      ? "critical"
      : levels.includes("warning")
        ? "warning"
        : Object.values(resources).some((k) => value(k) === null)
          ? "unavailable"
          : "normal";
    return { ...server, r, connection, health, value, events };
  });
}
export type Device = ReturnType<typeof inventory>[number];
export function summary(s: State, ds: Device[]) {
  const count = ds.length,
    online = ds.filter((d) => d.connection === "online").length;
  const recent = [...s.alerts]
    .sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) || (a.id < b.id ? -1 : 1),
    )
    .slice(0, 5);
  return {
    count,
    online,
    rate: pct(online, count),
    cpu: mean(ds.map((d) => d.value("cpuUsage"))),
    pending: s.alerts.filter((e) => e.status === "pending").length,
    recent,
    connections: [
      online,
      ds.filter((d) => d.connection === "offline").length,
      ds.filter((d) => ["unknown", "stale"].includes(d.connection)).length,
    ],
    health: ["normal", "warning", "critical", "unavailable"].map(
      (x) => ds.filter((d) => d.health === x).length,
    ),
  };
}
export function series(s: State, ids: string[], hours: number) {
  const times = Array.from(
    { length: (hours * 60) / s.config.samplingMinutes },
    (_, i) => plus(s.time, (i + 1) * s.config.samplingMinutes - hours * 60),
  );
  const groups = new Map(times.map((t) => [t, [] as Metric[]]));
  const selected = new Set(ids);
  for (const r of s.metrics)
    if (selected.has(r.serverId) && r.connection === "online")
      groups.get(r.timestamp)?.push(r);
  return fields.map((key) => {
    let n = 0;
    const buckets = times.map((t) =>
      bucket(
        groups.get(t)!.map((r) => {
          if (r.quality[key] !== "valid" || r[key] === null) return null;
          n++;
          return r[key];
        }),
      ),
    );
    return {
      key,
      times,
      points: buckets.map(numeric),
      avg: numeric(average(buckets)),
      coverage: pct(n, ids.length * times.length),
    };
  });
}
export type Trend = ReturnType<typeof series>[number];
export function sortDevices(ds: Device[], key: Field, dir: number) {
  return [...ds].sort((a, b) => {
    const x = a.value(key),
      y = b.value(key);
    return (
      (x === null ? Number(y !== null) : y === null ? -1 : dir * (x - y)) ||
      (a.id < b.id ? -1 : 1)
    );
  });
}

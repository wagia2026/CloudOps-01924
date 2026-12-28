export type Counts = { requestCount: number; failureCount: number };
export type Sample = Counts & { timestamp: string; serviceId: string };
export type Incident = {
  serviceId: string;
  id: string;
  title: string;
  description: string;
  occurredAt: string;
  severity: "critical" | "warning";
};
export type History = {
  initialTime: string;
  services: { id: string; name: string; description: string }[];
  metrics: Sample[];
  alerts: Incident[];
};
export type Filter = { service: string; start: number; end: number };
const step = 300000;
export function preset(
  initialTime: string,
  hours: number,
  service = "",
): Filter {
  const end = Date.parse(initialTime);
  return { service, start: end - hours * 3600000, end };
}
export function parseUTC(s: string) {
  const ms = Date.parse(s + "Z");
  if (
    !Number.isFinite(ms) ||
    ms % step ||
    new Date(ms).toISOString() !== s + ":00.000Z"
  )
    throw Error("请填写有效 UTC 日期和时间，分钟须为 5 的倍数");
  return ms;
}
export function rate(c: Counts) {
  if (!c.requestCount) return null;
  const n = BigInt(c.requestCount),
    f = BigInt(c.failureCount);
  const hundredths = (20000n * f + n) / (2n * n);
  return (
    String(hundredths / 100n) +
    "." +
    String(hundredths % 100n).padStart(2, "0") +
    "%"
  );
}
export function select(data: History, { start, end, service }: Filter) {
  if (
    !(start < end) ||
    ![start, end].every((t) => Number.isSafeInteger(t) && t % step === 0)
  )
    throw Error("开始时间必须早于结束时间，边界须对齐 5 分钟");
  const matches = (s: string, t: string) =>
    (!service || s === service) &&
    Date.parse(t) > start &&
    Date.parse(t) <= end;
  const map = new Map<number, Counts>();
  const total = { requestCount: 0, failureCount: 0 };
  for (const r of data.metrics) {
    if (!matches(r.serviceId, r.timestamp)) continue;
    const t = Date.parse(r.timestamp);
    const c = map.get(t) ?? { requestCount: 0, failureCount: 0 };
    for (const obj of [c, total]) {
      obj.requestCount += r.requestCount;
      obj.failureCount += r.failureCount;
    }
    map.set(t, c);
  }
  // Intersect the fixed recording span before expanding the grid, even for multi-year queries.
  const stop = Date.parse(data.initialTime);
  const buckets: { time: string; counts: Counts | null }[] = [];
  for (
    let t = Math.max(start, stop - 86400000) + step;
    t <= Math.min(end, stop);
    t += step
  )
    buckets.push({
      time: new Date(t).toISOString(),
      counts: map.get(t) ?? null,
    });
  const alerts = data.alerts
    .filter((a) => matches(a.serviceId, a.occurredAt))
    .sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
  return {
    total,
    buckets,
    alerts,
    empty: !map.size,
    filter: { start, end, service },
  };
}
export type Snapshot = ReturnType<typeof select>;

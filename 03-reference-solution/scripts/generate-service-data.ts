import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
const dir = new URL("../../02-input-assets/service-data/", import.meta.url);
const seed = 192410935,
  initialTime = "2026-12-28T10:00:00.000Z";
let state = seed;
function draw(n: number) {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return Math.floor((state * n) / 4294967296);
}
const services = [
  {
    id: "gateway",
    name: "网关",
    description: "接收模拟业务请求并转发至内部处理单元。",
  },
  {
    id: "ledger",
    name: "账本",
    description: "记录虚构交易的记账请求和处理结果。",
  },
  {
    id: "queue",
    name: "队列",
    description: "分批处理异步任务，空闲周期可暂停投递。",
  },
];
type Bucket = {
  serviceId: string;
  timestamp: string;
  volume: number;
  risk: number;
  requestCount: number;
  failureCount: number;
};
// Integer largest remainders. A stable index breaks ties.
function allocate(
  rows: Bucket[],
  weight: "volume" | "risk",
  field: "requestCount" | "failureCount",
  budget: number,
) {
  const total = rows.reduce((sum, r) => sum + r[weight], 0);
  let remaining = budget;
  const ranked = rows
    .map((r, i) => {
      const product = r[weight] * budget;
      r[field] = Math.floor(product / total);
      remaining -= r[field];
      return { r, i, remainder: product % total };
    })
    .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  for (const { r } of ranked.slice(0, remaining)) r[field]++;
}
const rows: Bucket[] = [];
for (let i = 0; i < 288; i++) {
  const ms = Date.parse(initialTime) - (287 - i) * 300000;
  const timestamp = new Date(ms).toISOString();
  const slot = (i + 121) % 288;
  const demand =
    30 +
    Math.max(0, 78 - Math.abs(slot - 168)) +
    Math.max(0, 42 - Math.abs(slot - 236));
  for (const [j, { id }] of services.entries()) {
    const shape = [100, 23, slot % 6 === 0 ? 101 : 36][j];
    const volume =
      j === 2 && slot === 42 ? 0 : demand * shape * (85 + draw(31));
    const pulse = Math.max(0, 4 - Math.abs(i - [67, 247, 282][j]));
    const risk =
      volume === 0
        ? 0
        : draw(10) + (draw(25) === 0 ? 32 : 0) + pulse * [48, 67, 52][j];
    rows.push({
      serviceId: id,
      timestamp,
      volume,
      risk,
      requestCount: 0,
      failureCount: 0,
    });
  }
}
for (const ledger of [false, true]) {
  const pool = rows.filter((r) => (r.serviceId === "ledger") === ledger);
  allocate(pool, "volume", "requestCount", ledger ? 2500 : 20000 - 2500);
  for (const r of pool) r.risk *= r.requestCount;
  allocate(pool, "risk", "failureCount", ledger ? 55 : 170 - 55);
}
const metrics = rows.map(
  ({ serviceId, timestamp, requestCount, failureCount }) => {
    if (failureCount > requestCount)
      throw Error(serviceId + " " + timestamp + " failures exceed volume");
    return { serviceId, timestamp, requestCount, failureCount };
  },
);
const alerts = metrics
  .flatMap(
    ({
      serviceId,
      requestCount: n,
      failureCount: f,
      timestamp: occurredAt,
    }) => {
      if (f < 2 || 20 * f < n) return [];
      const service = services.find((x) => x.id === serviceId)!;
      const severe = 10 * f >= n;
      return [
        {
          id: serviceId + "_" + occurredAt.replace(/[^0-9]/g, ""),
          serviceId,
          occurredAt,
          severity: severe ? "critical" : "warning",
          title: service.name + (severe ? "请求失败集中" : "请求失败升高"),
          description:
            service.name +
            "在该五分钟桶内收到 " +
            n +
            " 次请求，其中 " +
            f +
            " 次失败。请结合相邻桶判断影响范围。",
        },
      ];
    },
  )
  .sort((a, b) =>
    a.occurredAt === b.occurredAt
      ? a.id < b.id
        ? -1
        : 1
      : a.occurredAt < b.occurredAt
        ? -1
        : 1,
  );
mkdirSync(dir, { recursive: true });
function save(name: string, value: unknown) {
  const bytes = Buffer.from(JSON.stringify(value) + "\n");
  writeFileSync(new URL(name, dir), bytes);
  return {
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
  };
}
const files = {
  "services.json": save("services.json", services),
  "service-metrics.json": save("service-metrics.json", metrics),
  "service-alerts.json": save("service-alerts.json", alerts),
};
save("service-manifest.json", {
  schemaVersion: "2.1",
  datasetVersion: "2.1.0",
  seed,
  generatorVersion: "1.0.0",
  initialTime,
  files,
});
console.log("Generated four service files.");

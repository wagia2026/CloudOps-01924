import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const dir = new URL("../../02-input-assets/service-data/", import.meta.url);
function read(name: string) {
  return readFileSync(new URL(name, dir));
}
function parse(name: string, b: Buffer) {
  const x = JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(b));
  assert(
    b.equals(Buffer.from(JSON.stringify(x) + "\n")),
    name + " noncanonical UTF-8/LF",
  );
  return x;
}
function fields(x: object, names: string, at: string) {
  assert(x && typeof x === "object" && !Array.isArray(x), at + " object");
  assert.deepEqual(Object.keys(x), names.split(" "), at + " fields/order");
}
const nonempty = (s: unknown) => typeof s === "string" && s.trim().length > 0;
const end = "2026-12-28T10:00:00.000Z";
const manifest = "service-manifest.json";
const m = parse(manifest, read(manifest));
const names = ["services.json", "service-metrics.json", "service-alerts.json"];
const buffers = names.map(read);
const files = Object.fromEntries(
  buffers.map((b, i) => [
    names[i],
    {
      sha256: createHash("sha256").update(b).digest("hex"),
      bytes: b.byteLength,
    },
  ]),
);
const expected = {
  schemaVersion: "2.1",
  datasetVersion: "2.1.0",
  seed: 192410935,
  generatorVersion: "1.0.0",
  initialTime: end,
  files,
};
assert.deepEqual(
  m,
  expected,
  "service-manifest.json versions, bytes or SHA-256 mismatch",
);
assert.equal(
  JSON.stringify(m),
  JSON.stringify(expected),
  "manifest field order",
);
const [services, metrics, alerts] = buffers.map((b, i) => parse(names[i], b));
for (const [i, v] of [services, metrics, alerts].entries())
  assert(Array.isArray(v), names[i] + " array");
const ids = ["gateway", "ledger", "queue"];
assert.equal(services.length, 3);
for (const [i, s] of services.entries()) {
  const path = "services.json " + i;
  fields(s, "id name description", path);
  assert.equal(s.id, ids[i], path + " id");
  assert.equal(s.name, ["网关", "账本", "队列"][i], path + " name");
  assert(nonempty(s.description), path + " description");
}
type Row = {
  serviceId: string;
  timestamp: string;
  requestCount: number;
  failureCount: number;
};
const byKey = new Map<string, Row>();
const peaks = new Map<string, Row>();
const required = new Set<string>();
let idle = false;
assert.equal(metrics.length, 864, "grid size");
for (const [i, r] of metrics.entries()) {
  const path = "service-metrics.json " + i;
  fields(r, "serviceId timestamp requestCount failureCount", path);
  const { serviceId: s, timestamp: t, requestCount: n, failureCount: f } = r;
  assert.equal(s, ids[i % 3], path + " serviceId");
  assert.equal(
    t,
    new Date(
      Date.UTC(2026, 11, 27, 10, 5 + 5 * Math.floor(i / 3)),
    ).toISOString(),
    path + " timestamp",
  );
  assert(
    Number.isSafeInteger(n) && Number.isSafeInteger(f) && n >= f && f >= 0,
    path + " counts",
  );
  const k = s + "|" + t;
  assert(!byKey.has(k), path + " duplicate");
  byKey.set(k, r);
  if (n === 0) idle = true;
  const old = peaks.get(s);
  if (!old || f > old.failureCount) peaks.set(s, r);
  if (f >= 2 && BigInt(f) * 100n >= 5n * BigInt(n)) required.add(k);
}
assert(idle, "missing idle bucket");
assert.equal(
  new Set([...peaks.values()].map((r) => r.timestamp)).size,
  3,
  "synchronized peaks",
);
function totals(rows: Row[]) {
  let n = 0n,
    f = 0n;
  for (const r of rows) {
    n += BigInt(r.requestCount);
    f += BigInt(r.failureCount);
  }
  return { n, f, rate: n ? (20000n * f + n) / (2n * n) : null };
}
for (const [key, n, f, rate] of [
  ["all", 20000n, 170n, 85n],
  ["ledger", 2500n, 55n, 220n],
] as const) {
  const result = totals(
    [...byKey.values()].filter((r) => key === "all" || r.serviceId === key),
  );
  assert.deepEqual(result, { n, f, rate }, key + " public reconciliation");
  console.log(
    key +
      " " +
      result.n +
      "/" +
      result.f +
      " " +
      Number(result.rate! / 100n) +
      "." +
      String(result.rate! % 100n).padStart(2, "0") +
      "%",
  );
}
const seen = new Set<string>(),
  covered = new Set<string>();
let previous = "",
  recent = false,
  earlier = false;
for (const [i, a] of alerts.entries()) {
  const path = "service-alerts.json " + i;
  fields(a, "id serviceId occurredAt severity title description", path);
  const { id, serviceId: s, occurredAt: t } = a;
  assert(
    typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id) && !seen.has(id),
    path + " id",
  );
  assert(
    typeof t === "string" &&
      typeof s === "string" &&
      ids.includes(s) &&
      t + id > previous,
    path + " reference/order",
  );
  previous = t + id;
  seen.add(id);
  covered.add(s);
  const k = s + "|" + t,
    r = byKey.get(k);
  assert(
    r && r.failureCount > 0 && required.delete(k),
    path + " invalid or repeated alert bucket",
  );
  assert.equal(
    a.severity,
    r.failureCount * 100 >= r.requestCount * 10 ? "critical" : "warning",
    path + " severity",
  );
  assert(nonempty(a.title) && nonempty(a.description), path + " text");
  assert(
    a.description.includes(
      " " + r.requestCount + " 次请求，其中 " + r.failureCount + " 次失败",
    ),
    path + " inconsistent description",
  );
  const age = Date.parse(end) - Date.parse(t);
  if (age < 3600000) recent = true;
  else if (age < 21600000) earlier = true;
}
assert.equal(required.size, 0, "unrepresented high-error buckets");
assert.equal(covered.size, 3, "service alert coverage");
assert(recent && earlier, "1h/6h alert distinction");
const windowRows = (hours: number) =>
  [...byKey.values()].filter(
    (r) => Date.parse(r.timestamp) > Date.parse(end) - hours * 3600000,
  );
assert(
  totals(windowRows(6)).n > totals(windowRows(1)).n,
  "1h/6h volume distinction",
);
console.log(
  "PASS: schema, byte hashes, 3 x 288 UTC buckets, public reconciliation, idle, distinct peaks, event integrity and window distinction",
);

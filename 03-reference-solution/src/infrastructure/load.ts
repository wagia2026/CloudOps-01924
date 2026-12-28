import { z } from "zod";
import { replay, type State } from "../domain/model";
declare const MANIFEST_HASH: string;
async function bytes(name: string, hash: string) {
  const response = await fetch(
    import.meta.env.BASE_URL + "data/" + name + ".json",
    { cache: "no-store" },
  );
  if (!response.ok) throw Error(name + " 加载失败");
  const b = await response.arrayBuffer();
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", b)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== digest) throw Error(name + " 完整性校验失败");
  return new TextDecoder("utf-8", { fatal: true }).decode(b);
}
const id = z.string().regex(/^[a-zA-Z0-9_-]+$/),
  time = z.iso.datetime({ precision: 0 });
const amount = z.number().min(0),
  percent = amount.max(100).nullable();
const quality = z.enum(["valid", "missing", "offline"]);
const metric = z.strictObject({
  serverId: id,
  timestamp: time,
  connection: z.enum(["online", "offline"]),
  cpuUsage: percent,
  memoryUsage: percent,
  diskUsage: percent,
  networkIn: amount.nullable(),
  networkOut: amount.nullable(),
  quality: z.strictObject({
    cpuUsage: quality,
    memoryUsage: quality,
    diskUsage: quality,
    networkIn: quality,
    networkOut: quality,
  }),
});
const server = z.strictObject({
  id,
  name: z.string().min(1),
  type: z.enum(["web", "app", "db", "cache", "backup"]),
  zone: z.enum(["zone-a", "zone-b", "zone-c"]),
  vcpu: z.int().positive(),
  diskGiB: amount.positive(),
  memoryGiB: amount.positive(),
  os: z.string().min(1),
});
// Build pin binds every file to the complete CLI-validated contract.
export async function load(): Promise<State> {
  const m = JSON.parse(await bytes("manifest", MANIFEST_HASH));
  if (m.schemaVersion !== "2.0" || m.rulesVersion !== "2.0")
    throw Error("版本不兼容");
  const names = [
    "servers",
    "metrics",
    "actions",
    "alerts",
    "config",
    "scenarios",
  ];
  const raw = await Promise.all(
    names.map((n) => bytes(n, m.files[n + ".json"])),
  );
  const [list, rows, actions, snapshot, config, scenarios] = raw.map((x) =>
    JSON.parse(x),
  );
  const servers = z.array(server).length(24).parse(list),
    metrics = z.array(metric).length(6912).parse(rows);
  const alerts = replay(metrics, actions, config);
  const canonical = (v: unknown): string =>
    JSON.stringify(v, (_, x) =>
      x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(
            Object.entries(x).sort(([a], [b]) => a.localeCompare(b)),
          )
        : x,
    );
  if (canonical(alerts) !== canonical(snapshot))
    throw Error("告警回放校验失败");
  return {
    servers,
    metrics,
    alerts,
    config,
    scenarios,
    time: config.initialTime,
    datasetVersion: m.datasetVersion,
  };
}

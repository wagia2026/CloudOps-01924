import type { History } from "../../domain/service/history";
declare const SERVICE_HASH: string;
// Build pins the manifest after independent CLI validation of the complete contract.
async function verified(file: string, hash: string, size?: number) {
  const res = await fetch(
    import.meta.env.BASE_URL + "service-data/" + file + ".json",
    { cache: "no-store", signal: AbortSignal.timeout(15000) },
  );
  if (!res.ok) throw Error(file + " 读取失败");
  const bytes = await res.arrayBuffer();
  const actual = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== hash || (size !== undefined && size !== bytes.byteLength))
    throw Error(file + " 完整性校验失败");
  return JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(bytes));
}
export async function loadServices(): Promise<History> {
  const m = await verified("service-manifest", SERVICE_HASH);
  const [services, metrics, alerts] = await Promise.all(
    ["services", "service-metrics", "service-alerts"].map((name) => {
      const entry = m.files[name + ".json"];
      return verified(name, entry.sha256, entry.bytes);
    }),
  );
  return { initialTime: m.initialTime, services, metrics, alerts };
}

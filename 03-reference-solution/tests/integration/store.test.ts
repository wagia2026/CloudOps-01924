import { test, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { makeStore } from "../../src/application/store";
import { ingest } from "../../src/application/commands";
import { replay, type State } from "../../src/domain/model";
const read = (name: string) =>
  JSON.parse(readFileSync("../02-input-assets/data/" + name + ".json", "utf8"));
const config = read("config"),
  metrics = read("metrics");
const data: State = {
  metrics,
  config,
  servers: read("servers"),
  scenarios: read("scenarios"),
  alerts: replay(metrics, read("actions"), config),
  time: config.initialTime,
  datasetVersion: "test",
};
const cmd = (scenarioId: string, commandId = scenarioId) => ({
  type: "applyScenario" as const,
  scenarioId,
  commandId,
});
function memory() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}
test("replay and same command id, stale async response, reset", async () => {
  const db = memory(),
    create = () =>
      makeStore(
        async () => data,
        () => db,
      ),
    s = create();
  await s.refresh();
  const old = s.refresh();
  s.dispatch(cmd("S02"));
  s.dispatch(cmd("S02"));
  await old;
  expect(s.use.getState().version).toBe(2);
  const other = create();
  await other.refresh();
  expect(other.use.getState().data?.time).toBe("2026-12-28T10:05:00Z");
  other.dispatch(cmd("S10"));
  expect(other.use.getState().data).toBe(data);
});
test("bad log, write failure and atomic rejection", async () => {
  const db = {
    ...memory(),
    getItem: () => "{",
    setItem: () => {
      throw Error();
    },
  };
  const s = makeStore(
    async () => data,
    () => db,
  );
  await s.refresh();
  expect(s.use.getState().note).toContain("损坏");
  s.dispatch(cmd("S05"));
  const before = s.use.getState();
  expect(before.storage).toContain("存储不可用");
  s.dispatch(cmd("S03"));
  expect(s.use.getState().data).toBe(before.data);
  s.dispatch(cmd("S09"));
  expect(s.use.getState().version).toBe(before.version);
});
test("ignored duplicates, isolated conflicts and unknown references", () => {
  const r = data.metrics.at(-1)!,
    diag = vi.fn();
  expect(
    ingest(
      data,
      [
        r,
        { ...r, serverId: "unknown" },
        { ...r, connection: "online", cpuUsage: 10 },
      ],
      data.time,
      diag,
    ),
  ).toBe(data);
  expect(diag).toHaveBeenCalledTimes(2);
});

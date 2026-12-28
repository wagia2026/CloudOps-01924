import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
import { fmt } from "../../src/shared/text";
import { mean, series, sortDevices, inventory } from "../../src/domain/select";
import { rate } from "../../src/domain/service/history";
import type { State } from "../../src/domain/model";
const read = (name: string) =>
  JSON.parse(readFileSync("../02-input-assets/data/" + name + ".json", "utf8"));
const state: State = {
  config: read("config"),
  servers: read("servers"),
  metrics: read("metrics"),
  time: read("config").initialTime,
  scenarios: [],
  alerts: [],
  datasetVersion: "test",
};
test("B02 database zone-a six-hour disk decimal tie", () => {
  const ids = state.servers
    .filter((s) => s.type === "db" && s.zone === "zone-a")
    .map((s) => s.id);
  const disk = series(state, ids, 6).find((x) => x.key === "diskUsage")!;
  expect(fmt(disk.avg)).toBe("51.1%");
  expect(disk.avg).toBe(51.05);
});
test("half-up only at display, including adjacent inputs", () => {
  expect(fmt(1.2499999999999998)).toBe("1.2%");
  expect(fmt(1.25)).toBe("1.3%");
  expect(fmt(1.2500000000000002)).toBe("1.3%");
  expect(fmt(mean([0.1, 0.2, null]))).toBe("0.2%");
  expect(rate({ requestCount: 20000, failureCount: 1 })).toBe("0.01%");
});
test("D03 ties and unavailable readings stay ID ordered in either direction", () => {
  const ds = inventory(state)
    .slice(0, 4)
    .map((d, i) => ({ ...d, value: () => (i < 2 ? 22 : null) }))
    .reverse();
  for (const key of ["cpuUsage", "memoryUsage", "diskUsage"] as const)
    for (const dir of [1, -1])
      expect(sortDevices(ds, key, dir).map((d) => d.id)).toEqual([
        "app-node-01",
        "app-node-02",
        "app-node-03",
        "app-node-04",
      ]);
});

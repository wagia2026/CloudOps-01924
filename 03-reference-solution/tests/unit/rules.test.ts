import { test, expect } from "vitest";
import {
  normalize,
  level,
  ack,
  observe,
  plus,
  type Alert,
  type Metric,
  type State,
} from "../../src/domain/model";
import {
  inventory,
  series,
  summary,
  sortDevices,
} from "../../src/domain/select";
import { fmt } from "../../src/shared/text";
const time = "2026-01-01T00:00:00Z";
const cpu = { warning: 75, critical: 90, recoverBelow: 70, downgradeBelow: 85 };
const base = {
  time,
  servers: ["a", "b"].map((id) => ({ id })),
  alerts: [],
  config: {
    thresholds: { cpu, memory: cpu, disk: cpu },
    staleAfterMinutes: 10,
    samplingMinutes: 5,
  },
} as unknown as State;
function row(x: number | null, id = "a", t = time) {
  return normalize(
    { serverId: id, connection: "online", quality: {} } as Metric,
    {
      cpuUsage: x,
      memoryUsage: 40,
      diskUsage: 40,
      networkIn: 10,
      networkOut: 20,
    },
    t,
  );
}
test("boundary hysteresis", () => {
  expect([
    level(74, cpu),
    level(75, cpu),
    level(90, cpu),
    level(85, cpu, "critical"),
    level(84, cpu, "critical"),
    level(70, cpu, "warning"),
    level(69, cpu, "warning"),
  ]).toEqual([
    undefined,
    "warning",
    "critical",
    "critical",
    "warning",
    "warning",
    undefined,
  ]);
});
test("upgrade, pause, downgrade, close, recur", () => {
  const es: Alert[] = [];
  const sample = (x: number | null) => observe(es, row(x), base.config);
  sample(80);
  ack(es, es[0].id, time);
  sample(95);
  expect(es[0].status).toBe("pending");
  ack(es, es[0].id, time);
  sample(null);
  sample(150);
  observe(es, normalize(row(0), { connection: "offline" }, time), base.config);
  expect(es[0].severity).toBe("critical");
  sample(84);
  expect(es[0].status).toBe("acknowledged");
  expect(es[0].acknowledgments).toHaveLength(2);
  sample(69);
  expect(es[0].status).toBe("recovered");
  sample(75);
  expect(es.at(-1)?.id).toBe("a_cpu_2");
});
test("equal timestamp weighting, coverage and gaps", () => {
  const s = {
    ...base,
    metrics: [
      row(10, "a", plus(time, -5)),
      row(30, "b", plus(time, -5)),
      row(80),
    ],
  };
  const x = series(s, ["a", "b"], 1)[0];
  expect(x.avg).toBe(50);
  expect(x.coverage).toBe(12.5);
  expect(x.points.at(-3)).toBeNull();
  expect(series(s, [], 1)[0].coverage).toBeNull();
  expect(fmt(1.25)).toBe("1.3%");
});
test("zero denominators, offline and expiration", () => {
  const s = { ...base, metrics: [row(20)] };
  expect(summary(s, []).rate).toBeNull();
  const off = {
    ...base,
    metrics: ["a", "b"].map((id) =>
      normalize(row(10, id), { connection: "offline" }, time),
    ),
  };
  expect(summary(off, inventory(off))).toMatchObject({ rate: 0, cpu: null });
  expect(inventory({ ...s, time: plus(time, 10) })[0].connection).toBe(
    "online",
  );
  expect(inventory({ ...s, time: plus(time, 11) })[0].connection).toBe("stale");
  expect(sortDevices(inventory(s), "cpuUsage", -1)[1].id).toBe("b");
});
test("valid warning takes precedence over missing, paused CPU does not", () => {
  const alerts: Alert[] = [];
  observe(alerts, row(78), base.config);
  expect(
    inventory({
      ...base,
      alerts,
      metrics: [normalize(row(78), { diskUsage: null }, time)],
    })[0].health,
  ).toBe("warning");
  expect(inventory({ ...base, alerts, metrics: [row(null)] })[0].health).toBe(
    "unavailable",
  );
});

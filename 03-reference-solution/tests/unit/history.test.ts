import { test, expect } from "vitest";
import {
  parseUTC,
  preset,
  select,
  rate,
  type History,
} from "../../src/domain/service/history";
const t = "2020-01-01T01:00:00.000Z",
  end = Date.parse(t);
const data: History = { initialTime: t, services: [], metrics: [], alerts: [] };
test("exact half-up and zero", () => {
  expect(rate({ requestCount: 32, failureCount: 1 })).toBe("3.13%");
  expect(rate({ requestCount: 0, failureCount: 0 })).toBeNull();
});
test("custom UTC with strict calendar, grid and order", () => {
  expect(parseUTC("2020-01-01T01:00")).toBe(end);
  for (const s of ["", "2020-02-30T00:00", "2020-01-01T01:03"])
    expect(() => parseUTC(s)).toThrow();
  expect(() => select(data, { start: end, end, service: "" })).toThrow();
});
test("open start, closed end, gaps and concurrent service aggregation", () => {
  const sample = (minutes: number, n: number, f: number, id = "a") => ({
    serviceId: id,
    timestamp: new Date(end - minutes * 60000).toISOString(),
    requestCount: n,
    failureCount: f,
  });
  const metrics = [
    sample(60, 50, 50),
    sample(10, 2, 1),
    sample(0, 90, 0),
    sample(0, 8, 0, "b"),
  ];
  const v = select({ ...data, metrics }, preset(t, 1));
  expect(v.total).toEqual({ requestCount: 100, failureCount: 1 });
  expect(rate(v.total)).toBe("1.00%");
  expect(v.buckets).toHaveLength(12);
  expect(v.buckets.at(-2)?.counts).toBeNull();
  expect(v.buckets.at(-1)?.counts?.requestCount).toBe(98);
  expect(
    select({ ...data, metrics }, preset(t, 1, "a")).total.requestCount,
  ).toBe(92);
});
test("idle sample differs from an absent window", () => {
  const v = select(
    {
      ...data,
      metrics: [
        { serviceId: "a", timestamp: t, requestCount: 0, failureCount: 0 },
      ],
    },
    preset(t, 1),
  );
  expect(v.empty).toBe(false);
  expect(rate(v.total)).toBeNull();
  expect(select(data, preset(t, 1)).empty).toBe(true);
});
test("incident order and window boundaries", () => {
  const alerts = ["z", "a", "d", "c"].map((id, i) => ({
    id,
    title: id,
    description: id,
    serviceId: "a",
    severity: "warning" as const,
    occurredAt: new Date(end - [0, 0, 60, 5][i] * 60000).toISOString(),
  }));
  expect(
    select({ ...data, alerts }, preset(t, 1)).alerts.map((x) => x.id),
  ).toEqual(["a", "z", "c"]);
});

import { test, expect } from "vitest";
import { historyStore } from "../../src/application/service/store";
import { preset, type History } from "../../src/domain/service/history";
const t = "2020-01-02T12:00:00.000Z";
const data: History = {
  initialTime: t,
  services: [],
  metrics: [{ timestamp: t, serviceId: "b", requestCount: 4, failureCount: 1 }],
  alerts: [
    {
      id: "evt",
      title: "title",
      serviceId: "b",
      description: "text",
      severity: "critical",
      occurredAt: t,
    },
  ],
};
test("single update filters all components and closes orphan detail", async () => {
  const s = historyStore(async () => data);
  await s.load();
  s.inspect("evt");
  let calls = 0;
  s.use.subscribe(() => calls++);
  s.apply(preset(t, 1, "a"));
  const { view, detail } = s.use.getState();
  expect(calls).toBe(1);
  expect(view?.total.requestCount).toBe(0);
  expect(view?.buckets.every((b) => b.counts === null)).toBe(true);
  expect(view?.alerts).toEqual([]);
  expect(detail).toBeUndefined();
  expect(() => s.apply({ start: 1, end: 0, service: "" })).toThrow();
  expect(s.use.getState().view).toBe(view);
});
test("ignore superseded failure, retry valid snapshot", async () => {
  let reject!: (e: Error) => void;
  let calls = 0;
  const s = historyStore(() =>
    ++calls === 1 ? new Promise((_, r) => (reject = r)) : Promise.resolve(data),
  );
  const old = s.load();
  await s.load();
  reject(Error("slow"));
  await old;
  expect(s.use.getState().error).toBe("");
  expect(s.use.getState().view?.total.requestCount).toBe(4);
});

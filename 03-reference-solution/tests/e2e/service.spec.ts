import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
for (const width of [375, 1280])
  test("history linkage " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 900 });
    await p.goto("/");
    await expect(
      p.getByRole("heading", { name: "服务故障回溯" }),
    ).toBeVisible();
    await expect(p.locator("canvas")).toBeVisible();
    await p.getByLabel("服务", { exact: true }).selectOption("ledger");
    await button(p, "6 小时").click();
    const cards = p.locator(".serviceStats strong");
    expect(
      await cards.evaluateAll(
        (nodes) =>
          new Set(nodes.map((n) => n.getBoundingClientRect().top)).size,
      ),
    ).toBe(1);
    const counts = await cards.allTextContents();
    await p.locator("canvas").hover({ position: { x: 130, y: 59 } });
    await expect(p.locator(".bucket")).toContainText("UTC");
    await button(p, "数据表").click();
    const rows = await p
      .locator(".bucket tbody tr")
      .evaluateAll((rs) =>
        rs.map((r) => Array.from(r.querySelectorAll("td"), (d) => d.innerText)),
      );
    expect(rows).toHaveLength(72);
    for (const i of [0, 1])
      expect(rows.reduce((sum, r) => sum + Number(r[i + 1]), 0)).toBe(
        Number(counts[i]),
      );
    await button(p, "显示图表").click();
    await expect(p.locator("canvas")).toBeVisible();
    await button(p, "1 小时").click();
    await button(p, "数据表").click();
    await expect(p.locator(".bucket tbody tr")).toHaveCount(12);
    await button(p, "24 小时").click();
    const first = button(p, "查看详情").first();
    await first.click();
    await expect(p.getByRole("region", { name: "告警详情" })).toContainText(
      "ledger",
    );
    await p.keyboard.press("Escape");
    await expect(first).toBeFocused();
    await first.click();
    await p.getByLabel("服务", { exact: true }).selectOption("gateway");
    await expect(p.locator("aside")).toHaveCount(0);
    await button(p, "自定义").click();
    const prev = await cards.allTextContents();
    await p.getByLabel("开始 UTC").fill("2026-12-29T01:01");
    await button(p, "应用窗口").click();
    await expect(p.getByRole("alert")).toBeVisible();
    expect(await cards.allTextContents()).toEqual(prev);
    await p.getByLabel("开始 UTC").fill("2026-12-29T01:00");
    await p.getByLabel("结束 UTC").fill("2026-12-29T01:05");
    await button(p, "应用窗口").click();
    await expect(p.getByRole("status")).toContainText("暂无数据");
    await expect(cards).toHaveText(["0", "0", "N/A"]);
    await button(p, "清除筛选").click();
    await expect(p.getByLabel("服务", { exact: true })).toHaveValue("");
    await expect(button(p, "24 小时")).toHaveAttribute("aria-pressed", "true");
    for (const name of [
      "运维总览",
      "性能监控",
      "服务器管理",
      "告警中心",
      "服务回溯",
    ]) {
      await button(p, name).click();
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  });
test("zero request sample discovered from input and device independence", async ({
  page: p,
}) => {
  await p.goto("/");
  const input = await (
    await p.request.get("/service-data/service-metrics.json")
  ).json();
  const idle = input.find(
    (x: { requestCount: number }) => x.requestCount === 0,
  );
  await p.getByLabel("服务", { exact: true }).selectOption(idle.serviceId);
  await button(p, "自定义").click();
  await p
    .getByLabel("开始 UTC")
    .fill(
      new Date(Date.parse(idle.timestamp) - 300000).toISOString().slice(0, 16),
    );
  await p.getByLabel("结束 UTC").fill(idle.timestamp.slice(0, 16));
  await button(p, "应用窗口").click();
  await expect(p.getByRole("status")).toContainText("零请求");
  await button(p, "运维总览").click();
  await button(p, "执行场景").click();
  await button(p, "服务回溯").click();
  await expect(p.getByRole("status")).toContainText("零请求");
  await expect(p.locator(".serviceStats strong").last()).toHaveText("N/A");
});
test("bad service hash is local, retry restores data", async ({ page: p }) => {
  await p.route("**/service-metrics.json", (r) => r.fulfill({ body: "[]" }));
  await p.goto("/");
  await expect(p.getByRole("alert")).toContainText("校验失败");
  await expect(p.locator(".serviceStats")).toHaveCount(0);
  await button(p, "运维总览").click();
  await expect(p.locator("canvas")).toBeVisible();
  await p.unroute("**/service-metrics.json");
  await button(p, "服务回溯").click();
  await button(p, "重试").click();
  await expect(p.locator(".serviceStats")).toBeVisible();
});
test("device failure cannot block default service page", async ({
  page: p,
}) => {
  await p.route("**/servers.json", (r) => r.abort());
  await p.goto("/");
  await expect(p.locator(".serviceStats")).toBeVisible();
  await button(p, "运维总览").click();
  await expect(button(p, "重试")).toBeVisible();
  await button(p, "服务回溯").click();
  await expect(p.locator("canvas")).toBeVisible();
});

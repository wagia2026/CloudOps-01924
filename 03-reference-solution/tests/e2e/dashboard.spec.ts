import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function scenario(p: Page, id: string) {
  await p.getByLabel("模拟场景").selectOption(id);
  await button(p, "执行场景").click();
}
test("alert lifecycle, persistence, missing, repeat and reset", async ({
  page: p,
}) => {
  await p.goto("/");await button(p,"运维总览").click();
  await scenario(p, "S01");
  await scenario(p, "S02");
  await button(p, "告警中心").click();
  await p.getByLabel("设备", { exact: true }).selectOption("db-node-01");
  const item = p.locator("article").first();
  await expect(item).toContainText("预警");
  await item.getByText("确认告警").click();
  await expect(item).toContainText("已确认");
  await scenario(p, "S03");
  await expect(item).toContainText("待确认");
  await expect(item).toContainText("升级");
  await scenario(p, "S06");
  await expect(item).toContainText("未恢复");
  await scenario(p, "S07");
  await expect(item).toContainText("已恢复");
  await scenario(p, "S02");
  await expect(p.locator("article")).toHaveCount(2);
  await p.reload();
  await button(p, "服务器管理").click();
  await p.getByLabel("搜索服务器").fill("DB-NODE-01");
  await expect(p.locator("tbody tr")).toHaveCount(1);
  await expect(p.locator("tbody")).toContainText("80.0%");
  await button(p, "系统重置").click();
  await expect(p.locator("tbody")).toContainText("正常");
});
test("offline, invalid, stale, loading failure and retry", async ({
  page: p,
}) => {
  await p.goto("/?test");await button(p,"运维总览").click();
  await scenario(p, "S05");
  await scenario(p, "S04");
  await expect(p.getByRole("status")).toContainText("请先");
  await scenario(p, "S07");
  await scenario(p, "S08");
  await button(p, "db-node-01").first().click();
  await expect(p.getByRole("dialog")).toContainText("无效");
  await p.keyboard.press("Escape");
  await expect(button(p, "db-node-01").first()).toBeFocused();
  await scenario(p, "S09");
  await expect(p.getByRole("alert")).toContainText("快照过期");
  await button(p, "重试").click();
  await expect(p.getByRole("alert")).toHaveCount(0);
  await scenario(p, "S11");
  await expect(p.locator("tbody").first()).toContainText("过期");
  await scenario(p, "S07");
  await scenario(p, "S04");
  await button(p, "db-node-01").first().click();
  await expect(p.getByRole("dialog")).toContainText("97.0%");
});
test("bad bytes, retry, local chart fallback", async ({ page: p }) => {
  await p.route("**/metrics.json", (r) => r.fulfill({ body: "[]" }));
  await p.goto("/");await button(p,"运维总览").click();
  await expect(p.getByText(/完整性校验失败/)).toBeVisible();
  await p.unroute("**/metrics.json");
  await p.evaluate(() => {
    window.ResizeObserver = class {
      constructor() {
        throw Error("chart");
      }
    } as unknown as typeof ResizeObserver;
  });
  await button(p, "重试").click();
  await expect(p.getByText("重试图表")).toBeVisible();
  await expect(p.locator(".chart table")).toBeVisible();
});
for (const width of [768, 1280, 1440])
  test("layout " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 900 });
    await p.goto("/");await button(p,"运维总览").click();
    await expect(p.locator("canvas").first()).toBeVisible();
    for (const name of ["运维总览", "服务器管理", "告警中心", "性能监控"]) {
      await button(p, name).click();
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await button(p, "24 小时").click();
    await p.getByLabel("类型", { exact: true }).selectOption("web");
    await p.getByLabel("设备", { exact: true }).selectOption("db-node-01");
    await expect(p.getByText("暂无匹配设备")).toBeVisible();
    await button(p, "清除筛选").click();
    await expect(p.locator("canvas").first()).toBeVisible();
  });
test("last good snapshot, filter, sort, persist acknowledgment and reset", async ({
  page: p,
}) => {
  await p.goto("/");await button(p,"运维总览").click();
  await scenario(p, "S02");
  await button(p, "告警中心").click();
  await p.getByLabel("设备", { exact: true }).selectOption("db-node-01");
  await button(p, "确认告警").click();
  await p.route("**/servers.json", (r) => r.abort());
  await button(p, "刷新数据").click();
  await expect(p.getByRole("alert")).toContainText("已保留");
  await expect(p.locator("article")).toContainText("已确认");
  await p.unroute("**/servers.json");
  await button(p, "重试").click();
  await expect(p.getByRole("alert")).toHaveCount(0);
  await p.reload();
  await button(p, "告警中心").click();
  await p.getByLabel("设备", { exact: true }).selectOption("db-node-01");
  await expect(p.locator("article")).toContainText("已确认");
  await button(p, "服务器管理").click();
  await p.getByLabel("类型", { exact: true }).selectOption("db");
  await p.getByLabel("健康", { exact: true }).selectOption("warning");
  await expect(p.locator("tbody")).toContainText("db-node-01");
  await button(p, "清除筛选").click();
  await p.getByRole("button", { name: /CPU ↕/ }).click();
  await expect(p.locator("tbody tr").last()).toContainText("离线");
  await button(p, "系统重置").click();
  await p.reload();
  await button(p, "服务器管理").click();
  await p.getByLabel("搜索服务器").fill("db-node-01");
  await expect(p.locator("tbody")).toContainText("正常");
});

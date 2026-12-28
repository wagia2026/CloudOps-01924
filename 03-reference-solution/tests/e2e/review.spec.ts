import { test, expect } from "@playwright/test";
for (const width of [375, 1280])
  test(
    "R09 left rail and public reconciliation " + width,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height: 900 });
      await p.goto("/");
      const nav = p.getByRole("navigation", { name: "主导航" });
      await expect(nav.getByRole("button")).toHaveCount(5);
      const source: {
        serviceId: string;
        occurredAt: string;
        id: string;
        title: string;
      }[] = await (
        await p.request.get("/service-data/service-alerts.json")
      ).json();
      const end = Date.parse(
        (
          await (
            await p.request.get("/service-data/service-manifest.json")
          ).json()
        ).initialTime,
      );
      const cards = p.locator(".serviceStats strong");
      await expect(cards).toHaveText(["20000", "170", "0.85%"]);
      for (const service of ["gateway", "ledger", "queue"]) {
        await p.getByLabel("服务", { exact: true }).selectOption(service);
        if (service === "ledger")
          await expect(cards).toHaveText(["2500", "55", "2.20%"]);
        for (const hours of [24, 6, 1]) {
          await p
            .getByRole("button", { name: hours + " 小时", exact: true })
            .click();
          await p.getByRole("button", { name: "数据表", exact: true }).click();
          const rows = await p
            .locator(".bucket tbody tr")
            .evaluateAll((rs) =>
              rs.map((r) =>
                Array.from(r.querySelectorAll("td"), (d) => d.textContent),
              ),
            );
          expect(rows.length).toBe(hours * 12);
          const n = rows.reduce((sum, r) => sum + Number(r[1]), 0),
            f = rows.reduce((sum, r) => sum + Number(r[2]), 0);
          await expect(cards).toHaveText([
            String(n),
            String(f),
            n
              ? (Math.floor((20000 * f + n) / (2 * n)) / 100).toFixed(2) + "%"
              : "N/A",
          ]);
          const selected = await p.locator(".query option:checked").innerText();
          const events = await p.locator(".incidents tbody tr").all();
          const filtered = source
            .filter(
              (a) =>
                a.serviceId === service &&
                Date.parse(a.occurredAt) > end - hours * 3600000 &&
                Date.parse(a.occurredAt) <= end,
            )
            .sort(
              (a, b) =>
                Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
                (a.id < b.id ? -1 : 1),
            );
          expect(events.length).toBe(filtered.length);
          for (const [index, row] of events.entries()) {
            expect(await row.locator("button").getAttribute("id")).toBe(
              "detail-" + filtered[index].id,
            );
            await expect(row).toContainText(filtered[index].title);
          }
          for (const r of events)
            await expect(r.locator("td").first()).toHaveText(selected);
          await p
            .getByRole("button", { name: "显示图表", exact: true })
            .click();
        }
        await p.getByRole("button", { name: "清除筛选" }).click();
      }
      for (const btn of await nav.getByRole("button").all()) {
        await btn.focus();
        await p.keyboard.press("Enter");
        await expect(btn).toHaveAttribute("aria-pressed", "true");
        await expect(p.locator("main h1")).toBeVisible();
        expect(
          await p.evaluate(
            () =>
              document.querySelector("nav")!.getBoundingClientRect().right <=
              document.querySelector("main")!.getBoundingClientRect().left,
          ),
        ).toBeTruthy();
        expect(
          await p.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
    },
  );

import { useEffect, useRef, useState } from "react";
import { ec } from "../../shared/plot";
import { Icon } from "../../shared/Icon";
import { rate, type Snapshot } from "../../domain/service/history";
export const stamp = (s: string) => s.slice(0, 16).replace("T", " ");
export function Trends({ view }: { view: Snapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  const [table, toggle] = useState(false),
    [failed, fail] = useState(false);
  const { buckets } = view;
  useEffect(() => {
    if (!ref.current || table || failed) return;
    let chart: ec.ECharts | undefined, observer: ResizeObserver | undefined;
    try {
      const el = ref.current,
        css = getComputedStyle(el),
        color = (k: string) => css.getPropertyValue("--" + k).trim();
      chart = ec.init(el);
      const labels = ["请求量 · 次", "失败量 · 次", "错误率 · %"];
      const colors = ["accent", "warn", "aux"].map(color);
      const grid = labels.map((_, i) => ({
        top: 28 + 110 * i,
        height: 66,
        left: 46,
        right: 26,
      }));
      const axisLabel = { color: color("muted"), fontSize: 11 };
      chart.setOption({
        animation: false,
        grid,
        color: colors,
        title: labels.map((text, i) => ({
          text,
          top: 110 * i,
          left: 0,
          textStyle: { fontSize: 12, color: colors[i], fontWeight: 500 },
        })),
        axisPointer: { link: [{ xAxisIndex: "all" }] },
        tooltip: {
          trigger: "axis",
          confine: true,
          transitionDuration: 0,
          backgroundColor: color("panel"),
          borderColor: color("edge"),
          textStyle: { color: color("ink") },
          formatter: (items: { dataIndex: number }[]) => {
            const b = buckets[items[0]?.dataIndex];
            if (!b) return "";
            const c = b.counts;
            return (
              stamp(b.time) +
              " UTC<br/>" +
              (c
                ? "请求量　" +
                  c.requestCount +
                  " 次<br/>失败量　" +
                  c.failureCount +
                  " 次<br/>错误率　" +
                  (rate(c) ?? "N/A")
                : "缺失")
            );
          },
        },
        xAxis: grid.map((_, i) => ({
          gridIndex: i,
          type: "category",
          boundaryGap: false,
          data: buckets.map((b) => stamp(b.time)),
          axisTick: { show: false },
          axisLabel: {
            ...axisLabel,
            show: i === 2,
            hideOverlap: true,
            showMaxLabel: true,
            formatter: (t: string) => t.slice(-5),
          },
        })),
        yAxis: grid.map((_, i) => ({
          gridIndex: i,
          type: "value",
          min: 0,
          splitNumber: 2,
          minInterval: i === 2 ? 0.01 : 1,
          axisLabel,
          splitLine: { lineStyle: { color: color("edge"), type: "dashed" } },
        })),
        series: labels.map((name, i) => ({
          name,
          type: "line",
          xAxisIndex: i,
          yAxisIndex: i,
          connectNulls: false,
          showAllSymbol: true,
          symbol: "circle",
          symbolSize: (_: unknown, p: { dataIndex: number }) =>
            buckets.length < 15 ||
            !buckets[p.dataIndex - 1]?.counts ||
            !buckets[p.dataIndex + 1]?.counts
              ? 5
              : 0,
          data: buckets.map(({ counts: c }) =>
            !c
              ? null
              : i === 0
                ? c.requestCount
                : i === 1
                  ? c.failureCount
                  : c.requestCount
                    ? (100 * c.failureCount) / c.requestCount
                    : null,
          ),
          lineStyle: { width: 2 },
          areaStyle: {
            opacity: 1,
            color: new ec.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: colors[i] + "38" },
              { offset: 1, color: colors[i] + "0e" },
            ]),
          },
        })),
      });
      observer = new ResizeObserver(() => {
        try {
          chart?.resize();
        } catch {
          fail(true);
        }
      });
      observer.observe(el);
    } catch {
      fail(true);
    }
    return () => {
      observer?.disconnect();
      chart?.dispose();
    };
  }, [view, table, failed, buckets]);
  return (
    <section className="trends">
      <div className="row between">
        <h2>
          服务趋势 <small>每 5 分钟 · UTC</small>
        </h2>
        <button className="link" onClick={() => toggle(!table)}>
          <Icon n={table ? 1 : 13} />
          {table ? "显示图表" : "数据表"}
        </button>
      </div>
      {failed && (
        <p role="alert">
          图表不可用{" "}
          <button
            onClick={() => {
              toggle(false);
              fail(false);
            }}
          >
            重试图表
          </button>
        </p>
      )}
      {table || failed ? (
        <div key="table" className="scroll bucket">
          <table>
            <thead>
              <tr>
                <th>桶结束 UTC</th>
                <th>请求量</th>
                <th>失败量</th>
                <th>错误率</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map(({ time, counts: c }) => (
                <tr key={time}>
                  <td>{stamp(time)}</td>
                  <td>{c?.requestCount ?? "缺失"}</td>
                  <td>{c?.failureCount ?? "缺失"}</td>
                  <td>{c ? (rate(c) ?? "N/A") : "缺失"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          key="plot"
          ref={ref}
          className="bucket"
          role="img"
          aria-label="每五分钟请求量、失败量及错误率"
        />
      )}
    </section>
  );
}

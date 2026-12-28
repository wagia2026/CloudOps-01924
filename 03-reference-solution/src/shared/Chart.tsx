import { Icon } from "../shared/Icon";
import { useEffect, useRef, useState } from "react";
import { ec } from "./plot";
import type { Trend } from "../domain/select";
import { date, fmt, label, unit } from "./text";
export function Chart({ lines }: { lines: Trend[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, fail] = useState(false),
    [table, toggle] = useState(false);
  const empty = lines.every((l) => l.points.every((x) => x === null));
  useEffect(() => {
    if (failed || empty || table) return;
    let chart: ec.ECharts | undefined, observer: ResizeObserver | undefined;
    try {
      chart = ec.init(ref.current!);
      const css = getComputedStyle(ref.current!);
      const token = (name: string) => css.getPropertyValue("--" + name).trim();
      const colors = lines.map((l) =>
        token(["memoryUsage", "networkOut"].includes(l.key) ? "aux" : "accent"),
      );
      chart.setOption({
        animation: false,
        color: colors,
        grid: {
          top: lines.length > 1 ? 42 : 20,
          bottom: 30,
          left: 46,
          right: 26,
        },
        legend: {
          show: lines.length > 1,
          top: 0,
          left: 32,
          textStyle: { color: token("ink") },
        },
        tooltip: {
          trigger: "axis",
          transitionDuration: matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? 0
            : 0.18,
          confine: true,
          backgroundColor: token("panel"),
          borderColor: token("edge"),
          textStyle: { color: token("ink") },
          axisPointer: { lineStyle: { color: token("muted"), type: "dashed" } },
          valueFormatter: (v: number | null) =>
            typeof v === "number" && Number.isFinite(v)
              ? fmt(v, unit(lines[0].key))
              : "暂无数据",
        },
        xAxis: {
          type: "category",
          boundaryGap: false,
          data: lines[0].times.map(date),
          axisLabel: {
            color: token("muted"),
            formatter: (t: string) => t.slice(6, 11),
            hideOverlap: true,
            showMaxLabel: true,
            showMinLabel: true,
          },
        },
        yAxis: {
          type: "value",
          min: 0,
          max: unit(lines[0].key) === "%" ? 100 : undefined,
          splitLine: { lineStyle: { color: token("edge"), type: "dashed" } },
          axisLabel: { color: token("muted") },
        },
        series: lines.map((l, i) => ({
          name: label(l.key),
          type: "line",
          data: l.points,
          connectNulls: false,
          showSymbol: true,
          symbol: i ? "diamond" : "circle",
          symbolSize: (v: number, p: { dataIndex: number }) =>
            l.points[p.dataIndex - 1] == null ||
            l.points[p.dataIndex + 1] == null
              ? 5
              : 0,
          lineStyle: { width: 2.3, type: i ? "dashed" : "solid" },
          areaStyle: {
            color: new ec.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: colors[i] + "38" },
              { offset: 1, color: colors[i] + "0e" },
            ]),
            opacity: 1,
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
      observer.observe(ref.current!);
    } catch {
      fail(true);
    }
    return () => {
      observer?.disconnect();
      chart?.dispose();
    };
  }, [lines, failed, empty, table]);
  if (empty) return <p className="blank">暂无数据</p>;
  return (
    <>
      <div
        hidden={failed || table}
        ref={ref}
        className="chart"
        role="img"
        aria-label={lines.map((l) => label(l.key)).join("、") + "趋势"}
      />
      {failed && (
        <p role="alert">
          图表加载失败 <button onClick={() => fail(false)}>重试图表</button>
        </p>
      )}
      {(table || failed) && (
        <div className="scroll chart">
          <table>
            <thead>
              <tr>
                <th>UTC</th>
                {lines.map((l) => (
                  <th key={l.key}>{label(l.key)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines[0].times.map((t, i) => (
                <tr key={t}>
                  <td>{date(t)}</td>
                  {lines.map((l) => (
                    <td key={l.key}>{fmt(l.points[i], unit(l.key))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button className="link swap" onClick={() => toggle(!table)}>
        <Icon n={table ? 1 : 13} />
        {table ? "显示图表" : "数据表"}
      </button>
    </>
  );
}

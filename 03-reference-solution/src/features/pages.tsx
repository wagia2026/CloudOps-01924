import { Icon } from "../shared/Icon";
import { useEffect, useRef, useState } from "react";
import { fields, type State } from "../domain/model";
import { series, summary, type Device } from "../domain/select";
import { Chart } from "../shared/Chart";
import { date, fmt, label, unit } from "../shared/text";
import { Pick, Servers, Alerts, Reading, Tag, type Links } from "./tables";
type Props = { data: State; devices: Device[]; links: Links };
function Window({
  data,
  h,
  set,
}: {
  data: State;
  h: number;
  set: (n: number) => void;
}) {
  return (
    <div className="row range">
      {data.config.windowsHours.map((x) => (
        <button key={x} aria-pressed={h === x} onClick={() => set(x)}>
          {x} 小时
        </button>
      ))}
    </div>
  );
}
function Distribution({
  title,
  labels,
  counts,
}: {
  title: string;
  labels: string[];
  counts: number[];
}) {
  const total = counts.reduce((s, n) => s + n, 0);
  return (
    <div>
      <h2>{title}</h2>
      {!total ? (
        "暂无数据"
      ) : (
        <>
          {labels.length === 4 ? (
            <div className="donut">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                {counts.map((n, i) => (
                  <circle
                    key={i}
                    className={labels[i]}
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    pathLength="100"
                    strokeDasharray={(100 * n) / total + " 100"}
                    strokeDashoffset={
                      (-100 * counts.slice(0, i).reduce((a, b) => a + b, 0)) /
                      total
                    }
                  />
                ))}
              </svg>
              <b>
                {total}
                <small>设备</small>
              </b>
            </div>
          ) : (
            <div className="bar">
              {counts.map((n, i) => (
                <span
                  key={i}
                  className={labels[i]}
                  style={{ width: (100 * n) / total + "%" }}
                />
              ))}
            </div>
          )}
          <div className="row">
            {counts.map((n, i) => (
              <span key={i} className={labels[i]}>
                <em>
                  {i === 2 && labels[i] === "stale"
                    ? "未知/过期"
                    : label(labels[i])}
                </em>
                <b>{n}</b>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function Overview({ data, devices, links }: Props) {
  const [h, set] = useState(6);
  const k = summary(data, devices);
  return (
    <>
      <div className="stats">
        {["设备总数", "在线设备", "在线率", "平均 CPU", "待确认告警"].map(
          (x, i) => (
            <section key={x}>
              <span>
                <Icon n={[2, 9, 10, 11, 3][i]} />
                {x}
              </span>
              <strong>
                {[k.count, k.online, fmt(k.rate), fmt(k.cpu), k.pending][i]}
              </strong>
            </section>
          ),
        )}
      </div>
      <div className="split">
        <section>
          <div className="row between">
            <h2>
              资源使用趋势 <small>%</small>
            </h2>
            <Window data={data} h={h} set={set} />
          </div>
          <Chart
            lines={series(
              data,
              devices.map((d) => d.id),
              h,
            ).slice(0, 2)}
          />
        </section>
        <section className="distribution">
          <Distribution
            title="连接分布"
            labels={["online", "offline", "stale"]}
            counts={k.connections}
          />
          <Distribution
            title="健康分布"
            labels={["normal", "warning", "critical", "unavailable"]}
            counts={k.health}
          />
        </section>
      </div>
      <div className="split">
        <Servers devices={devices} open={links.open} />
        <Alerts
          events={k.recent}
          links={links}
          devices={devices}
          mode="recent"
        />
      </div>
    </>
  );
}
export function Performance({
  data,
  devices,
}: {
  data: State;
  devices: Device[];
}) {
  const [h, set] = useState(6),
    [type, T] = useState(""),
    [zone, Z] = useState(""),
    [id, D] = useState("");
  const ids = devices
    .filter(
      (d) =>
        (!type || type === d.type) &&
        (!zone || zone === d.zone) &&
        (!id || id === d.id),
    )
    .map((d) => d.id);
  return (
    <>
      <section className="row filters">
        <Window data={data} h={h} set={set} />
        <Pick
          title="类型"
          options={devices.map((d) => d.type)}
          value={type}
          set={T}
        />
        <Pick
          title="区域"
          options={devices.map((d) => d.zone)}
          value={zone}
          set={Z}
        />
        <Pick
          title="设备"
          options={devices.map((d) => d.id)}
          value={id}
          set={D}
        />
        <button
          onClick={() => {
            T("");
            Z("");
            D("");
          }}
        >
          清除筛选
        </button>
        <small>{ids.length} 台</small>
      </section>
      {!ids.length ? (
        <p className="blank">暂无匹配设备</p>
      ) : (
        <div className="pair">
          {series(data, ids, h).map((l) => (
            <section key={l.key}>
              <h2>
                {label(l.key)} <small>{unit(l.key)}</small>
              </h2>
              <p>
                时段平均 {fmt(l.avg, unit(l.key))}　覆盖率 {fmt(l.coverage)}
              </p>
              <Chart lines={[l]} />
            </section>
          ))}
          <LoadGrid
            data={data}
            devices={devices.filter((d) => ids.includes(d.id))}
            hours={h}
          />
        </div>
      )}
    </>
  );
}
export function Detail({
  data,
  devices,
  links,
  d,
  close,
}: Props & { d: Device; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!,
      prior = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus();
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label="服务器详情">
      <div className="row between">
        <h2>
          {d.name} · {d.id}
        </h2>
        <button onClick={close}>关闭</button>
      </div>
      <p>
        {label(d.type)} · {d.zone} · {d.os} · {d.vcpu} vCPU · 内存 {d.memoryGiB}{" "}
        GiB · 磁盘 {d.diskGiB} GiB
      </p>
      <div className="row">
        连接 <Tag v={d.connection} /> 健康 <Tag v={d.health} />{" "}
        <small>
          最近采样{" "}
          {d.r
            ? date(d.r.timestamp) + " UTC · " + label(d.r.connection)
            : "未知"}
        </small>
      </div>
      <section>
        {fields.map((k) => (
          <article className="row between" key={k}>
            {label(k)}
            <Reading d={d} k={k} />
            <small>采样质量 · {d.r ? label(d.r.quality[k]) : "未知"}</small>
          </article>
        ))}
      </section>
      <Alerts mode="detail" events={d.events} devices={devices} links={links} />
      <Performance data={data} devices={[d]} />
    </dialog>
  );
}

// Keep the same selector and sampling grid as the line charts.
function LoadGrid({
  data,
  devices,
  hours,
}: {
  data: State;
  devices: Device[];
  hours: number;
}) {
  const rows = devices.map((d) => ({
    d,
    trend: series(data, [d.id], hours)[0],
  }));
  const times = rows[0].trend.times;
  return (
    <section className="loadgrid">
      <h2>
        CPU 负载分布 <small>%</small>
      </h2>
      <p>
        低 <span className="scale" /> 高　斜纹表示无有效值
      </p>
      <div className="matrix">
        <div className="strip">
          <small>类型 / 区域</small>
          <small className="row between">
            {date(times[0]).slice(6, 11)}
            <span>UTC</span>
            {date(times.at(-1)!).slice(6, 11)}
          </small>
          <small>当前</small>
        </div>
        {rows.map(({ d, trend }) => {
          const current = d.value("cpuUsage");
          return (
            <div className="strip" key={d.id}>
              <small title={d.name}>
                {d.id} · {d.zone}
              </small>
              <div className="cells">
                {trend.points.map((x, i) => {
                  const text =
                    d.id + " · " + date(times[i]) + " UTC · " + fmt(x);
                  return (
                    <i
                      key={times[i]}
                      title={text}
                      aria-label={text}
                      className={x === null ? "gap" : ""}
                      style={
                        x === null
                          ? {}
                          : {
                              background:
                                "color-mix(in srgb,var(--aux) " +
                                x +
                                "%,#233855)",
                            }
                      }
                    />
                  );
                })}
              </div>
              <span className="reading">
                <i>
                  {current !== null && <b style={{ width: current + "%" }} />}
                </i>
                {current === null ? "—" : fmt(current)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

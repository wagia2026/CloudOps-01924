import { useState } from "react";
import {
  fields,
  type Alert,
  type Field,
  resources,
  type Resource,
} from "../domain/model";
import { sortDevices, type Device } from "../domain/select";
import { date, label, fmt, unit } from "../shared/text";
export type Links = { open: (id: string) => void; ack: (id: string) => void };
export function Tag({ v }: { v: string }) {
  return <span className={"tag " + v}>{label(v)}</span>;
}
export function Pick({
  title,
  options,
  value,
  set,
}: {
  title: string;
  options: string[];
  value: string;
  set: (x: string) => void;
}) {
  return (
    <select
      aria-label={title}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">全部{title}</option>
      {[...new Set(options)].map((x) => (
        <option key={x} value={x}>
          {label(x)}
        </option>
      ))}
    </select>
  );
}
export function Reading({ d, k }: { d: Device; k: Field }) {
  const x = d.value(k);
  return x === null ? (
    <span className="muted">
      {label(d.connection === "online" ? d.r!.quality[k] : d.connection)}
    </span>
  ) : (
    <span className="reading">
      {fmt(x, unit(k))}
      {unit(k) === "%" && (
        <i>
          <b style={{ width: x + "%" }} />
        </i>
      )}
    </span>
  );
}
export function Servers({
  devices,
  open,
  manage = false,
}: {
  devices: Device[];
  open: Links["open"];
  manage?: boolean;
}) {
  const [q, Q] = useState(""),
    [type, T] = useState(""),
    [zone, Z] = useState(""),
    [link, L] = useState(""),
    [health, H] = useState("");
  const [sort, S] = useState<Field>(),
    [dir, D] = useState(1);
  const rows = devices.filter(
    (d) =>
      (d.id + " " + d.name).toLowerCase().includes(q.trim().toLowerCase()) &&
      (!type || type === d.type) &&
      (!zone || zone === d.zone) &&
      (!link || link === d.connection) &&
      (!health || health === d.health),
  );
  return (
    <section className="machines">
      <h2>
        服务器列表 <small>{rows.length} 台</small>
      </h2>
      {manage && (
        <div className="row filters">
          <input
            aria-label="搜索服务器"
            placeholder="搜索名称或 ID"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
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
            title="连接"
            options={["online", "offline", "unknown", "stale"]}
            value={link}
            set={L}
          />
          <Pick
            title="健康"
            options={["normal", "warning", "critical", "unavailable"]}
            value={health}
            set={H}
          />
          <button
            onClick={() => {
              Q("");
              T("");
              Z("");
              L("");
              H("");
              S(undefined);
            }}
          >
            清除筛选
          </button>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>名称 / ID</th>
              <th>类型</th>
              <th>区域</th>
              <th>连接</th>
              <th>健康</th>
              {fields.slice(0, 3).map((k) => (
                <th key={k}>
                  <button
                    className="link"
                    onClick={() => {
                      D(sort === k ? -dir : 1);
                      S(k);
                    }}
                  >
                    {label(k)} {sort === k ? (dir === 1 ? "↑" : "↓") : "↕"}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(sort ? sortDevices(rows, sort, dir) : rows).map((d) => (
              <tr key={d.id}>
                <td>
                  <button className="link" onClick={() => open(d.id)}>
                    {d.name}
                  </button>
                  <small className="block">{d.id}</small>
                </td>
                <td>{label(d.type)}</td>
                <td>{d.zone}</td>
                <td>
                  <Tag v={d.connection} />
                </td>
                <td>
                  <Tag v={d.health} />
                </td>
                {fields.slice(0, 3).map((k) => (
                  <td key={k}>
                    <Reading d={d} k={k} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="blank">暂无匹配设备</p>}
    </section>
  );
}
export function Alerts({
  events,
  devices,
  links,
  mode = "full",
}: {
  events: Alert[];
  devices: Device[];
  links: Links;
  mode?: "full" | "recent" | "detail";
}) {
  const [sev, S] = useState(""),
    [kind, K] = useState(""),
    [device, D] = useState(""),
    [status, A] = useState("");
  const rows = events
    .filter(
      (e) =>
        (!sev || sev === e.severity) &&
        (!kind || kind === e.kind) &&
        (!device || device === e.serverId) &&
        (!status || status === e.status),
    )
    .sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) || (a.id < b.id ? -1 : 1),
    );
  return (
    <section className={"events " + mode}>
      <h2>
        {mode === "recent"
          ? "最近告警"
          : mode === "detail"
            ? "关联告警"
            : "告警事件"}{" "}
        <small>{rows.length} 条</small>
      </h2>
      {mode === "full" && (
        <div className="row filters">
          <Pick
            title="等级"
            options={["warning", "critical"]}
            value={sev}
            set={S}
          />
          <Pick
            title="告警类型"
            options={["cpu", "memory", "disk", "connection"]}
            value={kind}
            set={K}
          />
          <Pick
            title="设备"
            options={devices.map((d) => d.id)}
            value={device}
            set={D}
          />
          <Pick
            title="状态"
            options={["pending", "acknowledged", "recovered"]}
            value={status}
            set={A}
          />
          <button
            onClick={() => {
              S("");
              K("");
              D("");
              A("");
            }}
          >
            清除筛选
          </button>
        </div>
      )}
      {rows.map((e) => {
        const d = devices.find((x) => x.id === e.serverId);
        const paused =
          e.status !== "recovered" &&
          e.kind !== "connection" &&
          d?.value(resources[e.kind as Resource]) === null;
        const value = (x: number | string) =>
          typeof x === "number" ? fmt(x) : label(x);
        return (
          <article key={e.id} className={"event " + e.status}>
            <div className="row">
              <Tag v={e.severity} />
              <b>{label(e.kind)}</b>
              {mode !== "detail" ? (
                <button className="link" onClick={() => links.open(e.serverId)}>
                  {e.serverId}
                </button>
              ) : null}
              <Tag v={e.status} />
              <small title="更新时间 UTC">{date(e.updatedAt)}</small>
              {e.status === "pending" && (
                <button onClick={() => links.ack(e.id)}>确认告警</button>
              )}
            </div>
            {paused && <p className="warning">未恢复，当前数据不可用</p>}
            {mode !== "recent" && (
              <>
                <p>
                  {e.id} · 触发 {date(e.startedAt)} · 触发值{" "}
                  {value(e.triggerValue)} · 最后观察 {date(e.lastObservedAt)}{" "}
                  {value(e.lastValue)}
                </p>
                <div className="row history">
                  {e.transitions.map((a, i) => (
                    <small key={i}>
                      {date(a.timestamp)} {label(a.type)}（{label(a.severity)}）
                    </small>
                  ))}
                </div>
              </>
            )}
          </article>
        );
      })}
      {!rows.length && <p className="blank">暂无告警</p>}
    </section>
  );
}

import { useRef, useState } from "react";
import type { ServiceStore } from "../../application/service/store";
import { rate, preset, parseUTC } from "../../domain/service/history";
import { Icon } from "../../shared/Icon";
import { Trends, stamp } from "./Trends";
const iso = (n: number) => new Date(n).toISOString().slice(0, 16);
export function ServicePage({ store }: { store: ServiceStore }) {
  const { data, view, busy, error, detail } = store.use();
  const saved = view?.filter;
  const [edit, E] = useState(
      !!saved &&
        !!data &&
        (saved.end !== Date.parse(data.initialTime) ||
          ![1, 6, 24].includes((saved.end - saved.start) / 3600000)),
    ),
    [start, S] = useState(saved ? iso(saved.start) : ""),
    [end, T] = useState(saved ? iso(saved.end) : ""),
    [invalid, I] = useState("");
  const origin = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLElement>(null);
  if (!view || !data)
    return (
      <main>
        <h1>服务故障回溯</h1>
        {busy ? (
          <section role="status">正在校验服务历史…</section>
        ) : (
          <section role="alert">
            服务数据加载失败 · {error}
            <button onClick={store.load}>重试</button>
          </section>
        )}
      </main>
    );
  const f = view.filter,
    c = view.total;
  const name = (id: string) => data.services.find((s) => s.id === id)?.name;
  const chosen = view.alerts.find((a) => a.id === detail);
  const clear = () => {
    store.apply(preset(data.initialTime, 24));
    I("");
    E(false);
  };
  const close = () => {
    store.inspect();
    if (origin.current?.isConnected) origin.current.focus();
    else document.getElementById("detail-" + detail)?.focus();
  };
  return (
    <main className="service">
      <div className="row between title">
        <div>
          <h1>服务故障回溯</h1>
          <small>
            <Icon n={8} />
            历史快照 · 截至 {stamp(data.initialTime)} UTC
          </small>
        </div>
        <small>采样间隔 5 分钟</small>
      </div>
      <section className="query">
        <div className="row">
          <label>
            服务
            <select
              aria-label="服务"
              value={f.service}
              onChange={(e) => store.apply({ ...f, service: e.target.value })}
            >
              <option value="">全部服务</option>
              {data.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="range">
            {[1, 6, 24].map((h) => (
              <button
                key={h}
                aria-pressed={
                  !edit &&
                  f.end === Date.parse(data.initialTime) &&
                  f.end - f.start === h * 3600000
                }
                onClick={() => {
                  store.apply(preset(data.initialTime, h, f.service));
                  E(false);
                  I("");
                }}
              >
                {h} 小时
              </button>
            ))}
            <button
              aria-pressed={edit}
              onClick={() => {
                S(iso(f.start));
                T(iso(f.end));
                E(true);
                I("");
              }}
            >
              自定义
            </button>
          </div>
          <small>
            生效窗口　({stamp(iso(f.start))}, {stamp(iso(f.end))}] UTC
          </small>
          <button className="link" onClick={clear}>
            <Icon n={5} />
            清除筛选
          </button>
        </div>
        {edit && (
          <form
            className="row"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              try {
                store.apply({
                  ...f,
                  start: parseUTC(start),
                  end: parseUTC(end),
                });
                I("");
              } catch (e) {
                I((e as Error).message + "，已保留上一有效窗口");
              }
            }}
          >
            <label>
              开始 UTC
              <input
                type="datetime-local"
                step="300"
                value={start}
                onChange={(e) => S(e.target.value)}
              />
            </label>
            <label>
              结束 UTC
              <input
                type="datetime-local"
                step="300"
                value={end}
                onChange={(e) => T(e.target.value)}
              />
            </label>
            <button className="primary">应用窗口</button>
            <small>不含开始，含结束</small>
          </form>
        )}
        {invalid && <p role="alert">{invalid}</p>}
      </section>
      <div className="stats serviceStats">
        {["请求总量", "失败次数", "错误率"].map((title, i) => (
          <section key={title}>
            <span>
              <Icon n={[1, 12, 10][i]} />
              {title}
            </span>
            <strong>
              {[c.requestCount, c.failureCount, rate(c) ?? "N/A"][i]}
            </strong>
          </section>
        ))}
      </div>
      {view.empty ? (
        <section className="blank" role="status">
          暂无数据 · 所选服务在此窗口内没有采样{" "}
          <button onClick={clear}>恢复全部 24 小时</button>
        </section>
      ) : (
        <>
          {!c.requestCount && (
            <p role="status">窗口内有采样，零请求，错误率为 N/A。</p>
          )}
          {(f.start < Date.parse(data.initialTime) - 86400000 ||
            f.end > Date.parse(data.initialTime)) && (
            <small>
              所选窗口超出记录范围，趋势只展示与历史快照重叠的时段。
            </small>
          )}
          <Trends view={view} />
          <section className="incidents">
            <h2>
              历史告警 <small>{view.alerts.length} 条</small>
            </h2>
            {chosen && (
              <aside
                ref={panel}
                tabIndex={-1}
                role="region"
                aria-label="告警详情"
                onKeyDown={(e) => {
                  if (e.key === "Escape") close();
                }}
              >
                <div className="row between">
                  <h2>{chosen.title}</h2>
                  <button onClick={close}>关闭详情</button>
                </div>
                <p>
                  {chosen.id} · {chosen.serviceId} · {chosen.occurredAt} ·{" "}
                  {chosen.severity}
                </p>
                {chosen.description}
              </aside>
            )}
            {!view.alerts.length ? (
              <p className="blank">暂无告警</p>
            ) : (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>服务</th>
                      <th>发生时间 UTC</th>
                      <th>等级</th>
                      <th>标题</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.alerts.map((a) => (
                      <tr key={a.id} aria-selected={a.id === detail}>
                        <td>{name(a.serviceId)}</td>
                        <td>{stamp(a.occurredAt)}</td>
                        <td>
                          <span className={"tag " + a.severity}>
                            {a.severity === "critical" ? "严重" : "预警"}
                          </span>
                        </td>
                        <td>{a.title}</td>
                        <td>
                          <button
                            id={"detail-" + a.id}
                            className="link"
                            onClick={(e) => {
                              origin.current = e.currentTarget;
                              store.inspect(a.id);
                              requestAnimationFrame(() =>
                                panel.current?.focus(),
                              );
                            }}
                          >
                            查看详情
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

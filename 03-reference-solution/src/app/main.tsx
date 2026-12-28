import { historyStore } from "../application/service/store";
import { loadServices } from "../infrastructure/service/load";
import { ServicePage } from "../features/service/Page";
import { Icon } from "../shared/Icon";
import { Component, useMemo, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { makeStore } from "../application/store";
import { inventory } from "../domain/select";
import { load } from "../infrastructure/load";
import { Overview, Performance, Detail } from "../features/pages";
import { Alerts, Servers } from "../features/tables";
import "./theme.css";
import "./service.css";
const store = makeStore(load, () => localStorage);
const pages = ["运维总览", "性能监控", "服务器管理", "告警中心"];
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section role="alert">
        局部显示失败{" "}
        <button onClick={() => this.setState({ failed: false })}>重试</button>
      </section>
    ) : (
      this.props.children
    );
  }
}
const history = historyStore(loadServices);
function Root() {
  const [page, P] = useState(-1);
  return (
    <>
      {" "}
      <header>
        <div className="row brand">
          <svg
            width="34"
            height="34"
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M2 17h6l4-10 6 18 5-12 3 4h5" />
          </svg>
          CloudOps
        </div>
        <nav aria-label="主导航">
          <button aria-pressed={page === -1} onClick={() => P(-1)}>
            <Icon n={8} />
            服务回溯
          </button>
          {pages.map((x, i) => (
            <button key={x} aria-pressed={page === i} onClick={() => P(i)}>
              <Icon n={i} />
              {x}
            </button>
          ))}
        </nav>
        <span className="env">模拟环境</span>
      </header>
      <Boundary key={page === -1 ? "history" : "devices"}>
        {page === -1 ? (
          <ServicePage store={history} />
        ) : (
          <Dashboard page={page} />
        )}
      </Boundary>
    </>
  );
}
function Dashboard({ page }: { page: number }) {
  const data = store.use((s) => s.data),
    busy = store.use((s) => s.busy),
    error = store.use((s) => s.error),
    last = store.use((s) => s.last),
    note = store.use((s) => s.note),
    storage = store.use((s) => s.storage);
  const [detail, open] = useState(""),
    [scenario, choose] = useState("S02");
  const devices = useMemo(() => (data ? inventory(data) : []), [data]);
  const d = devices.find((x) => x.id === detail);
  const links = {
    open,
    ack: (alertId: string) =>
      store.dispatch({ commandId: crypto.randomUUID(), type: "ack", alertId }),
  };
  const run = (scenarioId: string) =>
    store.dispatch({
      commandId: crypto.randomUUID(),
      type: "applyScenario",
      scenarioId,
    });
  if (!data)
    return (
      <main>
        <section role="status">
          {error ? (
            <>
              {error} <button onClick={store.refresh}>重试</button>
            </>
          ) : (
            "正在校验数据与告警历史…"
          )}
        </section>
      </main>
    );
  const props = { data, devices, links };
  const target = devices.find((x) => x.id === "db-node-01");
  return (
    <>
      <main>
        <div className="row between title">
          <div>
            <h1>{page === 0 ? "运维监控总览" : pages[page]}</h1>
            <small>
              <Icon n={8} /> 模拟时间　
              {data.time.replace("T", " ").slice(0, -1)} UTC
            </small>
          </div>
          <div className="row">
            <small>
              最近成功加载 {last.replace("T", " ").slice(0, -1)} UTC
            </small>
            <button disabled={busy} onClick={store.refresh}>
              <Icon n={4} />
              {busy ? "加载中…" : "刷新数据"}
            </button>
          </div>
        </div>
        <section className="row tools">
          <b>
            <Icon n={7} />
            场景模拟
          </b>
          <button className="link" onClick={() => open(target!.id)}>
            {target?.id}
          </button>
          <select
            aria-label="模拟场景"
            value={scenario}
            onChange={(e) => choose(e.target.value)}
          >
            {data.scenarios
              .filter(
                (x) =>
                  x.id !== "S11" ||
                  new URLSearchParams(location.search).has("test"),
              )
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.id}　{x.label.replace("模拟 · ", "")}
                </option>
              ))}
          </select>
          <button className="primary" onClick={() => run(scenario)}>
            <Icon n={6} />
            执行场景
          </button>
          <button onClick={() => run("S10")}>
            <Icon n={5} />
            系统重置
          </button>
          <small role="status">
            {note || "采样间隔 " + data.config.samplingMinutes + " 分钟"}
          </small>
        </section>
        {storage && <p role="alert">{storage}</p>}
        {error && (
          <p role="alert">
            快照过期 · {error}，已保留上次数据{" "}
            <button onClick={store.refresh}>重试</button>
          </p>
        )}
        <Boundary key={page}>
          {page === 0 ? (
            <Overview {...props} />
          ) : page === 1 ? (
            <Performance {...props} />
          ) : page === 2 ? (
            <Servers devices={devices} open={open} manage />
          ) : (
            <Alerts events={data.alerts} devices={devices} links={links} />
          )}
        </Boundary>
        {d && (
          <Boundary>
            <Detail {...props} d={d} close={() => open("")} />
          </Boundary>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <Root />
  </Boundary>,
);
void history.load();
void store.refresh();


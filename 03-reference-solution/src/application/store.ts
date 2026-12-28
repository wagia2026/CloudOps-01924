import { create } from "zustand";
import { z } from "zod";
import type { State } from "../domain/model";
import { apply, type Command, type Op } from "./commands";
const base = {
  commandId: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  timestamp: z.iso.datetime({ precision: 0 }),
};
const schema = z.strictObject({
  schemaVersion: z.literal("2.0"),
  datasetVersion: z.string(),
  rulesVersion: z.string(),
  operations: z.array(
    z.union([
      z.strictObject({
        ...base,
        type: z.literal("applyScenario"),
        scenarioId: z.string(),
      }),
      z.strictObject({ ...base, type: z.literal("ack"), alertId: z.string() }),
    ]),
  ),
});
type View = {
  data?: State;
  busy: boolean;
  error: string;
  note: string;
  storage: string;
  last: string;
  version: number;
};
export function makeStore(
  provider: () => Promise<State>,
  storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">,
) {
  const use = create<View>(() => ({
    busy: false,
    error: "",
    note: "",
    storage: "",
    last: "",
    version: 0,
  }));
  let original: State | undefined,
    log: Op[] = [],
    ticket = 0;
  const seen = new Set<string>();
  const key = (s: State) =>
    "cloudops:" + s.datasetVersion + ":" + s.config.rulesVersion;
  const pack = (s: State, operations: Op[]) => ({
    schemaVersion: "2.0",
    datasetVersion: s.datasetVersion,
    rulesVersion: s.config.rulesVersion,
    operations,
  });
  const warning = "存储不可用，操作可能无法跨刷新保存";
  async function refresh() {
    const request = ++ticket,
      version = use.getState().version;
    use.setState({ busy: true, note: "" });
    try {
      const baseline = await provider();
      if (ticket !== request || use.getState().version !== version) return;
      let data = baseline,
        note = "",
        message = "",
        ops = log;
      if (!original) {
        try {
          const raw = storage().getItem(key(data));
          if (raw !== null) {
            try {
              const saved = schema.parse(JSON.parse(raw));
              if (
                saved.datasetVersion !== data.datasetVersion ||
                saved.rulesVersion !== data.config.rulesVersion
              )
                throw Error();
              ops = saved.operations;
            } catch {
              note = "日志损坏或不兼容，已恢复基线";
              storage().removeItem(key(data));
            }
          }
        } catch {
          message = warning;
        }
      }
      try {
        const ids = new Set<string>();
        for (const op of ops) {
          if (ids.has(op.commandId)) throw Error();
          ids.add(op.commandId);
          const next = apply(data, op);
          if (next === data || next.time !== op.timestamp) throw Error();
          data = next;
        }
        ids.forEach((id) => seen.add(id));
      } catch {
        data = baseline;
        ops = [];
        note = "操作重放失败，已恢复基线";
        try {
          storage().removeItem(key(data));
        } catch {
          message = warning;
        }
      }
      original = baseline;
      log = ops;
      use.setState({
        data,
        busy: false,
        error: "",
        note,
        storage: message || use.getState().storage,
        last: new Date().toISOString().slice(0, 19) + "Z",
        version: version + 1,
      });
    } catch (e) {
      if (request === ticket)
        use.setState({
          busy: false,
          error: e instanceof Error ? e.message : "加载失败",
        });
    }
  }
  function dispatch(c: Command) {
    const { data, version } = use.getState();
    if (!data || !original || seen.has(c.commandId)) return;
    const sc =
      c.type === "applyScenario"
        ? data.scenarios.find((x) => x.id === c.scenarioId)
        : undefined;
    if (sc?.operation === "failLoad") {
      ticket++;
      seen.add(c.commandId);
      use.setState({ busy: false, error: "模拟加载失败", note: "" });
      return;
    }
    try {
      const reset = sc?.operation === "reset";
      const next = reset ? original : apply(data, c);
      if (!reset && next === data) {
        seen.add(c.commandId);
        return;
      }
      const ops = reset ? [] : [...log, { ...c, timestamp: next.time }];
      let message = "";
      try {
        if (reset) storage().removeItem(key(next));
        else storage().setItem(key(next), JSON.stringify(pack(next, ops)));
      } catch {
        message = warning;
      }
      ticket++;
      seen.add(c.commandId);
      log = ops;
      use.setState({
        data: next,
        busy: false,
        version: version + 1,
        storage: message,
        note: reset
          ? "已恢复初始基线"
          : sc?.id === "S08"
            ? "INVALID_FIELD db-node-01 " + next.time + " CPU 已隔离为无效值"
            : sc
              ? sc.label + " 已应用"
              : "告警已确认",
      });
    } catch (e) {
      use.setState({ note: e instanceof Error ? e.message : "操作失败" });
    }
  }
  return { use, refresh, dispatch };
}
export type Store = ReturnType<typeof makeStore>;

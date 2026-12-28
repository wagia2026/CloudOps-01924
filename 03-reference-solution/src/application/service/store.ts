import { create } from "zustand";
import {
  preset,
  select,
  type Filter,
  type History,
  type Snapshot,
} from "../../domain/service/history";
type View = {
  data?: History;
  view?: Snapshot;
  error: string;
  busy: boolean;
  detail?: string;
};
export function historyStore(provider: () => Promise<History>) {
  const use = create<View>(() => ({ busy: true, error: "" }));
  let ticket = 0;
  async function load() {
    const n = ++ticket;
    use.setState({
      busy: true,
      error: "",
      data: undefined,
      view: undefined,
      detail: undefined,
    });
    try {
      const data = await provider();
      if (n === ticket)
        use.setState({
          data,
          view: select(data, preset(data.initialTime, 24)),
          busy: false,
        });
    } catch (e) {
      if (n === ticket)
        use.setState({
          busy: false,
          error: e instanceof Error ? e.message : "无法读取服务数据",
        });
    }
  }
  function apply(f: Filter) {
    const { data, detail } = use.getState();
    if (!data) return;
    const view = select(data, f);
    use.setState({
      view,
      detail: view.alerts.some((a) => a.id === detail) ? detail : undefined,
    });
  }
  return {
    use,
    load,
    apply,
    inspect: (detail?: string) => use.setState({ detail }),
  };
}
export type ServiceStore = ReturnType<typeof historyStore>;

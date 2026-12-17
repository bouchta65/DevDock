import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  initial,
  workspace,
  type Workspace,
  type Snapshot,
} from "../../shared/schema";
import { api, message } from "./api";
type Update = (current: Workspace) => Workspace;
const Context = createContext<{
  db: Workspace;
  save: (update: Update) => Promise<boolean>;
  notify: (s: string) => void;
} | null>(null);
export const useWorkspace = () => useContext(Context)!;
export function Provider({ children }: { children: ReactNode }) {
  const [db, set] = useState<Workspace>(),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const revision = useRef(0),
    current = useRef<Workspace>(initial()),
    queue = useRef(Promise.resolve());
  useEffect(() => {
    async function boot() {
      const snapshot = await api<Snapshot>({ action: "load" });
      let value = snapshot.data;
      revision.current = snapshot.revision;
      if (!value) {
        const legacy = localStorage.getItem("dock");
        value = legacy ? workspace.parse(JSON.parse(legacy)) : initial();
        revision.current = await api<number>({
          action: "save",
          revision: revision.current,
          data: value,
        });
        if (legacy) notify("Imported your previous workspace into SQLite.");
      }
      current.current = value;
      set(value);
    }
    boot().catch((e) => fail(message(e)));
  }, []);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(""), 5500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  async function save(update: Update) {
    let ok = false;
    queue.current = queue.current
      .then(async () => {
        const next = workspace.parse(update(current.current));
        revision.current = await api<number>({
          action: "save",
          revision: revision.current,
          data: next,
        });
        current.current = next;
        set(next);
        ok = true;
      })
      .catch((e) => notify(message(e)));
    await queue.current;
    return ok;
  }
  if (!db)
    return (
      <main>
        {error || "Opening workspace…"}{" "}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  return (
    <Context.Provider value={{ db, save, notify }}>
      {children}
      {notice && (
        <button role="status" className="toast" onClick={() => notify("")}>
          {notice}
        </button>
      )}
    </Context.Provider>
  );
}

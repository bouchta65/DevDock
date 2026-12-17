import { DatabaseSync } from "node:sqlite";
import { workspace, type Workspace, type Snapshot } from "../shared/schema.ts";
export function createStore(file: string) {
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT); INSERT OR IGNORE INTO workspace VALUES(1,0,NULL)",
  );
  const read = db.prepare("SELECT revision,data FROM workspace WHERE id=1");
  const update = db.prepare(
    "UPDATE workspace SET revision=revision+1,data=? WHERE id=1 AND revision=?",
  );
  return {
    load(): Snapshot {
      const row = read.get()!;
      return {
        revision: Number(row.revision),
        data: row.data ? workspace.parse(JSON.parse(String(row.data))) : null,
      };
    },
    save(revision: number, data: Workspace) {
      const value = JSON.stringify(workspace.parse(data));
      if (Buffer.byteLength(value) > 7500000)
        throw Error("Workspace exceeds 7.5 MB. Export and reduce its size.");
      if (!update.run(value, revision).changes)
        throw Error("Another window saved changes. Reload before editing.");
      return revision + 1;
    },
    close: () => db.close(),
  };
}

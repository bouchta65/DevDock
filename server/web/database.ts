import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import type { Workspace } from "../../shared/schema.ts";
type Query = (
  sql: string,
  params?: unknown[],
) => Promise<Record<string, unknown>[]>;
type Work<T> = (query: Query) => Promise<T>;
export async function connect(url?: string, directory?: string) {
  const schema = await readFile(new URL("./001.sql", import.meta.url), "utf8");
  if (url) {
    const pool = new Pool({
      connectionString: url,
      max: 10,
      connectionTimeoutMillis: 8000,
    });
    pool.on("error", () => console.error("Database connection lost"));
    await pool.query(schema);
    return {
      close: () => pool.end(),
      async transaction<T>(work: Work<T>) {
        const c = await pool.connect();
        try {
          await c.query("BEGIN");
          const result = await work(
            async (sql, p) => (await c.query(sql, p)).rows,
          );
          await c.query("COMMIT");
          return result;
        } catch (e) {
          await c.query("ROLLBACK");
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(directory);
  await db.exec(schema);
  return {
    close: () => db.close(),
    transaction: <T>(work: Work<T>) =>
      db.transaction((t) =>
        work(
          async (sql, p) =>
            (await t.query<Record<string, unknown>>(sql, p)).rows,
        ),
      ),
  };
}
const groups = ["projects", "notes", "tasks", "snippets"] as const;
export async function load(q: Query, id: string) {
  const [row] = await q(
    "SELECT revision,preferences FROM accounts WHERE id=$1 FOR SHARE",
    [id],
  );
  const data = row.preferences as Workspace;
  for (const group of groups)
    data[group] = (await q(
      'SELECT name,body,done,description AS "desc",link AS folder,false AS resume FROM ' +
        group +
        " WHERE account_id=$1 ORDER BY position",
      [id],
    )) as Workspace[typeof group];
  return { revision: row.revision, data };
}
export async function save(
  q: Query,
  id: string,
  revision: number,
  data: Workspace,
) {
  const { projects, notes, tasks, snippets, ...prefs } = data;
  const result = await q(
    "UPDATE accounts SET preferences=$1,revision=revision+1 WHERE id=$2 AND revision=$3 RETURNING revision",
    [JSON.stringify(prefs), id, revision],
  );
  if (!result.length) return null;
  for (const group of groups) {
    await q("DELETE FROM " + group + " WHERE account_id=$1", [id]);
    await q(
      "INSERT INTO " +
        group +
        " (account_id,position,name,body,done,description,link) SELECT $1,ord-1,item->>'name',item->>'body',(item->>'done')::boolean,item->>'desc',item->>'folder' FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS items(item,ord)",
      [id, JSON.stringify(data[group])],
    );
  }
  return revision + 1;
}

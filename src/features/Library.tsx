import { useState } from "react";
import { Pencil, Copy, ExternalLink, Plus, Star } from "lucide-react";
import { Card, Modal } from "../components/UI";
import { useWorkspace } from "../services/workspace";
import type { Collection, Item } from "../../shared/schema";
export function Library({
  kind,
  home = false,
  query = "",
  more,
}: {
  kind: Collection;
  home?: boolean;
  query?: string;
  more?: () => void;
}) {
  const { db, save, notify } = useWorkspace();
  const [index, edit] = useState<number | null>(null),
    [filter, set] = useState("All"),
    [search, find] = useState(""),
    [error, fail] = useState("");
  const tasks = kind === "tasks",
    projects = kind === "projects",
    snippets = kind === "snippets",
    label = kind.slice(0, -1);
  const active = index === null ? undefined : db[kind][index];
  const items = db[kind]
    .map((o, i) => ({ o, i }))
    .filter(
      ({ o }) =>
        [o.name, o.desc, o.body, o.folder]
          .join(" ")
          .toLowerCase()
          .includes((query || search).toLowerCase()) &&
        (filter === "All" || (filter === "Open" ? !o.done : o.done)),
    );
  if (!tasks) items.sort((a, b) => Number(b.o.done) - Number(a.o.done));
  const done = db[kind].filter((o) => o.done).length;
  const close = () => {
    edit(null);
    fail("");
  };
  async function commit(item?: Item) {
    if (!item && !confirm("Delete this " + label + "?")) return;
    if (
      await save((d) => {
        const rows = [...d[kind]];
        if (!item) rows.splice(index!, 1);
        else if (index === -1) rows.unshift(item);
        else rows[index!] = item;
        return { ...d, [kind]: rows };
      })
    ) {
      close();
      set("All");
      find("");
    } else
      fail(
        "Save failed. Check your fields or reload to get the latest version.",
      );
  }
  return (
    <Card
      title={
        home
          ? tasks
            ? "Today's tasks"
            : "Projects"
          : kind[0].toUpperCase() + kind.slice(1) + " · " + db[kind].length
      }
      action={
        home && db[kind].length ? (
          <button className="link" onClick={more}>
            View all →
          </button>
        ) : (
          <button className="primary" onClick={() => edit(-1)}>
            <Plus /> Add {label}
          </button>
        )
      }
    >
      {!home && !query && (
        <div className="filters">
          <input
            placeholder={"Search " + kind}
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          {(tasks ? ["All", "Open", "Completed"] : ["All", "Starred"]).map(
            (name) => (
              <button
                key={name}
                className={filter === name ? "active" : ""}
                onClick={() => set(name)}
              >
                {name}
              </button>
            ),
          )}
        </div>
      )}
      {tasks && db.tasks.length > 0 && (
        <>
          <small>
            {done} of {db.tasks.length} complete
          </small>
          <progress max={db.tasks.length} value={done} />
        </>
      )}
      {!items.length && (
        <p className="empty">
          {db[kind].length
            ? "No matching entries"
            : "Add your first " + label + " to get started."}
        </p>
      )}
      {items.slice(0, home ? 4 : undefined).map(({ o, i }) => (
        <div className="row" key={i}>
          <button
            aria-label={tasks ? "Toggle completion" : "Toggle star"}
            aria-pressed={o.done}
            className="link"
            onClick={() =>
              save((d) => ({
                ...d,
                [kind]: d[kind].map((item, j) =>
                  j === i ? { ...item, done: !item.done } : item,
                ),
              }))
            }
          >
            {tasks ? (
              o.done ? (
                "☑"
              ) : (
                "☐"
              )
            ) : (
              <Star fill={o.done ? "currentColor" : "none"} />
            )}
          </button>
          <div className="grow">
            {tasks && o.done ? <del>{o.name}</del> : <b>{o.name}</b>}
            <small>{o.desc}</small>
            {!home && o.body && (
              <details open={snippets}>
                <summary>{snippets ? "Code" : "Details"}</summary>
                <pre>{o.body}</pre>
              </details>
            )}
          </div>
          {projects && /^https:\/\//i.test(o.folder) && (
            <a
              href={o.folder}
              title={o.folder}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink />
            </a>
          )}
          {o.body && (
            <button
              title="Copy"
              onClick={() =>
                navigator.clipboard
                  .writeText(o.body)
                  .then(() => notify("Copied"))
                  .catch(() => notify("Clipboard unavailable"))
              }
            >
              <Copy />
            </button>
          )}
          <button title={"Edit " + label} onClick={() => edit(i)}>
            <Pencil />
          </button>
        </div>
      ))}
      {index !== null && (
        <Modal title={(active ? "Edit " : "Add ") + label} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const name = String(f.get("name")).trim(),
                folder = String(f.get("folder") || "").trim();
              if (!name) return fail("Name is required.");
              if (projects && !/^https:\/\//i.test(folder))
                return fail("Enter an HTTPS link.");
              commit({
                name,
                folder,
                body: String(f.get("body")),
                desc: String(f.get("desc")),
                done: !!active?.done,
                resume: false,
              });
            }}
          >
            <input
              required
              name="name"
              placeholder="Name"
              maxLength={200}
              defaultValue={active?.name}
            />
            {projects && (
              <input
                type="url"
                name="folder"
                placeholder="https://github.com/owner/repo"
                required
                maxLength={1024}
                defaultValue={active?.folder}
              />
            )}
            <input
              name="desc"
              maxLength={300}
              placeholder={
                snippets
                  ? "Language and tags"
                  : tasks
                    ? "Priority or milestone"
                    : "Tags or description"
              }
              defaultValue={active?.desc}
            />
            <textarea
              name="body"
              maxLength={250000}
              placeholder={snippets ? "Paste code" : "Details"}
              defaultValue={active?.body}
            />
            {error && <small>{error}</small>}
            <div className="head">
              <button className="primary">Save</button>
              {active && (
                <button type="button" onClick={() => commit()}>
                  Delete
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}

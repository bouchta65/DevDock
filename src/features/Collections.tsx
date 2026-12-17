import { useEffect, useState } from "react";
import {
  Copy,
  ExternalLink,
  GitBranch,
  Play,
  Square,
  Terminal,
  ScrollText,
  Pencil,
  FolderGit2,
} from "lucide-react";
import { type Collection, type Item, type GitInfo } from "../../shared/schema";
import { Card, Modal } from "../components/UI";
import { useWorkspace } from "../services/workspace";
import { api, message } from "../services/api";
const labels = {
  projects: "project",
  notes: "note",
  snippets: "snippet",
  tasks: "task",
};
export function Log({ folder, close }: { folder: string; close: () => void }) {
  const [output, set] = useState({ running: false, log: "Loading…" });
  const { notify, save } = useWorkspace();
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        const result = await api<typeof output>({ action: "log", folder });
        if (active) {
          set(result);
          if (result.running)
            setTimeout(() => {
              if (active) read();
            }, 750);
        }
      } catch (e) {
        notify(message(e));
      }
    }
    read();
    return () => {
      active = false;
    };
  }, [folder]);
  return (
    <Modal title="Run output" close={close}>
      <pre id="log">{output.log}</pre>
      {output.running && (
        <button
          onClick={async () => {
            try {
              await api({ action: "stop", folder });
              await save((d) => ({
                ...d,
                projects: d.projects.map((p) =>
                  p.folder === folder ? { ...p, resume: false } : p,
                ),
              }));
            } catch (e) {
              notify(message(e));
              alert(message(e));
            }
          }}
        >
          Stop process
        </button>
      )}
    </Modal>
  );
}
export function useLaunch() {
  const { save, notify } = useWorkspace();
  const [logs, setLogs] = useState("");
  async function launch(
    item: Item,
    action: "open" | "run" | "terminal" | "restore",
  ) {
    const folder = item.folder;
    try {
      if (!folder) throw Error("Link a project folder in Projects first.");
      if (
        action === "run" &&
        !confirm(
          "Run the dev or start script in " +
            folder +
            "? Only run projects you trust.",
        )
      )
        return;
      let run = action === "run";
      if (action === "restore") {
        await api({ action: "open", folder });
        await api({ action: "terminal", folder });
        if (
          item.resume &&
          confirm("Restart the project script in " + folder + "?")
        ) {
          await api({ action: "run", folder });
          run = true;
        }
      } else await api({ action, folder });
      if (run) setLogs(folder);
      await save((d) => ({
        ...d,
        projects: [
          { ...item, resume: item.resume || run },
          ...d.projects.filter((p) => p.folder !== folder),
        ],
      }));
    } catch (e) {
      notify(message(e));
    }
  }
  return {
    launch,
    show: setLogs,
    dialog: logs ? <Log folder={logs} close={() => setLogs("")} /> : null,
  };
}
function Project({
  item,
  edit,
  compact,
}: {
  item: Item;
  edit: () => void;
  compact: boolean;
}) {
  const { folder, name, desc } = item;
  const [info, set] = useState<GitInfo>({
    branch: "…",
    status: "Checking",
    running: false,
  });
  const { launch, show, dialog } = useLaunch();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const result = await api<GitInfo>({ action: "status", folder });
        if (active) set(result);
      } catch {
        if (active)
          set({
            branch: "—",
            status: folder ? "Missing" : "Demo",
            running: false,
          });
      }
    }
    refresh();
    const id = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [folder]);
  return (
    <div className="row project">
      <FolderGit2 className="folder" />
      <div className="grow">
        <b>{name}</b>
        <small>{desc || folder}</small>
      </div>
      <span className="branch">
        <GitBranch />
        {info.branch}
      </span>
      <span className="status">{info.running ? "Running" : info.status}</span>
      <button onClick={() => (folder ? launch(item, "open") : edit())}>
        <ExternalLink /> {folder ? "Open" : "Link"}
      </button>
      <button
        className="primary"
        title={info.running ? "Show active process" : "Run project"}
        onClick={() =>
          !folder ? edit() : info.running ? show(folder) : launch(item, "run")
        }
      >
        {info.running ? <Square /> : <Play />}
      </button>
      {!compact && (
        <>
          <button title="Terminal" onClick={() => launch(item, "terminal")}>
            <Terminal />
          </button>
          <button title="Logs" onClick={() => show(folder)}>
            <ScrollText />
          </button>
          <button title="Edit project" onClick={edit}>
            <Pencil />
          </button>
        </>
      )}
      {dialog}
    </div>
  );
}
export function Entries({
  kind,
  home = false,
  query = "",
  all,
}: {
  kind: Collection;
  home?: boolean;
  query?: string;
  all?: () => void;
}) {
  const { db, save, notify } = useWorkspace();
  const [index, edit] = useState<number | null>(null),
    [err, setError] = useState("");
  const current = index === null ? undefined : db[kind][index],
    task = kind === "tasks",
    project = kind === "projects",
    label = labels[kind];
  const rows = db[kind]
    .map((item, i) => ({ item, i }))
    .filter(({ item }) =>
      [item.name, item.body, item.desc, item.folder]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .slice(0, home ? (project ? 3 : 4) : undefined);
  const close = () => {
    edit(null);
    setError("");
  };
  async function commit(remove = false, form?: FormData) {
    try {
      const fields = Object.fromEntries(form ?? []) as Record<string, string>;
      if (project && !remove) {
        fields.folder = fields.folder.trim().replace(/^"|"$/g, "");
        if (
          db.projects.some(
            (p, i) =>
              i !== index &&
              p.folder.toLowerCase() === fields.folder.toLowerCase(),
          )
        )
          throw Error("This folder is already linked.");
        await api({ action: "status", folder: fields.folder });
      }
      if (
        project &&
        current?.folder &&
        (remove || current.folder !== fields.folder)
      ) {
        const state = await api<{ running: boolean }>({
          action: "log",
          folder: current.folder,
        }).catch(() => null);
        if (state?.running)
          throw Error("Stop the active process in Logs first.");
      }
      const item = {
        done: false,
        body: "",
        folder: "",
        desc: "",
        name: "",
        ...current,
        ...fields,
        resume: !!current?.resume && fields.folder === current.folder,
      };
      if (!remove && !item.name.trim()) throw Error("Enter a name.");
      if (
        await save((d) => {
          const items = [...d[kind]];
          if (remove) items.splice(index!, 1);
          else if (index === -1) items.unshift(item);
          else items[index!] = item;
          return { ...d, [kind]: items };
        })
      )
        close();
      else
        setError(
          "Save failed. Check input lengths or reload if another window edited this workspace.",
        );
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <Card
      title={
        home
          ? task
            ? "Today's tasks"
            : "Recent projects"
          : kind[0].toUpperCase() + kind.slice(1)
      }
      action={
        <button
          className="link"
          onClick={home && project && rows.length ? all : () => edit(-1)}
        >
          {home && project && rows.length
            ? "View all →"
            : "Add " + label + " ＋"}
        </button>
      }
    >
      {!rows.length && (
        <p className="empty">
          {query
            ? "No matches"
            : project
              ? "Link your first local folder to open it, check Git and launch a script."
              : "Add a " + label + " to get started."}
        </p>
      )}
      {rows.map(({ item, i }) =>
        project ? (
          <Project
            key={item.folder || i}
            item={item}
            edit={() => edit(i)}
            compact={home}
          />
        ) : (
          <div key={i} className="row">
            {task && (
              <input
                type="checkbox"
                aria-label={item.name}
                checked={item.done}
                onChange={() =>
                  save((d) => ({
                    ...d,
                    tasks: d.tasks.map((t, j) =>
                      i === j ? { ...t, done: !t.done } : t,
                    ),
                  }))
                }
              />
            )}
            <div className="grow">
              {item.done ? <del>{item.name}</del> : item.name}
              {!task && <pre>{item.body}</pre>}
            </div>
            {!task && (
              <button
                title="Copy"
                onClick={() =>
                  navigator.clipboard
                    .writeText(item.body)
                    .then(() => notify("Copied"))
                    .catch((e) => notify(message(e)))
                }
              >
                <Copy />
              </button>
            )}
            {!home && (
              <button title={"Edit " + label} onClick={() => edit(i)}>
                <Pencil />
              </button>
            )}
          </div>
        ),
      )}
      {index !== null && (
        <Modal title={(current ? "Edit " : "Add ") + label} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commit(false, new FormData(e.currentTarget));
            }}
          >
            <input
              name="name"
              placeholder="Name"
              maxLength={200}
              defaultValue={current?.name}
              required
            />
            {project ? (
              <>
                <input
                  name="desc"
                  placeholder="Description"
                  maxLength={300}
                  defaultValue={current?.desc}
                />
                <input
                  name="folder"
                  placeholder="Local folder path"
                  defaultValue={current?.folder}
                  required
                />
                <small>
                  Open launches VS Code or Explorer. Run uses the dev or start
                  script from package.json.
                </small>
              </>
            ) : (
              !task && (
                <textarea
                  name="body"
                  placeholder="Content"
                  maxLength={250000}
                  defaultValue={current?.body}
                />
              )
            )}
            {err && <p role="alert">{err}</p>}
            <div className="head">
              <button className="primary">Save</button>
              {current && (
                <button
                  type="button"
                  onClick={() =>
                    confirm("Remove this entry from DevDock?") && commit(true)
                  }
                >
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

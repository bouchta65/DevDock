import { useState, useRef, useEffect } from "react";
import {
  House,
  Folder,
  CheckSquare,
  CodeXml,
  Wrench,
  GitPullRequest,
  NotebookText,
  Settings as Gear,
  Layers,
  LogOut,
} from "lucide-react";
import { useWorkspace } from "./services/workspace";
import { Library } from "./features/Library";
import { Tools } from "./features/Tools";
import { Github } from "./features/Integrations";
import { Timer } from "./features/Timer";
import { Settings } from "./features/Settings";
import { auth } from "./features/Account";
import type { Collection } from "../shared/schema";
const sections = [
  "Dashboard",
  "Projects",
  "Tasks",
  "Snippets",
  "Tools",
  "GitHub",
  "Notes",
  "Settings",
];
const groups: Collection[] = ["projects", "tasks", "snippets", "notes"];
export function Web() {
  const { db, notify } = useWorkspace(),
    [page, set] = useState("Dashboard"),
    [query, search] = useState("");
  const go = (p: string) => {
    set(p);
    search("");
  };
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape" && !document.querySelector("dialog")) search("");
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const home = page === "Dashboard" && !query,
    kind = page.toLowerCase() as Collection;
  return (
    <>
      <aside>
        <div className="brand">
          <Layers />
          DevDock
        </div>
        {[
          House,
          Folder,
          CheckSquare,
          CodeXml,
          Wrench,
          GitPullRequest,
          NotebookText,
          Gear,
        ].map((Icon, i) => (
          <button
            key={i}
            className={page === sections[i] ? "active" : ""}
            onClick={() => go(sections[i])}
          >
            <Icon />
            {sections[i]}
          </button>
        ))}
        <button
          onClick={() =>
            auth("logout").catch(() => notify("Unable to sign out. Retry."))
          }
        >
          <LogOut />
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <h2>{query ? "Search" : page}</h2>
          <input
            ref={input}
            id="search"
            placeholder="Search everything… Ctrl K"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button className="initial" onClick={() => go("Settings")}>
            {db.name[0].toUpperCase()}
          </button>
        </header>
        <div hidden={!home}>
          <h1>Welcome, {db.name}.</h1>
          <div className="hero">
            <h2>{db.tasks.filter((t) => !t.done).length} open tasks</h2>
            <p>
              {db.projects.length} projects · {db.snippets.length} snippets ·{" "}
              {db.sessions} focus sessions
            </p>
            <button className="primary" onClick={() => go("Tasks")}>
              Plan your day →
            </button>
          </div>
          <div className="grid">
            <div className="stack">
              {home && (
                <>
                  <Library kind="projects" home more={() => go("Projects")} />
                  <Tools />
                </>
              )}
            </div>
            <div className="stack">
              {home && <Library kind="tasks" home more={() => go("Tasks")} />}
              <Timer hidden={!home} />
            </div>
          </div>
        </div>
        {!home && (
          <div className="stack content" key={page}>
            {query ? (
              groups.map((g) => <Library key={g} kind={g} query={query} />)
            ) : groups.includes(kind) ? (
              <Library kind={kind} />
            ) : page === "Tools" ? (
              <Tools />
            ) : page === "GitHub" ? (
              <Github />
            ) : (
              <Settings />
            )}
          </div>
        )}
      </main>
    </>
  );
}

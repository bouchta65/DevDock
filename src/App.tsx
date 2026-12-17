import { useEffect, useRef, useState } from "react";
import {
  House,
  Folder,
  CheckSquare,
  CodeXml,
  Wrench,
  GitPullRequest,
  NotebookText,
  Bot,
  Settings as Gear,
  Layers,
  Bell,
  Play,
} from "lucide-react";
import { Entries, useLaunch } from "./features/Collections";
import { Tools } from "./features/Tools";
import { Github, Assistant } from "./features/Integrations";
import { Timer } from "./features/Timer";
import { Settings } from "./features/Settings";
import { useWorkspace } from "./services/workspace";
import type { Collection } from "../shared/schema";
const pages = [
  "Dashboard",
  "Projects",
  "Tasks",
  "Snippets",
  "Tools",
  "GitHub",
  "Notes",
  "Assistant",
  "Settings",
];
const collections: Collection[] = ["projects", "tasks", "snippets", "notes"];
export default function App() {
  const [page, set] = useState("Dashboard"),
    [query, search] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { db } = useWorkspace(),
    { launch, dialog } = useLaunch();
  const go = (name: string) => {
    set(name);
    search("");
  };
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
  const hour = new Date().getHours(),
    project = db.projects.find((p) => p.folder),
    kind = page.toLowerCase() as Collection;
  const home = page === "Dashboard" && !query;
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
          Bot,
          Gear,
        ].map((Icon, i) => (
          <button
            key={i}
            className={page === pages[i] ? "active" : ""}
            onClick={() => go(pages[i])}
          >
            <Icon />
            {pages[i]}
          </button>
        ))}
      </aside>
      <main>
        <header>
          <h2>{query ? "Search" : page}</h2>
          <input
            id="search"
            ref={input}
            placeholder="Search anything…     Ctrl K"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button title="Tasks" className="link" onClick={() => go("Tasks")}>
            <Bell />
            {db.tasks.filter((t) => !t.done).length || ""}
          </button>
          <button
            aria-label="Profile"
            className="avatar"
            onClick={() => go("Settings")}
          />
        </header>
        <div hidden={!home}>
          <h1>
            Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"},{" "}
            {db.name}.
          </h1>
          <div className="hero">
            <h2>Resume Yesterday</h2>
            <p>
              {project
                ? project.name + "　•　Editor + terminal"
                : "Connect your first local project"}
            </p>
            <button
              className="primary"
              onClick={() =>
                project ? launch(project, "restore") : go("Projects")
              }
            >
              <Play /> {project ? "Restore workspace" : "Set up projects"}
            </button>
          </div>
          <div className="grid">
            <div className="stack">
              {home && (
                <>
                  <Entries kind="projects" home all={() => go("Projects")} />
                  <Tools />
                </>
              )}
            </div>
            <div className="stack">
              {home && <Entries kind="tasks" home />}
              <Timer hidden={!home} />
            </div>
          </div>
        </div>
        {!home && (
          <div className="stack content" key={page}>
            {query ? (
              <>
                {collections.map((k) => (
                  <Entries key={k} kind={k} query={query} />
                ))}
                <Tools query={query} />
              </>
            ) : collections.includes(kind) ? (
              <Entries kind={kind} />
            ) : page === "Tools" ? (
              <Tools />
            ) : page === "GitHub" ? (
              <Github />
            ) : page === "Assistant" ? (
              <Assistant />
            ) : (
              <Settings />
            )}
          </div>
        )}
        {dialog}
      </main>
    </>
  );
}

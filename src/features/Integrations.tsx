import { useEffect, useState } from "react";
import { Card } from "../components/UI";
import { useWorkspace } from "../services/workspace";
import { api, message } from "../services/api";
import type { Feed } from "../../shared/schema";
export function Github() {
  const { db, save } = useWorkspace();
  const [repo, set] = useState(db.repo),
    [status, info] = useState(""),
    [feed, update] = useState<Feed>({});
  async function load() {
    info("Loading…");
    update({});
    try {
      const result = await api<Feed>({ action: "github", repo });
      update(result);
      info("");
      if (repo !== db.repo) await save((d) => ({ ...d, repo }));
    } catch (e) {
      info(message(e));
    }
  }
  useEffect(() => {
    if (repo) load();
  }, []);
  return (
    <>
      <Card title="Public repository">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <input
            required
            placeholder="owner/repository"
            value={repo}
            onChange={(e) => set(e.target.value.trim())}
          />
          <button className="primary">Refresh</button>
        </form>
        <small>{status}</small>
        {Object.entries(feed).map(([type, items]) => (
          <div key={type}>
            <h3>{type}</h3>
            {items.map((item) => (
              <a
                className="row"
                key={item.url}
                target="_blank"
                rel="noopener noreferrer"
                href={item.url}
              >
                {item.title} ↗
              </a>
            ))}
            {!items.length && "No recent entries"}
          </div>
        ))}
      </Card>
      <Card title="GitHub shortcuts">
        {["dashboard", "pulls", "issues", "notifications"].map((s) => (
          <a
            className="row"
            key={s}
            href={"https://github.com/" + s}
            rel="noopener noreferrer"
            target="_blank"
          >
            {s} ↗
          </a>
        ))}
      </Card>
    </>
  );
}
export function Assistant() {
  const [models, set] = useState<string[]>([]),
    [answer, show] = useState(""),
    [busy, wait] = useState(false);
  async function refresh() {
    show("Checking Ollama…");
    try {
      const rows = await api<string[]>({ action: "models" });
      set(rows);
      show(rows.length ? "" : "Install an Ollama model first.");
    } catch (e) {
      show(message(e));
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  return (
    <Card
      title="Local assistant"
      action={<button onClick={refresh}>Refresh models</button>}
    >
      <p>Ask a question or paste code. Requests go to Ollama on this PC.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          wait(true);
          show("Thinking…");
          try {
            show(
              await api<string>({
                action: "ai",
                model: String(data.get("model")),
                prompt: String(data.get("prompt")),
              }),
            );
          } catch (error) {
            show(message(error));
          } finally {
            wait(false);
          }
        }}
      >
        <select name="model">
          {models.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <textarea
          placeholder="Ask about code"
          name="prompt"
          maxLength={64000}
          required
        />
        <button disabled={busy || !models.length} className="primary">
          Ask
        </button>
      </form>
      <pre id="answer">{answer}</pre>
    </Card>
  );
}

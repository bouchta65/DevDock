import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../server/store.ts";
import { initial, request, workspace } from "../shared/schema.ts";
import { github, ollama } from "../server/services/integrations.ts";
import { project } from "../server/services/projects.ts";
import { mkdir, writeFile, mkdtemp } from "node:fs/promises";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
test("SQLite rejects stale updates", () => {
  const store = createStore(":memory:");
  assert.equal(store.load().data, null);
  assert.equal(store.save(0, initial()), 1);
  assert.throws(() => store.save(0, initial()), /Another window/);
  assert.deepEqual(store.load().data, initial());
  store.close();
});
test("previous format imports with defaults", () => {
  const data = workspace.parse({
    ...initial(),
    tasks: [{ name: "test" }],
    projects: [{ name: "app", folder: "C:/demo" }],
  });
  assert.equal(data.tasks[0].done, false);
  assert.equal(data.projects[0].resume, false);
});
test("invalid actions and repo paths rejected", () => {
  for (const input of [
    { action: "execute" },
    { action: "github", repo: "owner/.." },
    { action: "github", repo: "other.com/a/b" },
    { action: "ai", prompt: "" },
  ])
    assert.equal(request.safeParse(input).success, false);
});
test("GitHub feed excludes pull requests from issues", async () => {
  const feed = await github("test/demo", async () =>
    Response.json([
      { title: "test", html_url: "https://github.com/test/demo" },
      {
        pull_request: {},
        title: "pr",
        html_url: "https://github.com/test/demo",
      },
    ]),
  );
  assert.equal(feed.issues.length, 1);
});
test("Ollama selects a local model", async () => {
  assert.equal(
    await ollama("hello", undefined, async (url) =>
      Response.json(
        String(url).endsWith("tags")
          ? { models: [{ name: "local" }] }
          : { response: "hi" },
      ),
    ),
    "hi",
  );
});
test("rejects network paths", async () => {
  await assert.rejects(project("//host/share", "status"), /absolute/);
});
test("project starts, logs, rejects duplicate, stops", async () => {
  await mkdir("data", { recursive: true });
  const folder = await mkdtemp(path.resolve("data/test-"));
  await writeFile(
    path.join(folder, "package.json"),
    JSON.stringify({ scripts: { dev: "node main.cjs" } }),
  );
  await writeFile(
    path.join(folder, "main.cjs"),
    "console.log('ready');setTimeout(()=>{},20000)",
  );
  await project(folder, "run");
  try {
    await assert.rejects(project(folder, "run"), /Already/);
    for (let i = 0; i < 40; i++) {
      if (JSON.stringify(await project(folder, "log")).includes("ready")) break;
      await wait(100);
    }
    assert.match(JSON.stringify(await project(folder, "log")), /ready/);
  } finally {
    await project(folder, "stop");
  }
  await wait(500);
  assert.equal(
    ((await project(folder, "log")) as { running: boolean }).running,
    false,
  );
});

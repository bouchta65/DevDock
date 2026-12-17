import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:47334";
const server = spawn(process.execPath, ["server/index.ts"], {
  env: { ...process.env, DEVDOCK_PORT: "47334", DEVDOCK_DATABASE: ":memory:" },
  stdio: "inherit",
});
try {
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await wait(150);
  }
  assert.equal((await fetch(url + "/api", { method: "POST" })).status, 403);
  assert.equal((await fetch(url + "/server/index.ts")).status, 404);
  const profile = path.resolve("data/test-edge-" + process.pid);
  const edge = spawn(
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    [
      "--headless",
      "--no-first-run",
      "--disable-gpu",
      "--user-data-dir=" + profile,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  try {
    const file = path.join(profile, "DevToolsActivePort");
    for (let i = 0; i < 120 && !existsSync(file); i++) await wait(100);
    const port = parseInt(readFileSync(file, "utf8"));
    const browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
      timeout: 10000,
    });
    try {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 930 },
      });
      page.setDefaultTimeout(5000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).first().click();
      await page.goto(url);
      await page.getByText("Resume Yesterday").waitFor();
      for (const kind of ["task", "snippet", "note", "project"]) {
        await click(kind[0].toUpperCase() + kind.slice(1) + "s");
        await click("Add " + kind + " ＋");
        await page
          .getByPlaceholder("Name", { exact: true })
          .fill("Saved " + kind);
        if (kind === "project")
          await page.getByPlaceholder("Local folder path").fill(process.cwd());
        if (["snippet", "note"].includes(kind))
          await page.getByPlaceholder("Content").fill("example");
        await click("Save");
        await page
          .locator(".content")
          .getByText("Saved " + kind)
          .waitFor();
      }
      await page.reload();
      await page.getByText("Saved project", { exact: true }).waitFor();
      await page.getByRole("checkbox").click();
      await page.locator("input:checked").waitFor();
      await page.screenshot({ path: "data/preview.png" });
      await click("Start focus");
      await page.getByText("24:59").waitFor();
      await click("Pause");
      await click("Reset");
      await click("Tools");
      for (const [name, button, value, result] of [
        ["JSON", "Format", '{"x":2}', '"x": 2'],
        ["Base64", "Encode", "hello", "aGVsbG8="],
        ["Regex", "Match", "abc", "b"],
        ["UUID", "Generate", "", "-"],
      ]) {
        await click(name);
        if (value) await page.getByPlaceholder("Input").fill(value);
        if (name === "Regex") await page.getByPlaceholder("Pattern").fill("b");
        await click(button);
        await page.waitForFunction(
          (expected) =>
            document
              .querySelector<HTMLTextAreaElement>("textarea[readonly]")
              ?.value.includes(expected),
          result,
        );
        await click("Close");
      }
      for (const name of ["GitHub", "Assistant", "Settings", "Dashboard"])
        await click(name);
      await page.keyboard.press("Control+k");
      await page.keyboard.type("Saved note");
      await page.getByText("Saved note").waitFor();
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        true,
      );
      assert.deepEqual(errors, []);
      const { app } = await import("../server/web/app.ts");
      const base = "http://127.0.0.1:47411";
      const shared = await app(base);
      try {
        await shared.listen({ host: "127.0.0.1", port: 47411 });
        await page.setViewportSize({ width: 1360, height: 900 });
        await page.goto(base);
        await click("New to DevDock? Create account");
        async function login(button: string) {
          await page.getByPlaceholder("dev_name").fill("demo_user");
          await page
            .getByPlaceholder("At least 12 characters")
            .fill("demo password 123456");
          await click(button);
          await page.getByText("Welcome, demo_user.").waitFor();
        }
        await login("Create account");
        await click("Tasks");
        await click("Add task");
        await page.getByPlaceholder("Name", { exact: true }).fill("Web task");
        await click("Save");
        await page.getByText("Web task").waitFor();
        await click("Sign out");
        await page.getByText("Welcome back").waitFor();
        await login("Sign in");
        await page.getByText("Web task").waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await shared.close();
      }
      console.log("Edge desktop and web passed");
    } finally {
      await browser.close();
    }
  } finally {
    edge.kill();
  }
} finally {
  server.kill();
}

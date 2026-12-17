import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { request } from "../shared/schema.ts";
import { createStore } from "./store.ts";
import { project } from "./services/projects.ts";
import { github, ollama } from "./services/integrations.ts";
const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
process.env.PATH = [root, path.join(root, "tools"), process.env.PATH].join(";");
const dev = process.argv.includes("--dev"),
  port = Number(process.env.DEVDOCK_PORT || (dev ? 47330 : 47329));
const host = "127.0.0.1:" + port,
  origin = "http://" + host,
  token = randomUUID();
await mkdir("data", { recursive: true });
const store = createStore(
  process.env.DEVDOCK_DATABASE ||
    "data/" + (dev ? "development" : "workspace") + ".sqlite",
);
const launch = () => {
  if (process.argv.includes("--app")) {
    const child = spawn(
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      ["--app=" + origin],
      { detached: true, stdio: "ignore" },
    );
    child.on("error", () => console.log("Open " + origin));
    child.unref();
  }
};
const server = http.createServer(async (req, res) => {
  const send = (value: unknown, code = 200) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (req.headers.host !== host) return send("Invalid host", 403);
  const url = req.url || "/";
  try {
    if (url === "/api/session" && req.method === "GET") return send({ token });
    if (url === "/api") {
      if (
        req.method !== "POST" ||
        req.headers.origin !== origin ||
        req.headers["x-devdock"] !== token
      )
        return send("Session expired. Reload DevDock.", 403);
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 8000000) return send("Payload too large", 413);
        chunks.push(part);
      }
      const parsed = request.safeParse(
        JSON.parse(Buffer.concat(chunks).toString()),
      );
      if (!parsed.success)
        return send("Invalid input. Check field lengths and formats.", 400);
      const body = parsed.data;
      switch (body.action) {
        case "load":
          return send(store.load());
        case "save":
          return send(store.save(body.revision, body.data));
        case "github":
          return send(await github(body.repo));
        case "ai":
          return send(await ollama(body.prompt, body.model));
        case "models":
          return send(await ollama());
        default:
          return send(await project(body.folder, body.action));
      }
    }

    if (
      req.method !== "GET" ||
      !/^\/(?:assets\/[a-zA-Z0-9_.-]+\.(?:js|css)|art\.png)?$/.test(url)
    )
      return send("Missing", 404);
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    );
    const file = url === "/" ? "/index.html" : url;
    const bytes = await readFile((dev ? "dev-dist" : "dist") + file);
    res.writeHead(200, {
      "Content-Type": file.endsWith(".html")
        ? "text/html; charset=utf-8"
        : file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".js")
            ? "text/javascript"
            : "image/png",
    });
    res.end(bytes);
  } catch (error) {
    send(error instanceof Error ? error.message : "Operation failed", 400);
  }
});
if (dev) await import("../scripts/build.mjs");
server.on("error", async (error) => {
  if (
    "code" in error &&
    error.code === "EADDRINUSE" &&
    process.argv.includes("--app")
  ) {
    const check = await fetch(origin + "/api/session");
    if ((await check.json()).token) launch();
    else throw error;
  } else throw error;
});
server.listen(port, "127.0.0.1", () => {
  console.log("DevDock " + origin);
  launch();
});

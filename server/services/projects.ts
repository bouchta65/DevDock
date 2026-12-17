import { execFile, spawn, type ChildProcess } from "node:child_process";
import { promisify } from "node:util";
import { realpath, stat, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
const exec = promisify(execFile);
const programs = path.join(process.env.USERPROFILE!, "AppData/Local/Programs");
const editor = [
  path.join(programs, "VS Code Portable/Code.exe"),
  path.join(programs, "Microsoft VS Code/Code.exe"),
  "C:/Program Files/Microsoft VS Code/Code.exe",
].find((p) => existsSync(p));
const system = process.env.SystemRoot!;
type Job = {
  child: ChildProcess;
  log: string;
  running: boolean;
  direct: boolean;
};
const jobs = new Map<string, Job>();
async function directory(folder: string) {
  if (!/^[a-z]:[\\/]/i.test(folder) || folder.includes("\0"))
    throw Error("Enter an absolute local Windows folder path.");
  const cwd = await realpath(folder).catch(() => {
    throw Error("Folder unavailable. Check its path.");
  });
  if (!/^[a-z]:/i.test(cwd) || !(await stat(cwd)).isDirectory())
    throw Error("Select a local directory.");
  return cwd;
}
async function status(cwd: string, running: boolean) {
  const git = async (...args: string[]) =>
    (
      await exec("C:/Program Files/Git/cmd/git.exe", args, {
        cwd,
        timeout: 5000,
        windowsHide: true,
      })
    ).stdout.trim();
  try {
    const branch = (await git("branch", "--show-current")) || "HEAD";
    return {
      branch,
      status: (await git("status", "--porcelain")) ? "Changes" : "Clean",
      running,
    };
  } catch {
    return { branch: "—", status: "Local", running };
  }
}
function start(cwd: string, key: string, scripts: Record<string, string>) {
  if (jobs.get(key)?.running) throw Error("Already running. Open Logs.");
  const script = scripts.dev ? "dev" : "start";
  if (typeof scripts[script] !== "string" || !scripts[script].trim())
    throw Error("Add a dev or start script to package.json.");
  const command = scripts[script].trim(),
    words = command.split(/\s+/);
  const direct =
    /^[a-zA-Z0-9_./:= -]+$/.test(command) &&
    ["node", "vite"].includes(words[0]);
  const argv = !direct
    ? ["--run", script]
    : words[0] === "vite"
      ? [path.join(cwd, "node_modules/vite/bin/vite.js"), ...words.slice(1)]
      : words.slice(1);
  if (direct && words[0] === "vite" && !existsSync(argv[0]))
    throw Error("Install Vite in this project first.");
  const child = spawn(process.execPath, argv, {
    cwd,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const state: Job = {
    running: true,
    direct,
    child,
    log: "Running " + script + "\n",
  };
  jobs.set(key, state);
  const append = (data: unknown) => {
    state.log = (state.log + String(data)).slice(-30000);
  };
  child.stdout.on("data", append);
  child.stderr.on("data", append);
  child.on("error", (e) => {
    append(e.message);
    state.running = false;
  });
  child.on("close", (code) => {
    append(code === null ? "\nStopped" : "\nExited: " + code);
    state.running = false;
  });
  return true;
}
export async function project(folder: string, action: string) {
  const cwd = await directory(folder),
    key = cwd.toLowerCase(),
    job = jobs.get(key);
  if (action === "status") return status(cwd, !!job?.running);
  if (action === "log")
    return {
      running: !!job?.running,
      log: job?.log ?? "No runs this session.",
    };
  if (action === "stop") {
    if (!job?.running || !job.child.pid) throw Error("Already stopped.");
    if (job.direct) {
      if (!job.child.kill()) throw Error("Could not stop process.");
    } else
      await exec(
        path.join(system, "System32/taskkill.exe"),
        ["/PID", String(job.child.pid), "/T", "/F"],
        { windowsHide: true },
      );
    return true;
  }
  if (action === "run") {
    const manifest = await readFile(
      path.join(cwd, "package.json"),
      "utf8",
    ).catch(() => {
      throw Error("Choose a project containing package.json.");
    });
    return start(cwd, key, JSON.parse(manifest).scripts ?? {});
  }
  if (action !== "terminal" && action !== "open")
    throw Error("Unknown operation");
  const terminal = action === "terminal";
  const child = spawn(
    terminal
      ? path.join(system, "System32/cmd.exe")
      : (editor ?? path.join(system, "explorer.exe")),
    terminal ? ["/d", "/k"] : [cwd],
    { cwd, detached: true, stdio: "ignore" },
  );
  await new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("spawn", resolve);
  });
  child.unref();
  return true;
}

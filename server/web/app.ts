import Fastify from "fastify";
import cookie from "@fastify/cookie";
import rate from "@fastify/rate-limit";
import helmet from "@fastify/helmet";
import files from "@fastify/static";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { connect, load, save } from "./database.ts";
import { credentials, digest, secret, passwordHash, matches } from "./auth.ts";
import { request, initial } from "../../shared/schema.ts";
import { github } from "../services/integrations.ts";
export async function app(origin: string, url?: string, dir?: string) {
  const secure = origin.startsWith("https://");
  if (
    new URL(origin).origin !== origin ||
    (!secure && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
  )
    throw Error("Set a canonical HTTPS origin");
  const db = await connect(url, dir);
  const api = Fastify({
    bodyLimit: 8000000,
    trustProxy: process.env.TRUSTED_PROXY || false,
  });
  api.addHook("onClose", async () => db.close());
  await api.register(cookie);
  await api.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        "frame-ancestors": ["'none'"],
        "upgrade-insecure-requests": secure ? [] : null,
      },
    },
  });
  await api.register(rate, { max: 160, timeWindow: "1 minute" });
  const key = secure ? "__Host-devdock" : "devdock_web";
  const opts = {
    path: "/",
    secure,
    httpOnly: true,
    sameSite: "strict" as const,
  };
  api.addHook("onSend", async (req, res, payload) => {
    if (
      res.statusCode >= 400 &&
      typeof payload === "string" &&
      !String(res.getHeader("content-type")).includes("application/json")
    ) {
      res.type("application/json");
      return JSON.stringify(payload);
    }
    return payload;
  });
  api.addHook("onRequest", async (req, res) => {
    res.header("Cache-Control", "no-store");
    if (
      req.headers.host !== new URL(origin).host ||
      (req.method === "POST" &&
        (req.headers.origin !== origin ||
          !req.headers["content-type"]?.startsWith("application/json")))
    )
      return res.code(403).send("Request blocked");
  });
  api.setErrorHandler((e, req, res) => {
    const code = (e as { statusCode?: number }).statusCode || 500;
    res
      .code(code)
      .send(
        code === 429
          ? "Too many requests. Try again shortly."
          : "Unable to process request.",
      );
  });
  api.get("/api/session", async (req) => {
    const hash = digest(req.cookies[key] || "");
    const [row] = await db.transaction((q) =>
      q(
        "SELECT account_id FROM sessions WHERE digest=$1 AND expires_at>now()",
        [hash],
      ),
    );
    return { web: true, token: row ? digest(hash) : "" };
  });
  const limited = {
    bodyLimit: 4096,
    config: { rateLimit: { max: 8, timeWindow: "1 minute" } },
  };
  for (const mode of ["register", "login"]) {
    api.post("/auth/" + mode, limited, async (req, res) => {
      const parsed = credentials.safeParse(req.body);
      if (!parsed.success)
        return res
          .code(400)
          .send(
            "Use a 3–32 character username and a password of 12–128 characters.",
          );
      const { username, password } = parsed.data;
      let id: string;
      if (mode === "register") {
        id = randomUUID();
        const hash = await passwordHash(password);
        const created = await db.transaction((q) =>
          q(
            "INSERT INTO accounts(id,username,password_hash,preferences) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id",
            [
              id,
              username,
              hash,
              JSON.stringify({ ...initial(), name: username }),
            ],
          ),
        );
        if (!created.length)
          return res.code(409).send("Choose another username.");
      } else {
        const [account] = await db.transaction((q) =>
          q("SELECT id,password_hash FROM accounts WHERE username=$1", [
            username,
          ]),
        );
        if (
          !(await matches(
            password,
            account?.password_hash as string | undefined,
          ))
        )
          return res.code(401).send("Invalid username or password.");
        id = String(account.id);
      }
      const token = secret();
      await db.transaction(async (q) => {
        await q("DELETE FROM sessions WHERE expires_at<=now() OR digest=$1", [
          digest(req.cookies[key] || ""),
        ]);
        await q("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')", [
          digest(token),
          id,
        ]);
      });
      res.setCookie(key, token, { ...opts, maxAge: 604800 });
      return { username };
    });
  }
  api.post("/auth/logout", async (req, res) => {
    await db.transaction((q) =>
      q("DELETE FROM sessions WHERE digest=$1", [
        digest(req.cookies[key] || ""),
      ]),
    );
    res.clearCookie(key, opts);
    return true;
  });
  api.post("/api", async (req, res) => {
    const [user] = await db.transaction((q) =>
      q(
        "SELECT account_id FROM sessions WHERE digest=$1 AND expires_at>now()",
        [digest(req.cookies[key] || "")],
      ),
    );
    if (
      !user ||
      req.headers["x-devdock"] !== digest(digest(req.cookies[key] || ""))
    )
      return res.code(401).send("Sign in again.");
    const id = String(user.account_id);
    const parsed = request.safeParse(req.body);
    if (!parsed.success) return res.code(400).send("Invalid input");
    const body = parsed.data;
    if (body.action === "load") return db.transaction((q) => load(q, id));
    if (body.action === "save") {
      if (
        body.data.projects.some(
          (p) =>
            !/^https:\/\/[^\s]+$/i.test(p.folder) || !URL.canParse(p.folder),
        )
      )
        return res.code(400).send("Use HTTPS project URLs.");
      const revision = await db.transaction((q) =>
        save(q, id, body.revision, body.data),
      );
      return (
        revision ??
        res
          .code(409)
          .send("Another tab changed this workspace. Reload to continue.")
      );
    }
    if (body.action === "github") {
      try {
        return await github(body.repo);
      } catch {
        return res
          .code(502)
          .send("Check repository name or GitHub API limits.");
      }
    }
    return res.code(403).send("Desktop-only operation.");
  });
  await api.register(files, { root: resolve("dist"), cacheControl: false });
  return api;
}

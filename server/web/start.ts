import { app } from "./app.ts";
import { mkdir } from "node:fs/promises";
const local = process.argv.includes("--preview");
const port = local ? 47400 : Number(process.env.PORT || 8080);
const origin = local ? "http://127.0.0.1:47400" : process.env.PUBLIC_ORIGIN;
if (
  !origin ||
  (!local && (!process.env.DATABASE_URL || !origin.startsWith("https://")))
)
  throw Error("Configure PUBLIC_ORIGIN (HTTPS) and DATABASE_URL.");
await mkdir("data", { recursive: true });
const server = await app(
  origin,
  local ? undefined : process.env.DATABASE_URL,
  local ? "data/web-preview" : undefined,
);
await server.listen({
  port,
  host: local ? "127.0.0.1" : process.env.BIND_HOST || "127.0.0.1",
});
console.log("DevDock web " + origin);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close());

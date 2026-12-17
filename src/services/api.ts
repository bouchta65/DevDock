import type { RequestBody } from "../../shared/schema";
let token = "",
  web = false;
export async function begin() {
  const session = await (await fetch("/api/session")).json();
  token = session.token;
  web = session.web === true;
  return web ? (token ? "web" : "login") : "desktop";
}
export async function api<T = unknown>(body: RequestBody): Promise<T> {
  if (!token && !web) await begin();
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-DevDock": token },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    if (web && response.status === 401) location.reload();
    if (!web && response.status === 403) token = "";
    throw Error(typeof data === "string" ? data : "Request failed");
  }
  return data;
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

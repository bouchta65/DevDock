import type { Feed } from "../../shared/schema.ts";
import { z } from "zod";
const entries = z.array(
  z.object({
    html_url: z.string().startsWith("https://github.com/"),
    title: z.string().optional(),
    commit: z.object({ message: z.string() }).optional(),
    pull_request: z.unknown().optional(),
  }),
);
export async function github(repo: string, send = fetch): Promise<Feed> {
  const groups = await Promise.all(
    ["commits", "pulls", "issues"].map(async (type) => {
      const response = await send(
        "https://api.github.com/repos/" + repo + "/" + type + "?per_page=15",
        {
          headers: { "User-Agent": "DevDock" },
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!response.ok)
        throw Error(
          "GitHub " +
            response.status +
            " • Check the public repository name or API limits.",
        );
      const rows = entries
        .parse(await response.json())
        .filter((x) => !x.pull_request)
        .slice(0, 6);
      return [
        type,
        rows.map((x) => ({
          title: x.title ?? x.commit?.message.split("\n")[0] ?? "View",
          url: x.html_url,
        })),
      ] as const;
    }),
  );
  return Object.fromEntries(groups);
}
export async function ollama(prompt?: string, model?: string, send = fetch) {
  const call = async (endpoint: string, body?: object) => {
    const response = await send("http://127.0.0.1:11434/api/" + endpoint, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(body ? 120000 : 4000),
      redirect: "error",
    }).catch(() => {
      throw Error(
        "Start Ollama on this PC and check that a model is installed.",
      );
    });
    if (!response.ok) throw Error("Ollama returned " + response.status);
    return response.json();
  };
  const models = z
    .object({ models: z.array(z.object({ name: z.string() })) })
    .parse(await call("tags"))
    .models.map((x) => x.name);
  if (!prompt) return models;
  if (!models.length) throw Error("Install an Ollama model first.");
  if (model && !models.includes(model))
    throw Error("Model unavailable. Refresh the list.");
  return z.object({ response: z.string() }).parse(
    await call("generate", {
      model: model || models[0],
      prompt,
      stream: false,
    }),
  ).response;
}

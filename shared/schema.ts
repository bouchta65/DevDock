import { z } from "zod";
const name = z.string().trim().min(1).max(200);
const entry = z.object({
  name,
  body: z.string().max(250000).default(""),
  done: z.boolean().default(false),
  desc: z.string().max(300).default(""),
  folder: z.string().max(1024).default(""),
  resume: z.boolean().default(false),
});
export const workspace = z.object({
  name,
  projects: z.array(entry),
  tasks: z.array(entry),
  notes: z.array(entry),
  snippets: z.array(entry),
  repo: z.string().max(200).default(""),
  seconds: z.number().int().min(0).max(7200).default(1500),
  end: z.number().nullable().default(null),
  duration: z.number().int().min(1).max(120).default(25),
  sessions: z.number().int().min(0).default(0),
});
export type Workspace = z.infer<typeof workspace>;
export type Item = z.infer<typeof entry>;
export type Collection = "projects" | "tasks" | "notes" | "snippets";
export const initial = () =>
  workspace.parse({
    name: "Alex",
    projects: [],
    tasks: [],
    notes: [],
    snippets: [],
  });
export const request = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    revision: z.number().int().nonnegative(),
    data: workspace,
  }),
  z.object({
    action: z.enum(["status", "open", "terminal", "run", "stop", "log"]),
    folder: z.string().min(1).max(1024),
  }),
  z.object({
    action: z.literal("github"),
    repo: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/)
      .refine((s) => ![".", ".."].includes(s.split("/")[1])),
  }),
  z.object({
    action: z.literal("ai"),
    prompt: z.string().trim().min(1).max(64000),
    model: z.string().max(200).optional(),
  }),
  z.object({ action: z.enum(["models", "load"]) }),
]);
export type RequestBody = z.infer<typeof request>;
export type Snapshot = { revision: number; data: Workspace | null };
export type GitInfo = { branch: string; status: string; running: boolean };
export type RepoItem = { title: string; url: string };
export type Feed = Record<string, RepoItem[]>;

import { build, context } from "esbuild-wasm";
import { copyFile, mkdir } from "node:fs/promises";
const dev = process.argv.includes("--dev");
const out = dev ? "dev-dist" : "dist";
await mkdir(out, { recursive: true });
await copyFile("src/index.html", out + "/index.html");
await copyFile("public/art.png", out + "/art.png");
const opts = {
  entryPoints: { app: "src/main.tsx", regex: "src/features/regex.worker.ts" },
  bundle: true,
  format: "esm",
  outdir: out + "/assets",
  jsx: "automatic",
  minify: !dev,
  external: ["/art.png"],
  target: "es2022",
  logLevel: "info",
  define: {
    "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
  },
};
if (dev) {
  const ctx = await context(opts);
  await ctx.rebuild();
  await ctx.watch();
} else await build(opts);

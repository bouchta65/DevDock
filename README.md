# DevDock desktop and web

Open Web.cmd for multi-user accounts. See [DEPLOY.md](DEPLOY.md) for PostgreSQL hosting. The following instructions apply to desktop mode.

# DevDock

Single-user Windows developer dashboard. React 19, TypeScript, Node 24, SQLite and an esbuild WebAssembly build. The server only listens on the loopback interface. Keep it local.

## Launch

- Double-click Start.cmd for the production build at http://127.0.0.1:47329. Closing the minimized server console stops the dashboard. Stop active projects in Logs before closing the server.
- Double-click Dev.cmd for a development build at http://127.0.0.1:47330. Frontend changes rebuild automatically. Refresh Edge after edits. Restart after backend or HTML changes.
- Double-click Check.cmd to type-check, build, run service tests and run the Edge workflow. Tests use a separate browser profile and an in-memory workspace.
- The installed folder includes Node and npm. For a clean checkout, install Node 24.12+ and npm, then run the commands below. Edge and Git for Windows are expected at their usual installation paths.

```powershell
npm ci --ignore-scripts
npm run dev
npm run check
npm start
```

For a terminal using the bundled tools, run `$env:Path="$PWD;$PWD\tools;$env:Path"` in the project root. Use npm.cmd if PowerShell restricts npm.ps1. Run npm.cmd run build after source edits to refresh the production files.

## Source map

| Path | Responsibility |
| --- | --- |
| src/main.tsx and src/App.tsx | React root, navigation, dashboard and search |
| src/features | Projects, tasks, snippets, notes, focus, utilities, GitHub, Ollama and preferences |
| src/components | Shared cards and dialogs |
| src/services | Local HTTP client, queued updates and legacy import |
| shared/schema.ts | Runtime validation and shared TypeScript types |
| server/index.ts | Loopback HTTP server, session checks and static assets |
| server/services | Git, project processes, GitHub and Ollama |
| server/store.ts | SQLite persistence and revision checks |
| scripts/build.mjs | Development watch mode and production bundling |
| tests | Node service tests and Playwright Edge workflow |
| data | Local databases and test profiles. Excluded from Git |
| legacy | Previous version for reference. Run only with the new server closed |
| dist | Generated build. Edit src instead |

## Daily use

Add a local path under Projects. Open uses VS Code if detected or Explorer. Run invokes a trusted package.json dev or start script. Install project dependencies first. View output and stop the process in Projects → Logs. Complex scripts use Node --run and Windows taskkill for stopping. Windows policy may restrict stopping child processes. Resume opens the most recent folder and a new terminal, then offers to restart the script. It cannot restore unsaved editor buffers or terminal history.

Use Ctrl+K to search. GitHub accepts a public owner/repository and uses the unauthenticated GitHub API. The assistant requires Ollama listening on 127.0.0.1:11434 with an installed model. No model is included.

## Storage and safety

Production uses data/workspace.sqlite and development uses data/development.sqlite. The first visit checks the same Edge profile and origin for the old dock localStorage entry. Import occurs only for a new database. The old entry remains intact. Export a JSON backup from Settings before restoring or moving machines. A stale window must reload before saving further changes.

Data and exports are plain text. Do not store secrets. Only run trusted projects. The local API checks the host, origin and session header. It is intended for one trusted Windows user. Do not forward its port or expose it to a network. The app has no remote authentication, signed installer or auto-updater.


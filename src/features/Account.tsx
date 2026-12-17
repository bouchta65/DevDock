import { useState } from "react";
import { Layers } from "lucide-react";
import { message } from "../services/api";
export async function auth(route: string, data: object = {}) {
  const response = await fetch("/auth/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw Error(await response.json());
  location.reload();
}
export function Account() {
  const [create, toggle] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <div className="auth">
      <div className="welcome">
        <div className="brand">
          <Layers />
          DevDock
        </div>
        <div className="hero">
          <h1>Your developer workspace</h1>
          <p>Keep projects, tasks and code together.</p>
        </div>
        <section>
          <h2>{create ? "Create account" : "Welcome back"}</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              fail("");
              try {
                await auth(
                  create ? "register" : "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              } catch (err) {
                fail(message(err));
                wait(false);
              }
            }}
          >
            <label>
              Username
              <input
                name="username"
                required
                pattern="[a-zA-Z0-9_\-]{3,32}"
                autoComplete="username"
                placeholder="dev_name"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                required
                minLength={12}
                maxLength={128}
                type="password"
                autoComplete={create ? "new-password" : "current-password"}
                placeholder="At least 12 characters"
              />
            </label>
            {error && <small role="alert">{error}</small>}
            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : create ? "Create account" : "Sign in"}
            </button>
          </form>
          <button
            className="link"
            onClick={() => {
              toggle(!create);
              fail("");
            }}
          >
            {create
              ? "Already registered? Sign in"
              : "New to DevDock? Create account"}
          </button>
        </section>
      </div>
    </div>
  );
}

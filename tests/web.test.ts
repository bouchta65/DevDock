import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../server/web/app.ts";
import { initial, workspace } from "../shared/schema.ts";
test("web registration, session isolation, storage, access controls and logout", async () => {
  const origin = "http://127.0.0.1:47400",
    host = "127.0.0.1:47400";
  const server = await app(origin, process.env.TEST_DATABASE_URL);
  try {
    const post = (
      url: string,
      payload: object,
      cookie = "",
      token = "",
      source = origin,
    ) =>
      server.inject({
        url,
        method: "POST",
        headers: { host, origin: source, cookie, "x-devdock": token },
        payload,
      });
    const signup = async (username: string) => {
      const password = "test-password-" + username;
      const r = await post("/auth/register", { username, password });
      assert.equal(r.statusCode, 200, r.body);
      const cookie = r.cookies[0].name + "=" + r.cookies[0].value;
      assert.ok(r.cookies[0].httpOnly);
      const token = (
        await server.inject({ url: "/api/session", headers: { host, cookie } })
      ).json().token;
      return {
        cookie,
        token,
        call: (body: object) => post("/api", body, cookie, token),
      };
    };
    const name = "user" + Date.now();
    const a = await signup(name),
      b = await signup(name + "b");
    assert.equal((await post("/api", { action: "load" })).statusCode, 401);
    assert.equal(
      (await post("/api", { action: "load" }, a.cookie, b.token)).statusCode,
      401,
    );
    assert.equal(
      (
        await post(
          "/api",
          { action: "load" },
          a.cookie,
          a.token,
          "https://example.org",
        )
      ).statusCode,
      403,
    );
    assert.equal(
      (await a.call({ action: "run", folder: "C:/" })).statusCode,
      403,
    );
    const data = workspace.parse({
      ...initial(),
      tasks: [{ name: "private" }],
      notes: [{ name: "n" }],
      snippets: [{ name: "s" }],
      projects: [{ name: "app", folder: "https://example.com" }],
    });
    const update = { action: "save", revision: 0, data };
    const r = await a.call(update);
    assert.equal(r.statusCode, 200, r.body);
    assert.equal((await a.call(update)).statusCode, 409);
    assert.deepEqual((await a.call({ action: "load" })).json().data, data);
    assert.deepEqual((await b.call({ action: "load" })).json().data.tasks, []);
    assert.equal((await post("/auth/logout", {}, a.cookie)).statusCode, 200);
    assert.equal((await a.call({ action: "load" })).statusCode, 401);
    assert.equal(
      (
        await post("/auth/login", {
          username: name,
          password: "a-wrong-password",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await post("/auth/login", {
          username: name,
          password: "test-password-" + name,
        })
      ).statusCode,
      200,
    );
  } finally {
    await server.close();
  }
});

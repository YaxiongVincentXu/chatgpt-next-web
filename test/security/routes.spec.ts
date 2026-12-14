import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { POST as route } from "../../app/api/[provider]/[...path]/route";
import { POST as verify } from "../../app/api/access/route";
import { GET as config } from "../../app/api/config/route";
import { POST as publish, GET as read } from "../../app/api/artifacts/route";
import { GET as webdav } from "../../app/api/webdav/[...path]/route";
import { GET as upstash } from "../../app/api/upstash/[action]/[...key]/route";
import { auth } from "../../app/api/auth";
import { ModelProvider } from "../../app/constant";
import { isMcpEnabled, getClientsStatus } from "../../app/mcp/actions";

const originalEnv = process.env;
const originalFetch = globalThis.fetch;
const code = "Bearer nk-test-code";
const model = "vendor/example";
const path = "openai/v1/chat/completions";
const calls: { url: string; options: RequestInit; headers: Headers }[] = [];
let reply: Response;

beforeEach(() => {
  process.env = {
    NODE_ENV: "production",
    CODE: " , second-code, test-code, ",
    BASE_URL: "https://openrouter.ai/api/v1",
    OPENAI_API_KEY: "test-server-key",
    HIDE_USER_API_KEY: "1",
    OPENAI_ALLOWED_MODELS: model,
  };
  calls.length = 0;
  reply = Response.json({ ok: true });
  globalThis.fetch = async (input, options = {}) => {
    calls.push({
      url: String(input),
      options,
      headers: new Headers(options.headers),
    });
    return reply;
  };
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  process.env = originalEnv;
});

function request(
  endpoint: string,
  authorization = "",
  method = "POST",
  body: unknown = { model },
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "X-Test": "private",
    Cookie: "private=test",
  });
  if (authorization) headers.set("Authorization", authorization);
  return new NextRequest("https://app.invalid/api/" + endpoint, {
    headers,
    method,
    body:
      method === "GET"
        ? undefined
        : typeof body === "string"
          ? body
          : JSON.stringify(body),
  });
}
function send(
  endpoint = path,
  authorization = code,
  body: unknown = { model },
  method = "POST",
) {
  const [provider, ...segments] = endpoint.split("/");
  return route(request(endpoint, authorization, method, body), {
    params: Promise.resolve({ provider, path: segments }),
  });
}

test("an unset or blank CODE never enables a shared key", async () => {
  delete process.env.CODE;
  assert.equal((await send()).status, 401);
  process.env.CODE = ", ,";
  assert.equal((await send(path, "")).status, 401);
  assert.equal((await send(path, "Bearer nk-")).status, 401);
  assert.equal(calls.length, 0);
});
test("private mode rejects missing, incorrect and personal credentials", async () => {
  for (const token of [
    "",
    "Bearer nk-incorrect",
    "Basic test-code",
    "Bearer personal",
  ]) {
    assert.equal((await send(path, token)).status, 401);
  }
  assert.equal(calls.length, 0);
});
test("valid code selects only the configured provider and preserves the stream", async () => {
  process.env.CUSTOM_MODELS = "-all,+vendor/example@openai";
  reply = new Response("data: test\n\n", {
    headers: {
      "Content-Type": "text/event-stream",
      "Set-Cookie": "provider=bad",
      Location: "https://other.invalid/",
    },
  });
  const res = await send(path, "Bearer nk-second-code");
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(calls[0].headers.get("authorization"), "Bearer test-server-key");
  assert.equal(calls[0].headers.has("cookie"), false);
  assert.equal(calls[0].headers.has("x-test"), false);
  assert.equal(calls[0].options.redirect, "manual");
  assert.equal(res.headers.has("set-cookie"), false);
  assert.equal(res.headers.has("location"), false);
  assert.match(res.headers.get("cache-control")!, /no-store/);
  assert.equal(res.headers.get("content-type"), "text/event-stream");
  assert.equal(await res.text(), "data: test\n\n");
});
test("when personal keys are allowed they never select a shared credential", async () => {
  delete process.env.HIDE_USER_API_KEY;
  assert.equal((await send(path, "Bearer personal")).status, 200);
  assert.equal(calls[0].headers.get("authorization"), "Bearer personal");
  assert.equal((await send(path, "Bearer nk-wrong")).status, 401);
  assert.equal(calls.length, 1);
});
test("missing provider-specific keys do not fall back to the OpenAI key", async () => {
  assert.equal((await send("302ai/v1/chat/completions")).status, 401);
  assert.equal(
    (await send("azure/deployments/example/chat/completions")).status,
    401,
  );
  assert.equal(calls.length, 0);
});
test("signed requests cannot use a personal token in place of the access code", () => {
  delete process.env.HIDE_USER_API_KEY;
  for (const provider of [ModelProvider.Ernie, ModelProvider.Hunyuan]) {
    assert.equal(auth(request(path, "Bearer personal"), provider).error, true);
    assert.equal(auth(request(path, code), provider).error, false);
  }
});
test("native keys cannot override a shared-key request", () => {
  process.env.GOOGLE_API_KEY = "server-google";
  delete process.env.HIDE_USER_API_KEY;
  const req = request(path, code);
  req.headers.set("x-goog-api-key", "personal");
  assert.equal(auth(req, ModelProvider.GeminiPro).error, true);
});
test("unknown providers, unrelated operations and billing stay closed", async () => {
  assert.equal((await send("unconfigured/example")).status, 404);
  assert.equal((await send("google/other")).status, 404);
  assert.equal((await send(path, code, {}, "GET")).status, 403);
  assert.equal(
    (await send("openai/dashboard/billing/usage", code, {}, "GET")).status,
    403,
  );
  assert.equal(calls.length, 0);
});
test("malformed JSON, absent models and fallback lists cannot bypass model policy", async () => {
  for (const value of ["{", [], {}, { model: "" }, { model: ["other"] }]) {
    assert.equal((await send(path, code, value)).status, 400);
  }
  for (const value of [{ model: "other" }, { model, models: ["other"] }]) {
    assert.equal((await send(path, code, value)).status, 403);
  }
  assert.equal(calls.length, 0);
});
test("model listing honors the configured allowlist", async () => {
  reply = Response.json({ data: [{ id: model }, { id: "other" }] });
  const res = await send("openai/v1/models", code, {}, "GET");
  assert.deepEqual(await res.json(), { data: [{ id: model }] });
});
test("untrusted redirect targets and non-HTTPS remote endpoints are refused", async () => {
  reply = Response.redirect("https://other.invalid/");
  assert.equal((await send()).status, 502);
  process.env.BASE_URL = "http://other.invalid";
  assert.equal((await send()).status, 503);
  assert.equal(calls.length, 1);
});
test("public configuration excludes credentials and defaults to disabling fast links", async () => {
  const res = await config();
  const settings = await res.json();
  assert.equal(settings.needCode, true);
  assert.equal(settings.disableFastLink, true);
  assert.doesNotMatch(
    JSON.stringify(settings),
    /test-server-key|test-code|openrouter.ai/,
  );
});
test("only authorized writes may create published snippets and reads use plain text", async () => {
  Object.assign(process.env, {
    CLOUDFLARE_ACCOUNT_ID: "test",
    CLOUDFLARE_KV_NAMESPACE_ID: "test",
    CLOUDFLARE_KV_API_KEY: "test",
  });
  assert.equal((await publish(request("artifacts"))).status, 401);
  assert.equal(calls.length, 0);
  const { id } = await (await publish(request("artifacts", code))).json();
  assert.match(id, /^[a-f0-9]{32}$/);
  reply = new Response("hello", { headers: { "Content-Type": "text/html" } });
  const res = await read(request("artifacts?id=" + id, "", "GET"));
  assert.match(res.headers.get("content-type")!, /^text\/plain/);
  assert.equal(await res.text(), "hello");
});
test("backup routes reject unknown origins", async () => {
  const req = request(
    "backup?endpoint=https://storage.invalid",
    "Bearer local",
    "GET",
  );
  assert.equal(
    (
      await webdav(req, {
        params: Promise.resolve({ path: ["chatgpt-next-web", "backup.json"] }),
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await upstash(req, {
        params: Promise.resolve({ action: "get", key: ["chatgpt-next-web"] }),
      })
    ).status,
    403,
  );
  assert.equal(calls.length, 0);
});
test("MCP actions remain disabled in production and Vercel environments", async () => {
  process.env.ENABLE_MCP = "true";
  assert.equal(await isMcpEnabled(), false);
  await assert.rejects(getClientsStatus(), /disabled/);
  process.env = { ...process.env, VERCEL: "1", NODE_ENV: "development" };
  assert.equal(await isMcpEnabled(), false);
  await assert.rejects(getClientsStatus(), /disabled/);
});

test("login checks a code without using a provider or creating a session", () => {
  const ok = verify(request("access", code));
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.has("set-cookie"), false);
  assert.equal(verify(request("access", "Bearer nk-wrong")).status, 401);
  assert.equal(calls.length, 0);
});

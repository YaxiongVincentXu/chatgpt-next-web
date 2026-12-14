import { NextRequest } from "next/server";

async function handle(
  req: NextRequest,
  context: { params: Promise<{ action: string; key: string[] }> },
) {
  const { action, key } = await context.params;
  if (
    !(
      (action === "get" && req.method === "GET") ||
      (action === "set" && req.method === "POST")
    ) ||
    key.length !== 1 ||
    !key[0] ||
    /^(\.|\.\.)$/.test(key[0])
  ) {
    return new Response(null, { status: 400 });
  }
  const endpoint = req.nextUrl.searchParams.get("endpoint");
  if (!endpoint || !URL.canParse(endpoint))
    return new Response(null, { status: 400 });
  const url = new URL(endpoint);
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".upstash.io") ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    return new Response(null, { status: 403 });
  }
  const authorization = req.headers.get("authorization");
  if (!authorization) return new Response(null, { status: 401 });
  url.pathname = "/" + action + "/" + encodeURIComponent(key[0]);
  const res = await fetch(url, {
    headers: { authorization },
    method: req.method,
    redirect: "error",
    cache: "no-store",
    body: action === "set" ? await req.text() : null,
  });
  return new Response(res.body, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}

export const POST = handle;
export const GET = handle;

import { NextRequest } from "next/server";
import { STORAGE_KEY, internalAllowedWebDavEndpoints } from "../../../constant";
import { getServerSideConfig } from "@/app/config/server";

function allowed(url: URL) {
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    return false;
  const config = getServerSideConfig();
  return [
    ...internalAllowedWebDavEndpoints,
    ...config.allowedWebDavEndpoints,
  ].some((value) => {
    if (!URL.canParse(value)) return false;
    const base = new URL(value);
    return (
      base.origin === url.origin &&
      url.pathname.startsWith(base.pathname.replace(/\/?$/, "/"))
    );
  });
}

async function handle(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const endpoint = req.nextUrl.searchParams.get("endpoint");
  if (!endpoint || !URL.canParse(endpoint))
    return new Response(null, { status: 400 });
  const url = new URL(endpoint);
  url.pathname = url.pathname.replace(/\/?$/, "/");
  if (!allowed(url)) return new Response(null, { status: 403 });

  const method = req.nextUrl.searchParams.get("proxy_method") ?? req.method;
  const folder = method === "MKCOL" && req.method === "GET";
  const file = method === req.method && (method === "GET" || method === "PUT");
  if (
    (!folder && !file) ||
    path.join("/") !== (folder ? STORAGE_KEY : STORAGE_KEY + "/backup.json")
  ) {
    return new Response(null, { status: 403 });
  }
  const authorization = req.headers.get("authorization");
  if (!authorization) return new Response(null, { status: 401 });
  url.pathname += path.join("/");
  const res = await fetch(url, {
    method,
    headers: { authorization },
    body: method === "PUT" ? await req.text() : null,
    redirect: "manual",
    cache: "no-store",
  });
  return new Response(res.body, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}

export const PUT = handle;
export const GET = handle;

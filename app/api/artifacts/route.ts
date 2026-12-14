import { NextRequest, NextResponse } from "next/server";
import { validAccessCode } from "../auth";
import { getServerSideConfig } from "@/app/config/server";

export const runtime = "nodejs";

function storage() {
  const {
    cloudflareAccountId,
    cloudflareKVNamespaceId,
    cloudflareKVApiKey,
    cloudflareKVTTL,
  } = getServerSideConfig();
  if (!cloudflareAccountId || !cloudflareKVNamespaceId || !cloudflareKVApiKey)
    return;
  return {
    url: `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/storage/kv/namespaces/${cloudflareKVNamespaceId}/values/`,
    headers: { Authorization: `Bearer ${cloudflareKVApiKey}` },
    ttl: Number(cloudflareKVTTL),
  };
}

export async function POST(req: NextRequest) {
  if (!validAccessCode(req)) return new Response(null, { status: 401 });
  const kv = storage();
  if (!kv) return new Response(null, { status: 404 });
  const id = crypto.randomUUID().replaceAll("-", "");
  const url = new URL(kv.url + id);
  if (Number.isSafeInteger(kv.ttl) && kv.ttl >= 60) {
    url.searchParams.set("expiration_ttl", String(kv.ttl));
  }
  const res = await fetch(url, {
    method: "PUT",
    headers: kv.headers,
    redirect: "error",
    body: await req.text(),
  });
  if (!res.ok) return new Response(null, { status: 502 });
  return NextResponse.json({ code: 0, id });
}

// Published snippets stay readable by link. Serve only inert text on this origin.
export async function GET(req: NextRequest) {
  const kv = storage();
  const id = req.nextUrl.searchParams.get("id");
  if (!kv || !id || !/^[a-f0-9]{32}$/.test(id))
    return new Response(null, { status: 404 });
  const response = await fetch(kv.url + id, {
    headers: kv.headers,
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok)
    return new Response(null, { status: response.status === 404 ? 404 : 502 });
  return new Response(response.body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

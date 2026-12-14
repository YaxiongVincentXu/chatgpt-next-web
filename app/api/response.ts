// Preserve streaming, but never let upstream cookies, redirects or active content
// become part of this application's origin.
export function providerResponse(upstream: Response) {
  if (upstream.status >= 300 && upstream.status < 400) {
    return Response.json(
      { error: true, msg: "Provider redirected" },
      { status: 502 },
    );
  }
  const type =
    upstream.headers.get("content-type") ?? "application/octet-stream";
  const headers = new Headers({
    "Content-Type": type,
    "X-Accel-Buffering": "no",
    "Cache-Control": "private, no-store",
    "Content-Security-Policy":
      "default-src 'none'; sandbox; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
  });
  const retry = upstream.headers.get("retry-after");
  if (retry) headers.set("retry-after", retry);
  return new Response(upstream.body, { headers, status: upstream.status });
}

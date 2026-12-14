import { ModelProvider } from "@/app/constant";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";
import { requestOpenai } from "./common";

export async function handle(
  req: NextRequest,
  { params }: { params: { path: string[] } },
) {
  if (req.method === "OPTIONS") {
    return NextResponse.json({ body: "OK" }, { status: 200 });
  }

  const subpath = params.path.join("/");

  if (
    req.method !== "POST" ||
    !/^deployments\/[a-zA-Z0-9_.-]+\/(chat\/completions|images\/generations)$/.test(
      subpath,
    )
  ) {
    return new Response(null, { status: 404 });
  }

  const authResult = auth(req, ModelProvider.GPT);
  if (authResult.error) {
    return NextResponse.json(authResult, {
      status: 401,
    });
  }

  try {
    return await requestOpenai(req, subpath, true);
  } catch (e) {
    return NextResponse.json(
      { error: true, msg: "Provider request failed" },
      { status: 502 },
    );
  }
}

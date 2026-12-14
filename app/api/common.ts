import { NextRequest, NextResponse } from "next/server";
import { getServerSideConfig } from "../config/server";
import { OPENAI_BASE_URL, ServiceProvider } from "../constant";
import { cloudflareAIGatewayUrl } from "../utils/cloudflare";
import { getModelProvider, isModelNotavailableInServer } from "../utils/model";
import { providerResponse } from "./response";

function reject(msg: string, status: number) {
  return NextResponse.json({ error: true, msg }, { status });
}

// The caller has already checked the method and path against its route list.
export async function requestOpenai(
  req: NextRequest,
  path: string,
  azure = false,
) {
  const config = getServerSideConfig();
  const token = req.headers.get("Authorization");
  if (!token) return reject("Authorization required", 401);

  const raw = azure ? config.azureUrl : config.baseUrl || OPENAI_BASE_URL;
  if (!raw) return reject("Provider is not configured", 503);
  const base = new URL(raw.includes("://") ? raw : "https://" + raw);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if (
    (base.protocol !== "https:" &&
      !(local && base.protocol === "http:" && !config.isVercel)) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    return reject("Invalid provider URL", 503);
  }

  if (azure) {
    const [root, deployment] = base.pathname.split("/deployments/");
    base.pathname = root;
    const requested = path.split("/")[1];
    if (
      deployment &&
      config.customModels.split(",").some((entry) => {
        const [model, provider] = getModelProvider(entry.replace(/^\+/, ""));
        return model === requested && provider === "azure";
      })
    ) {
      path = path.replace(requested, deployment.replace(/\/$/, ""));
    }
    const version =
      req.nextUrl.searchParams.get("api-version") || config.azureApiVersion;
    if (version) base.searchParams.set("api-version", version);
  } else if (
    base.hostname === "openrouter.ai" &&
    /^\/api\/v1\/?$/.test(base.pathname)
  ) {
    base.pathname = "/api";
  }
  if (!azure && path === "dashboard/billing/usage") {
    for (const name of ["start_date", "end_date"]) {
      const date = req.nextUrl.searchParams.get(name);
      if (date && /^\d{4}-\d{2}-\d{2}$/.test(date))
        base.searchParams.set(name, date);
    }
  }
  base.pathname = base.pathname.replace(/\/$/, "") + "/" + path;

  let body: string | undefined;
  if (req.method === "POST") {
    let payload;
    try {
      payload = await req.json();
    } catch {
      return reject("Expected a JSON request", 400);
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return reject("Expected a JSON object", 400);
    }
    const model = azure ? path.split("/")[1] : payload.model;
    if (typeof model !== "string" || !model.trim())
      return reject("Missing model", 400);

    const allowed = config.openaiAllowedModels;
    if (
      (allowed.length || config.customModels) &&
      ("models" in payload || "preset" in payload)
    ) {
      return reject("Select one permitted model", 403);
    }
    if (allowed.length && !allowed.includes(model))
      return reject("Model not permitted", 403);
    if (
      config.customModels &&
      isModelNotavailableInServer(config.customModels, model, [
        azure ? ServiceProvider.Azure : ServiceProvider.OpenAI,
        model,
      ])
    )
      return reject("Model not permitted", 403);
    // Serialize the same JSON we validated, without duplicate or ambiguous fields.
    body = JSON.stringify(payload);
  }

  const headers = new Headers({ "Content-Type": "application/json" });
  if (azure) {
    headers.set("api-key", token.replace(/^Bearer /, ""));
  } else {
    headers.set("Authorization", token);
    if (config.openaiOrgId)
      headers.set("OpenAI-Organization", config.openaiOrgId);
  }
  const response = await fetch(cloudflareAIGatewayUrl(base.toString()), {
    method: req.method,
    body,
    headers,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.any([req.signal, AbortSignal.timeout(600_000)]),
  });
  return providerResponse(response);
}

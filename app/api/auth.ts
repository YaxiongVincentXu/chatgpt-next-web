import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getServerSideConfig, accessCodes } from "../config/server";
import { ACCESS_CODE_PREFIX, ModelProvider } from "../constant";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

// Compare fixed-length digests and check every configured code.
export function validAccessCode(req: Request): boolean {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token?.startsWith(ACCESS_CODE_PREFIX)) return false;
  const code = token.slice(ACCESS_CODE_PREFIX.length);
  if (!code) return false;
  const candidate = digest(code);
  let valid = false;
  for (const allowed of accessCodes()) {
    valid = timingSafeEqual(candidate, digest(allowed)) || valid;
  }
  return valid;
}

function sharedKey(
  provider: ModelProvider,
  config: ReturnType<typeof getServerSideConfig>,
  azure: boolean,
) {
  switch (provider) {
    case ModelProvider.GPT:
      return azure ? config.azureApiKey : config.apiKey;
    case ModelProvider.Stability:
      return config.stabilityApiKey;
    case ModelProvider.GeminiPro:
      return config.googleApiKey;
    case ModelProvider.Claude:
      return config.anthropicApiKey;
    case ModelProvider.Doubao:
      return config.bytedanceApiKey;
    case ModelProvider.Qwen:
      return config.alibabaApiKey;
    case ModelProvider.Moonshot:
      return config.moonshotApiKey;
    case ModelProvider.Iflytek:
      return config.iflytekApiKey && config.iflytekApiSecret
        ? config.iflytekApiKey + ":" + config.iflytekApiSecret
        : undefined;
    case ModelProvider.DeepSeek:
      return config.deepseekApiKey;
    case ModelProvider.XAI:
      return config.xaiApiKey;
    case ModelProvider.ChatGLM:
      return config.chatglmApiKey;
    case ModelProvider.SiliconFlow:
      return config.siliconFlowApiKey;
    case ModelProvider["302.AI"]:
      return config.ai302ApiKey;
    default:
      return undefined;
  }
}

export function auth(req: NextRequest, provider: ModelProvider) {
  const config = getServerSideConfig();
  const denied = { error: true, msg: "Authorization required" };
  const azure = req.nextUrl.pathname.startsWith("/api/azure/");
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const nativeHeader = azure
    ? "api-key"
    : provider === ModelProvider.GeminiPro
      ? "x-goog-api-key"
      : provider === ModelProvider.Claude
        ? "x-api-key"
        : undefined;
  const nativeKey = nativeHeader && req.headers.get(nativeHeader)?.trim();
  if (nativeKey && req.headers.has("authorization")) return denied;

  // These handlers sign requests using server secrets, never a client key.
  if (provider === ModelProvider.Ernie || provider === ModelProvider.Hunyuan) {
    if (!validAccessCode(req)) return denied;
    req.headers.delete("authorization");
    return { error: false };
  }

  const personalKey =
    nativeKey || (token?.startsWith(ACCESS_CODE_PREFIX) ? null : token);
  if (personalKey) {
    if (config.hideUserApiKey) return denied;
    req.headers.set("authorization", "Bearer " + personalKey);
    return { error: false };
  }

  if (!validAccessCode(req)) return denied;
  const key = sharedKey(provider, config, azure);
  if (!key) return { error: true, msg: "Provider is not configured" };
  req.headers.set("authorization", "Bearer " + key);
  return { error: false };
}

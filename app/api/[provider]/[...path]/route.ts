import { ApiPath } from "@/app/constant";
import { NextRequest } from "next/server";
import { handle as openaiHandler } from "../../openai";
import { handle as azureHandler } from "../../azure";
import { handle as googleHandler } from "../../google";
import { handle as anthropicHandler } from "../../anthropic";
import { handle as baiduHandler } from "../../baidu";
import { handle as bytedanceHandler } from "../../bytedance";
import { handle as alibabaHandler } from "../../alibaba";
import { handle as moonshotHandler } from "../../moonshot";
import { handle as stabilityHandler } from "../../stability";
import { handle as iflytekHandler } from "../../iflytek";
import { handle as deepseekHandler } from "../../deepseek";
import { handle as siliconflowHandler } from "../../siliconflow";
import { handle as xaiHandler } from "../../xai";
import { handle as chatglmHandler } from "../../glm";
import { handle as ai302Handler } from "../../302ai";

// These providers build their upstream URL from the incoming path. Only
// expose the operations supported by the chat client.
const chat = /^v1\/chat\/completions$/;
const operations = new Map<string, RegExp>([
  [ApiPath.Google, /^v1beta\/models\/[a-zA-Z0-9._-]+:streamGenerateContent$/],
  [
    ApiPath.Baidu,
    /^rpc\/2\.0\/ai_custom\/v1\/wenxinworkshop\/chat\/[a-zA-Z0-9._-]+$/,
  ],
  [ApiPath.ByteDance, /^api\/v3\/chat\/completions$/],
  [
    ApiPath.Alibaba,
    /^v1\/services\/aigc\/(?:text|multimodal)-generation\/generation$/,
  ],
  [ApiPath.Moonshot, chat],
  [ApiPath.Stability, /^v2beta\/stable-image\/generate\/[a-zA-Z0-9_-]+$/],
  [ApiPath.Iflytek, chat],
  [ApiPath.DeepSeek, /^chat\/completions$/],
  [ApiPath.XAI, chat],
  [
    ApiPath.ChatGLM,
    /^api\/paas\/v4\/(?:chat\/completions|(?:images|videos)\/generations)$/,
  ],
  [ApiPath.SiliconFlow, chat],
  [ApiPath["302.AI"], /^(?:v1\/chat\/completions|jina\/v1\/embeddings)$/],
]);

async function handle(
  req: NextRequest,
  context: { params: Promise<{ provider: string; path: string[] }> },
) {
  const params = await context.params;
  const apiPath = `/api/${params.provider}`;
  if (
    params.path.some(
      (part) =>
        !part || part === "." || part === ".." || /[/\\%?#\s]/.test(part),
    )
  ) {
    return new Response(null, { status: 404 });
  }
  const operation = operations.get(apiPath);
  const path = params.path.join("/");
  if (operation) {
    const list =
      (apiPath === ApiPath.SiliconFlow || apiPath === ApiPath["302.AI"]) &&
      path === "v1/models";
    if (
      list
        ? req.method !== "GET"
        : req.method !== "POST" || !operation.test(path)
    ) {
      return new Response(null, { status: 404 });
    }
  }
  switch (apiPath) {
    case ApiPath.Azure:
      return azureHandler(req, { params });
    case ApiPath.Google:
      return googleHandler(req, { params });
    case ApiPath.Anthropic:
      return anthropicHandler(req, { params });
    case ApiPath.Baidu:
      return baiduHandler(req, { params });
    case ApiPath.ByteDance:
      return bytedanceHandler(req, { params });
    case ApiPath.Alibaba:
      return alibabaHandler(req, { params });
    // case ApiPath.Tencent: using "/api/tencent"
    case ApiPath.Moonshot:
      return moonshotHandler(req, { params });
    case ApiPath.Stability:
      return stabilityHandler(req, { params });
    case ApiPath.Iflytek:
      return iflytekHandler(req, { params });
    case ApiPath.DeepSeek:
      return deepseekHandler(req, { params });
    case ApiPath.XAI:
      return xaiHandler(req, { params });
    case ApiPath.ChatGLM:
      return chatglmHandler(req, { params });
    case ApiPath.SiliconFlow:
      return siliconflowHandler(req, { params });
    case ApiPath.OpenAI:
      return openaiHandler(req, { params });
    case ApiPath["302.AI"]:
      return ai302Handler(req, { params });
    default:
      return new Response(null, { status: 404 });
  }
}

export const GET = handle;
export const POST = handle;

export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { getServerSideConfig } from "../../config/server";

function publicConfig() {
  const serverConfig = getServerSideConfig();

  // Danger! Do not hard code any secret value here!
  // 警告！不要在这里写入任何敏感信息！
  return {
    needCode: serverConfig.needCode,
    hideUserApiKey: serverConfig.hideUserApiKey,
    disableGPT4: serverConfig.disableGPT4,
    hideBalanceQuery: serverConfig.hideBalanceQuery,
    disableFastLink: serverConfig.disableFastLink,
    customModels: serverConfig.customModels,
    defaultModel: serverConfig.defaultModel,
    visionModels: serverConfig.visionModels,
  };
}

declare global {
  type DangerConfig = ReturnType<typeof publicConfig>;
}

async function handle() {
  return NextResponse.json(publicConfig(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const GET = handle;
export const POST = handle;

export const runtime = "nodejs";

import { cpSync, existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const root = ".next/standalone";
if (!existsSync(root + "/server.js"))
  throw new Error("Run npm run build first");
for (const directory of ["public", ".next/static"]) {
  cpSync(directory, root + "/" + directory, { recursive: true });
}
process.env.HOSTNAME = process.env.NEXTCHAT_HOST || "127.0.0.1";
await import("../.next/standalone/server.js");

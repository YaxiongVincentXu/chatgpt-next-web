# NextChat for private web use

This fork of [NextChat](https://github.com/ChatGPTNextWeb/NextChat) supports streaming chat with a server-managed provider key or personal keys. These instructions apply to this fork. The older deployment guides and translated upstream READMEs describe different defaults.

**Every request that spends a server key requires a valid access code.** An empty or missing `CODE` disables use of shared keys. The site itself can still load. The code is a shared secret stored by the browser, so use a trusted device and HTTPS. For a private site, also put authentication and rate limits in front of the application.

## Local setup

Use Node.js 24 and npm. Run `npm ci`, then copy [.env.template](.env.template) to `.env.local` and edit the copy. Generate an access code locally with the following command.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Run `npm run build` and `npm start`. Open [localhost](http://127.0.0.1:3000) and enter the code in the access settings. Leave custom endpoints off when using a shared key. The server binds to loopback by default. Use `PORT` for a different port and `NEXTCHAT_HOST` only if you intend to listen on a different interface.

For Docker, run `docker compose up --build` after creating `.env.local`. Compose builds this source, passes credentials at runtime, and publishes the port on loopback. The container runs as the Node user. Legacy upstream image profiles and the embedded proxychains setup have been removed.

## Private OpenRouter configuration

Use a dedicated provider key with a low spending limit. Keep both secrets out of Git, shared screenshots, client-side settings, URLs, and variables prefixed with `NEXT_PUBLIC_`. Replace `vendor/model` below with the same exact model ID in each setting.

| Variable | Value |
| --- | --- |
| `OPENAI_API_KEY` | A new, dedicated OpenRouter API key |
| `BASE_URL` | `https://openrouter.ai/api` |
| `CODE` | A long random access code. Multiple codes can be separated by commas. |
| `HIDE_USER_API_KEY` | `1` to reject personal provider keys at the server |
| `OPENAI_ALLOWED_MODELS` | `vendor/model` |
| `CUSTOM_MODELS` | `-all,+vendor/model@openai` |
| `DEFAULT_MODEL` | `vendor/model@openai` |

`OPENAI_ALLOWED_MODELS` restricts the OpenAI-compatible API to exact IDs and Azure to deployment names. Leaving it blank adds no restriction. Include any required image, speech, and summarization models. The model picker uses `CUSTOM_MODELS` separately. A model list cannot limit token usage or spending. Keep limits at the provider as well.

For a personal-key-only instance, leave all provider secrets, `CODE`, and `HIDE_USER_API_KEY` empty. The server will forward only the caller's own key. Never give personal credentials to an untrusted host, custom endpoint, or plugin.

## Vercel

1. Import this repository after reviewing the changes. Select the branch that contains them, the Next.js preset, Node.js 24, and the repository root. The install and build commands are `npm ci` and `npm run build`.
2. Add the variables above to **Production**. Mark the API key and access code as sensitive. Keep real secrets out of previews. Set up deployment access controls and rate limits for the API.
3. Deploy only when ready. Use a fresh browser profile to check that chat is denied without the code, then verify one small permitted chat and check provider usage. Rotate a compromised key at the provider before using a replacement. Redeploy after changing environment settings.

## Security and compatibility

- Only supported provider operations are routed. Unknown paths have no general-purpose proxy. OpenAI-compatible destinations require HTTPS, with a loopback exception for local services outside Vercel.
- URL-based credential changes and automatic submission are disabled by default. Billing lookup stays disabled unless explicitly enabled. Browser plugins require explicit HTTPS endpoints, their own credentials and CORS support. Sharing to third parties also requires browser access to the destination.
- MCP tools can run local commands. They require an explicit `ENABLE_MCP=true` in local development. Keep the development server on loopback and review all tools before enabling them. Production and Vercel disable these actions.
- Backup exports and sync exclude the access store and realtime connection settings. Existing backups may still contain credentials. Treat chat contents as sensitive. Only use trusted backup locations. WebDAV proxy destinations must match approved HTTPS locations and Upstash requires an HTTPS Upstash endpoint.
- Publishing an artifact needs a valid code and configured Cloudflare KV storage. Anyone with its link can read it. Never publish secrets. Uploaded files and browser settings may remain on the device after sign-out.

## Checks

```sh
npm test
npm run test:security
npm run typecheck
npm run lint
npm audit
npm run build
```

The security tests use synthetic credentials and mock network calls. For local development use `npm run dev`. The web build is the focus of this fork.

[MIT license](LICENSE) · Copyright NextChat contributors.

import { validAccessCode } from "../auth";

// Check the code without making a billable request or creating a session.
// Provider routes still authenticate each request independently.
export function POST(req: Request) {
  return new Response(null, {
    status: validAccessCode(req) ? 204 : 401,
    headers: { "Cache-Control": "private, no-store" },
  });
}

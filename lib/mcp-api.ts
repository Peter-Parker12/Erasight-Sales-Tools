import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "./db";

// Shared helpers for the /api/mcp routes. These routes are called by the MCP server
// in mcp/, not by browsers, so they use a bearer token (MCP_API_TOKEN) instead of a session.

export type Actor = { id: string };

// Returns the admin user that changes are recorded under, or a Response to send back.
export async function authorize(request: Request): Promise<Actor | Response> {
  const expected = process.env.MCP_API_TOKEN;
  if (!expected) return Response.json({ error: "MCP_API_TOKEN is not set on the server" }, { status: 503 });

  // Accept "Authorization: Bearer <token>" (Claude Code) or "x-api-key: <token>" (Claude app
  // connector headers, which offer x-api-key as a preset name). Both carry the same token.
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const given = Buffer.from(bearer || (request.headers.get("x-api-key") ?? "").trim());
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const actor = await db.user.findFirst({
    where: { role: "ADMIN", active: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!actor) return Response.json({ error: "No active admin account to record changes under" }, { status: 500 });
  return actor;
}

export async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  try {
    const body = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Fall through to the error response.
  }
  return Response.json({ error: "Expected a JSON object body" }, { status: 400 });
}

// Trimmed string value, or undefined when the field is missing or not a string.
export function text(body: Record<string, unknown>, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" ? value.trim() : undefined;
}

export function refreshProducts() {
  for (const path of ["/", "/leads", "/courses"]) revalidatePath(path);
}

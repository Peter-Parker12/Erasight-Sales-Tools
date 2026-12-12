import { authorize, refreshProducts } from "@/lib/mcp-api";
import { syncCourses } from "@/lib/twenty";

// POST /api/mcp/sync: pull the product list from Twenty.
export async function POST(request: Request) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  try {
    const count = await syncCourses();
    refreshProducts();
    return Response.json({ synced: count });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed";
    return Response.json({ error: message }, { status: 502 });
  }
}

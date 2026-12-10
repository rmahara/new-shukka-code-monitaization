import { withDb } from "../../../../src/server/db";
import { kakuninKeiyaku } from "../../../../src/server/handlers/keiyaku";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninKeiyaku(db, body));
  return Response.json(r.body, { status: r.status });
}

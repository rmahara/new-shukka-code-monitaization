import { withDb } from "../../../../src/server/db";
import { kakuninJisseki } from "../../../../src/server/handlers/jisseki";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninJisseki(db, body));
  return Response.json(r.body, { status: r.status });
}

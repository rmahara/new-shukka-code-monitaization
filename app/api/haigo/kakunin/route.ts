import { withDb } from "../../../../src/server/db";
import { kakuninHaigo } from "../../../../src/server/handlers/haigo";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninHaigo(db, body));
  return Response.json(r.body, { status: r.status });
}

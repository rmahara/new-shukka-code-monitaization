import { withDb } from "../../../../src/server/db";
import { kakuninBin } from "../../../../src/server/handlers/bin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninBin(db, body));
  return Response.json(r.body, { status: r.status });
}

import { withDb } from "../../../../src/server/db";
import { kakuninTanniryo } from "../../../../src/server/handlers/tanniryo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninTanniryo(db, body));
  return Response.json(r.body, { status: r.status });
}

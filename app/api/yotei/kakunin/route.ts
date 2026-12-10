import { withDb } from "../../../../src/server/db";
import { kakuninYotei } from "../../../../src/server/handlers/yotei";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninYotei(db, body));
  return Response.json(r.body, { status: r.status });
}

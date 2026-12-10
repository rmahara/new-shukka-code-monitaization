import { withDb } from "../../../../src/server/db";
import { sakujoCheckYotei } from "../../../../src/server/handlers/yotei";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const r = withDb((db) => sakujoCheckYotei(db, q.get("bi"), q.get("no"), q.get("eda")));
  return Response.json(r.body, { status: r.status });
}

import { withDb } from "../../../../src/server/db";
import { sakujoCheckJisseki } from "../../../../src/server/handlers/jisseki";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const r = withDb((db) => sakujoCheckJisseki(db, params.get("date"), params.get("no")));
  return Response.json(r.body, { status: r.status });
}

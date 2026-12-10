import { withDb } from "../../../../src/server/db";
import { sakujoCheckHaigo } from "../../../../src/server/handlers/haigo";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const no = new URL(request.url).searchParams.get("no");
  const r = withDb((db) => sakujoCheckHaigo(db, no));
  return Response.json(r.body, { status: r.status });
}

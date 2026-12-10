import { withDb } from "../../../../src/server/db";
import { sakujoCheckBin } from "../../../../src/server/handlers/bin";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const no = new URL(request.url).searchParams.get("no");
  const r = withDb((db) => sakujoCheckBin(db, no));
  return Response.json(r.body, { status: r.status });
}

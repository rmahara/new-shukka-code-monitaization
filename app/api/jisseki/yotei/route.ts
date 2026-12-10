import { withDb } from "../../../../src/server/db";
import { yoteiListJisseki } from "../../../../src/server/handlers/jisseki";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date");
  const r = withDb((db) => yoteiListJisseki(db, date));
  return Response.json(r.body, { status: r.status });
}

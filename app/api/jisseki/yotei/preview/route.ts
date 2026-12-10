import { withDb } from "../../../../../src/server/db";
import { yoteiPreviewJisseki } from "../../../../../src/server/handlers/jisseki";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const r = withDb((db) => yoteiPreviewJisseki(db, params.get("date"), params.get("no")));
  return Response.json(r.body, { status: r.status });
}

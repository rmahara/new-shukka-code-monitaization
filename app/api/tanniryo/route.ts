import { withDb } from "../../../src/server/db";
import { localToday } from "../../../src/server/handlers/yotei";
import { shokiTanniryo } from "../../../src/server/handlers/tanniryo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const r = withDb((db) => shokiTanniryo(db, localToday()));
  return Response.json(r.body, { status: r.status });
}

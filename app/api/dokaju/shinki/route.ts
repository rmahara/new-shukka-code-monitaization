import { withDb } from "../../../../src/server/db";
import { shinkiDokaju } from "../../../../src/server/handlers/dokaju";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const r = withDb((db) => shinkiDokaju(db, new URL(request.url).searchParams));
  return Response.json(r.body, { status: r.status });
}

import { withDb } from "../../../../src/server/db";
import { sakujoCheckDokaju } from "../../../../src/server/handlers/dokaju";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const r = withDb((db) => sakujoCheckDokaju(db, new URL(request.url).searchParams));
  return Response.json(r.body, { status: r.status });
}

import { withDb } from "../../../../src/server/db";
import { sakujoCheckKeiyaku } from "../../../../src/server/handlers/keiyaku";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const cd = new URL(request.url).searchParams.get("cd");
  const r = withDb((db) => sakujoCheckKeiyaku(db, cd));
  return Response.json(r.body, { status: r.status });
}

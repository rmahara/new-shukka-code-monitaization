import { withDb } from "../../../src/server/db";
import { listYotei, localToday, sakujoYotei, torokuYotei } from "../../../src/server/handlers/yotei";
import type { ApiResult } from "../../../src/server/apiResult";

export const dynamic = "force-dynamic";

const toResponse = (r: ApiResult) => Response.json(r.body, { status: r.status });

export function GET(request: Request) {
  const bi = new URL(request.url).searchParams.get("bi");
  return toResponse(withDb((db) => listYotei(db, bi, localToday())));
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return toResponse(withDb((db) => torokuYotei(db, body)));
}

export function DELETE(request: Request) {
  const q = new URL(request.url).searchParams;
  return toResponse(withDb((db) => sakujoYotei(db, q.get("bi"), q.get("no"), q.get("eda"))));
}

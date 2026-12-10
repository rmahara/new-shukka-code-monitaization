import { withDb } from "../../../src/server/db";
import { listJisseki, sakujoJisseki, torokuJisseki } from "../../../src/server/handlers/jisseki";
import type { ApiResult } from "../../../src/server/apiResult";

export const dynamic = "force-dynamic";

const toResponse = (r: ApiResult) => Response.json(r.body, { status: r.status });

export function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date");
  return toResponse(withDb((db) => listJisseki(db, date)));
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return toResponse(withDb((db) => torokuJisseki(db, body)));
}

export function DELETE(request: Request) {
  const params = new URL(request.url).searchParams;
  return toResponse(withDb((db) => sakujoJisseki(db, params.get("date"), params.get("no"))));
}

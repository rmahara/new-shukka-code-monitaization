import { withDb } from "../../../src/server/db";
import { listHaigo, sakujoHaigo, torokuHaigo } from "../../../src/server/handlers/haigo";
import type { ApiResult } from "../../../src/server/apiResult";

export const dynamic = "force-dynamic";

const toResponse = (r: ApiResult) => Response.json(r.body, { status: r.status });

export function GET() {
  return toResponse(withDb(listHaigo));
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return toResponse(withDb((db) => torokuHaigo(db, body)));
}

export function DELETE(request: Request) {
  const no = new URL(request.url).searchParams.get("no");
  return toResponse(withDb((db) => sakujoHaigo(db, no)));
}

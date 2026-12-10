import { withDb } from "../../../src/server/db";
import { listKeiyaku, sakujoKeiyaku, torokuKeiyaku } from "../../../src/server/handlers/keiyaku";
import type { ApiResult } from "../../../src/server/apiResult";

export const dynamic = "force-dynamic";

const toResponse = (r: ApiResult) => Response.json(r.body, { status: r.status });

export function GET() {
  return toResponse(withDb(listKeiyaku));
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return toResponse(withDb((db) => torokuKeiyaku(db, body)));
}

export function DELETE(request: Request) {
  const cd = new URL(request.url).searchParams.get("cd");
  return toResponse(withDb((db) => sakujoKeiyaku(db, cd)));
}

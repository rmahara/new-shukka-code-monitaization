import { withDb } from "../../../src/server/db";
import { listDokaju, sakujoDokaju, torokuDokaju } from "../../../src/server/handlers/dokaju";
import type { ApiResult } from "../../../src/server/apiResult";

export const dynamic = "force-dynamic";

const toResponse = (r: ApiResult) => Response.json(r.body, { status: r.status });
const paramsOf = (request: Request) => new URL(request.url).searchParams;

export function GET(request: Request) {
  return toResponse(withDb((db) => listDokaju(db, paramsOf(request))));
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return toResponse(withDb((db) => torokuDokaju(db, body)));
}

export function DELETE(request: Request) {
  return toResponse(withDb((db) => sakujoDokaju(db, paramsOf(request))));
}

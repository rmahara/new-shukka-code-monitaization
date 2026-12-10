import { withDb } from "../../../../src/server/db";
import { kakuninDokaju } from "../../../../src/server/handlers/dokaju";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const r = withDb((db) => kakuninDokaju(db, body));
  return Response.json(r.body, { status: r.status });
}

import { withDb } from "../../../src/server/db";
import { isPdf, isReady, readNonyusho, renderNonyusho } from "../../../src/server/handlers/nonyusho";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** inline で表示する。日本語のファイル名は RFC 5987(filename*)で渡す。 */
function contentDisposition(fileName: string): string {
  return `inline; filename="nonyusho.pdf"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(request: Request) {
  const denpyo = new URL(request.url).searchParams.get("denpyo");
  const ready = withDb((db) => readNonyusho(db, denpyo));
  if (!isReady(ready)) return Response.json(ready.body, { status: ready.status });
  const result = await renderNonyusho(ready);
  if (!isPdf(result)) return Response.json(result.body, { status: result.status });
  return new Response(new Uint8Array(result.pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(result.fileName),
      "Cache-Control": "no-store",
    },
  });
}

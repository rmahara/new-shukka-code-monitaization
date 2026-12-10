import { withDb } from "../../../../src/server/db";
import { pagesTanniryo, renderPdfTanniryo } from "../../../../src/server/handlers/tanniryo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 条件を問い合わせ文字列で受け、PDF を返す(画面の iframe の src)。条件の検査エラー・0 件は JSON(field / message)
const FILE_NAME = encodeURIComponent("単位量計量印字記録.pdf");

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const pages = withDb((db) => pagesTanniryo(db, params));
  if (!pages.ok) return Response.json(pages.result.body, { status: pages.result.status });
  const pdf = await renderPdfTanniryo(pages.pages);
  if (!pdf.ok) return Response.json(pdf.result.body, { status: pdf.result.status });
  return new Response(pdf.bytes as BodyInit, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename*=UTF-8''${FILE_NAME}`, "Cache-Control": "no-store" },
  });
}

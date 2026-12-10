import { NonyushoPreview } from "./NonyushoPreview";

export const metadata = { title: "レディーミクストコンクリート納入書 プレビュー" };

export default async function NonyushoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { denpyo } = await searchParams;
  return <NonyushoPreview denpyo={typeof denpyo === "string" ? denpyo : ""} />;
}

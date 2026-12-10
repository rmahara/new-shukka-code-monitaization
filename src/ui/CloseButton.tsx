"use client";

import { useRouter } from "next/navigation";

interface CloseButtonProps {
  /** 戻り先(既定はメニュー) */
  readonly href?: string;
}

/** 「閉じる」ボタン。メニュー(または href)へ戻る。リンクの中にボタンを入れない(HTML として正しい形) */
export function CloseButton({ href = "/" }: CloseButtonProps) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push(href)}>
      閉じる
    </button>
  );
}

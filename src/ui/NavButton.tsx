"use client";

import { useRouter } from "next/navigation";

interface NavButtonProps {
  readonly href: string;
  readonly label: string;
}

/** 画面を移動するボタン(メニュー用)。リンクの中にボタンを入れず、ボタンから移動する */
export function NavButton({ href, label }: NavButtonProps) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push(href)}>
      {label}
    </button>
  );
}

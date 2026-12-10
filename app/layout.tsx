import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "生コン出荷管理" };

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}

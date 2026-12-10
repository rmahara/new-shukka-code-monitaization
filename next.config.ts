import type { NextConfig } from "next";

const config: NextConfig = {
  // better-sqlite3 はネイティブモジュールなので、バンドルせず Node の require で読む
  serverExternalPackages: ["better-sqlite3", "pdfkit"],
};

export default config;

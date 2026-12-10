"use client";

// メニュー。レガシー: Program/FrmMenu.cs / FrmMenu.Designer.cs(群・順・ラベル原文)。画面は別ページで開く。
import { NavButton } from "../src/ui/NavButton";

const TITLE = "生コン出荷管理";

const GROUPS: readonly { name: string; items: readonly { label: string; href: string }[] }[] = [
  {
    name: "マスタ",
    items: [
      { label: "契約マスタ（現場情報）", href: "/keiyaku" },
      { label: "配合情報", href: "/haigo" },
      { label: "計量ビンマスタ", href: "/bin" },
    ],
  },
  {
    name: "出荷",
    items: [
      { label: "出荷予定", href: "/yotei" },
      { label: "出荷実績", href: "/jisseki" },
      { label: "動荷重（表面水含む）", href: "/dokaju" },
    ],
  },
  { name: "帳票", items: [{ label: "単位量計量印字記録", href: "/tanniryo" }] },
];

export default function MenuPage() {
  return (
    <main className="screen" aria-label={`${TITLE} メニュー`}>
      <h1 style={{ fontSize: "1.58em", fontWeight: "bold" }}>{TITLE}</h1>
      <div className="menu-groups">
        {GROUPS.map((g) => (
          <fieldset key={g.name} className="menu-group">
            <legend>{g.name}</legend>
            {g.items.map((i) => (
              <div key={i.href} className="menu-item">
                <NavButton href={i.href} label={i.label} />
              </div>
            ))}
          </fieldset>
        ))}
      </div>
      <div>
        <button type="button" onClick={() => window.close()}>
          終了
        </button>
      </div>
    </main>
  );
}

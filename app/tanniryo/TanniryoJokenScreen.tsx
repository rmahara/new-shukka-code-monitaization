"use client";

// 単位量計量印字記録 出力条件とプレビュー。レガシー: Report/FrmTanniryoJoken.cs / .Designer.cs、FrmTanniryoPreview.cs / .Designer.cs
// 検査・設定の保存・伝票の検索・帳票の作成はサーバー(API)が行う。ここは入力欄・ボタン・ダイアログと、PDF を表示する iframe を持つ。
// プレビューの拡大・ページ送りはブラウザの PDF ビューアに任せる。印刷は iframe の印刷(PrintDialog の代わり)。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import {
  JOKEN_KIJUN_MEI,
  JOKEN_LABELS as T,
  JOKEN_MAX_LENGTH,
  JOKEN_TITLE,
  MSG_JISSEKI_NASHI,
  PREVIEW_LABELS,
  PREVIEW_TITLE,
  SHUKKA_BI_MAX,
  SHUKKA_BI_MIN,
  insatsuErrorMessage,
} from "../../modernized/legacy-shukka/Report/TanniryoPrint/src/main/constants";
import type { JokenError, JokenField, ShokiHyoji } from "../../modernized/legacy-shukka/Report/TanniryoPrint/src/main/types";

const GRAY: CSSProperties = { color: "#6d6d6d" };
const RIGHT: CSSProperties = { textAlign: "right" };

type Kakunin =
  | { ok: false; error: JokenError }
  | { ok: true; pageSu: number; infoMessage: string | null; keikokuMessage: string | null };

interface Preview {
  readonly url: string;
  readonly pageSu: number;
}

/** ローカルの今日(yyyy-MM-dd)。日付の部品の初期値(出荷日の初期表示に失敗したときのまま)。 */
function today(): string {
  const d = new Date();
  const p = (n: number, w: number) => String(n).padStart(w, "0");
  return `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1, 2)}-${p(d.getDate(), 2)}`;
}

/** PDF を取得する。失敗(条件のエラー・フォントなど)は Error(サーバーの文言) */
async function fetchPdf(query: URLSearchParams): Promise<string> {
  const response = await fetch(`/api/tanniryo/pdf?${query.toString()}`, { cache: "no-store" });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string | { message?: string } } | null;
    const e = data?.error;
    throw new Error(typeof e === "string" ? e : (e?.message ?? `サーバーがエラーを返しました(${response.status})。`));
  }
  return URL.createObjectURL(await response.blob());
}

function Screen() {
  const box = useMessageBox();
  const router = useRouter();
  const [shukkaBiFrom, setShukkaBiFrom] = useState(today);
  const [shukkaBiTo, setShukkaBiTo] = useState(today);
  const [shukkaNoFrom, setShukkaNoFrom] = useState("");
  const [shukkaNoTo, setShukkaNoTo] = useState("");
  const [isKijunInji, setIsKijunInji] = useState(true);
  const [kijun, setKijun] = useState<readonly string[]>(JOKEN_KIJUN_MEI.map(() => ""));
  const [gosaKeta, setGosaKeta] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const refs = useRef<Partial<Record<JokenField, HTMLInputElement | null>>>({});
  const frameRef = useRef<HTMLIFrameElement>(null);

  const report = useCallback((error: unknown) => box.showError(error instanceof Error ? error.message : String(error)), [box]);

  // 初期表示。出荷日と設定は別々に失敗しうる(失敗した方は既定のまま、メッセージを順に出す)
  useEffect(() => {
    getJson<ShokiHyoji>("/api/tanniryo")
      .then(async (s) => {
        if (s.shukkaBi !== null) {
          setShukkaBiFrom(s.shukkaBi.from);
          setShukkaBiTo(s.shukkaBi.to);
        }
        if (s.settei !== null) {
          setKijun(s.settei.kijun);
          setGosaKeta(s.settei.gosaKeta);
        }
        for (const message of s.errors) await box.showError(message);
      })
      .catch((error: unknown) => void report(error));
  }, [box, report]);

  const closePreview = useCallback(() => {
    setPreview((cur) => {
      if (cur !== null) URL.revokeObjectURL(cur.url);
      return null;
    });
  }, []);

  // Esc = 閉じる(メッセージが出ている間は何もしない)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[role="alertdialog"]') !== null) return;
      if (preview !== null) closePreview();
      else router.push("/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview, closePreview, router]);

  const query = () =>
    new URLSearchParams({
      shukkaBiFrom, shukkaBiTo, shukkaNoFrom, shukkaNoTo, gosaKeta, isKijunInji: isKijunInji ? "1" : "0",
      ...Object.fromEntries(kijun.map((k, i) => [`kijun${i + 1}`, k])),
    });

  const fail = async (error: JokenError) => {
    await (error.field === "none" ? box.showError(error.message) : box.showWarning(error.message));
    refs.current[error.field]?.focus();
  };

  const onPreview = async () => {
    try {
      const kakunin = await sendJson<Kakunin>("/api/tanniryo/kakunin", "POST", {
        shukkaBiFrom, shukkaBiTo, shukkaNoFrom, shukkaNoTo, kijun, gosaKeta, isKijunInji,
      });
      if (!kakunin.ok) return await fail(kakunin.error);
      if (kakunin.pageSu === 0) return await box.showInfo(kakunin.infoMessage ?? MSG_JISSEKI_NASHI);
      const url = await fetchPdf(query());
      setPreview({ url, pageSu: kakunin.pageSu });
      // 警告は開いたあとに 1 回(プレビューは開いたまま)
      if (kakunin.keikokuMessage !== null) await box.showWarning(kakunin.keikokuMessage);
    } catch (error) {
      await report(error);
    }
  };

  const onInsatsu = async () => {
    try {
      const w = frameRef.current?.contentWindow;
      if (w === null || w === undefined) throw new Error("プレビューが表示されていません。");
      w.focus();
      w.print();
    } catch (error) {
      await box.showError(insatsuErrorMessage(error instanceof Error ? error : new Error(String(error))));
    }
  };

  const bind = (field: JokenField) => (el: HTMLInputElement | null) => void (refs.current[field] = el);
  const setKijunAt = (i: number, v: string) => setKijun((cur) => cur.map((k, j) => (j === i ? v : k)));

  if (preview !== null) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 24px)", gap: 8 }}>
        <h1 style={{ position: "absolute", left: -9999 }}>{PREVIEW_TITLE}</h1>
        <div className="button-row" style={{ justifyContent: "flex-start", alignItems: "center" }}>
          <button onClick={() => void onInsatsu()}>{PREVIEW_LABELS.insatsu}</button>
          <button onClick={closePreview}>{PREVIEW_LABELS.close}</button>
          <span>全 {preview.pageSu} ページ(拡大・ページ送りはブラウザの PDF 表示の操作で行います)</span>
        </div>
        <iframe ref={frameRef} title={PREVIEW_TITLE} src={preview.url} style={{ flex: 1, border: "1px solid #888", background: "#fff" }} />
      </div>
    );
  }

  return (
    <main className="screen" style={{ maxWidth: "36em" }}>
      <h1>{JOKEN_TITLE}</h1>
      <div className="form-grid">
        <label htmlFor="shukkaBiFrom">{T.shukkaBi}</label>
        <div>
          <input id="shukkaBiFrom" ref={bind("shukkaBiFrom")} type="date" min={SHUKKA_BI_MIN} max={SHUKKA_BI_MAX} value={shukkaBiFrom}
            onChange={(e) => e.target.value !== "" && setShukkaBiFrom(e.target.value)} />
          {" "}{T.kara}{" "}
          <input aria-label="出荷日(終了)" type="date" min={SHUKKA_BI_MIN} max={SHUKKA_BI_MAX} value={shukkaBiTo}
            onChange={(e) => e.target.value !== "" && setShukkaBiTo(e.target.value)} />
        </div>
        <label htmlFor="shukkaNoFrom">{T.shukkaNo}</label>
        <div>
          <input id="shukkaNoFrom" ref={bind("shukkaNoFrom")} type="text" autoComplete="off" maxLength={JOKEN_MAX_LENGTH.shukkaNo}
            style={{ width: "7em" }} value={shukkaNoFrom} onChange={(e) => setShukkaNoFrom(e.target.value)} />
          {" "}{T.kara}{" "}
          <input aria-label="出荷No(終了)" type="text" autoComplete="off" maxLength={JOKEN_MAX_LENGTH.shukkaNo}
            style={{ width: "7em" }} value={shukkaNoTo} onChange={(e) => setShukkaNoTo(e.target.value)} />
          <div style={{ ...GRAY, fontSize: "0.85em" }}>{T.shukkaNoSetsumei}</div>
        </div>
      </div>
      <label>
        <input type="checkbox" checked={isKijunInji} onChange={(e) => setIsKijunInji(e.target.checked)} /> {T.kijunInji}
      </label>
      <fieldset style={{ border: "1px solid #888" }}>
        <legend>{T.kijunGroup}</legend>
        <div style={{ display: "grid", gridTemplateRows: "repeat(3, auto)", gridAutoFlow: "column", gap: "6px 24px", alignItems: "center" }}>
          {JOKEN_KIJUN_MEI.map((mei, i) => (
            <div key={mei} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <label htmlFor={`kijun${i + 1}`} style={{ width: "4em" }}>{mei}</label>
              <input id={`kijun${i + 1}`} ref={bind(`kijun${i + 1}` as JokenField)} type="text" autoComplete="off" maxLength={JOKEN_MAX_LENGTH.kijun}
                style={{ width: "4em", ...RIGHT }} value={kijun[i] ?? ""} onChange={(e) => setKijunAt(i, e.target.value)} />
              <span>{T.pct}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
          <label htmlFor="gosaKeta" style={{ width: "5em" }}>{T.gosaKeta}</label>
          <input id="gosaKeta" ref={bind("gosaKeta")} type="text" autoComplete="off" maxLength={JOKEN_MAX_LENGTH.gosaKeta}
            style={{ width: "2em", ...RIGHT }} value={gosaKeta} onChange={(e) => setGosaKeta(e.target.value)} />
          <span>{T.gosaKetaHani}</span>
        </div>
        <div style={{ ...GRAY, fontSize: "0.85em", marginTop: 8 }}>{T.kijunSetsumei}</div>
      </fieldset>
      <div className="button-row">
        <button onClick={() => void onPreview()}>{T.preview}</button>
        <button onClick={() => router.push("/")}>{T.close}</button>
      </div>
    </main>
  );
}

export function TanniryoJokenScreen() {
  return (
    <MessageBoxProvider title={JOKEN_TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}

"use client";

// 納入書のプレビュー。レガシー: Report/FrmNonyushoPreview.cs / .Designer.cs
// PDF はサーバー(/api/nonyusho)が作る。ここは iframe で表示し、印刷は iframe の印刷、閉じるは出荷実績へ戻る。
// 拡大率の選択は付けない(ブラウザの PDF 表示の拡大で代替)。
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseButton } from "../../src/ui/CloseButton";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";

const TITLE = "レディーミクストコンクリート納入書 プレビュー";
const BACK_URL = "/jisseki";
const MSG_NO_DENPYO = "伝票が指定されていません。";
const MSG_FAILED = "納入書の作成に失敗しました。\n";

type State = "loading" | "ready" | "failed";

/** 取得済みの PDF。iframe の表示とダウンロードの両方に同じ blob を使う(サーバーで PDF を作るのは 1 回だけ) */
interface Loaded {
  readonly blobUrl: string;
  readonly fileName: string;
}

const DEFAULT_FILE_NAME = "nonyusho.pdf";

/** Content-Disposition の filename*=UTF-8''… からファイル名を取り出す(無ければ既定名) */
function fileNameOf(response: Response): string {
  const header = response.headers.get("content-disposition") ?? "";
  const match = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (match?.[1] === undefined) return DEFAULT_FILE_NAME;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return DEFAULT_FILE_NAME;
  }
}

/** サーバーが返したエラー(JSON の error)を文字にする。 */
async function errorMessageOf(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return `サーバーがエラーを返しました(${response.status})。`;
}

function Screen({ denpyo }: { readonly denpyo: string }) {
  const router = useRouter();
  const box = useMessageBox();
  const [state, setState] = useState<State>("loading");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const url = `/api/nonyusho?denpyo=${encodeURIComponent(denpyo)}`;

  // 作れなかったときはメッセージを出して、出荷実績へ戻る(レガシー: エラーを出して画面を閉じる)
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const response = denpyo === "" ? null : await fetch(url, { cache: "no-store" });
        if (response?.ok) {
          const blobUrl = URL.createObjectURL(await response.blob());
          if (cancelled) {
            URL.revokeObjectURL(blobUrl);
            return;
          }
          setLoaded({ blobUrl, fileName: fileNameOf(response) });
          setState("ready");
          return;
        }
        if (cancelled) return;
        setState("failed");
        await box.showError(MSG_FAILED + (response === null ? MSG_NO_DENPYO : await errorMessageOf(response)));
      } catch (error) {
        if (cancelled) return;
        setState("failed");
        await box.showError(MSG_FAILED + (error instanceof Error ? error.message : String(error)));
      }
      if (!cancelled) router.push(BACK_URL);
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, [denpyo, url, box, router]);

  // 作り直したとき・画面を離れるときに blob URL を解放する
  useEffect(() => {
    const blobUrl = loaded?.blobUrl;
    return () => {
      if (blobUrl !== undefined) URL.revokeObjectURL(blobUrl);
    };
  }, [loaded]);

  const isReady = state === "ready" && loaded !== null;
  const download = () => {
    if (loaded === null) return;
    const anchor = document.createElement("a");
    anchor.href = loaded.blobUrl;
    anchor.download = loaded.fileName;
    anchor.click();
  };
  const print = () => {
    const frame = document.getElementById("nonyushoFrame") as HTMLIFrameElement | null;
    frame?.contentWindow?.focus();
    frame?.contentWindow?.print();
  };

  return (
    <main className="screen" style={{ height: "calc(100vh - 2rem)", display: "flex", flexDirection: "column" }}>
      <h1>{TITLE}</h1>
      <div className="button-row">
        <button disabled={!isReady} onClick={print}>印刷</button>
        <button type="button" disabled={!isReady} onClick={download}>PDF出力</button>
        <CloseButton href={BACK_URL} />
      </div>
      {isReady && <iframe id="nonyushoFrame" title="納入書" src={loaded.blobUrl} style={{ flex: 1, width: "100%", border: "1px solid #888" }} />}
    </main>
  );
}

export function NonyushoPreview({ denpyo }: { readonly denpyo: string }) {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen denpyo={denpyo} />
    </MessageBoxProvider>
  );
}

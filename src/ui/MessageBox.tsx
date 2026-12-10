"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

// レガシーの MessageBox(GamenUtil.ShowNyuryokuError / ShowInfo / Confirm / ShowException)に相当する共通ダイアログ。
// 見出しは画面のタイトル。確認の既定ボタンは isDefaultNo で「いいえ」にできる(削除系)。

type Kind = "warning" | "info" | "error" | "confirm";

interface Pending {
  readonly kind: Kind;
  readonly message: string;
  readonly isDefaultNo: boolean;
  readonly resolve: (answer: boolean) => void;
}

export interface MessageBoxApi {
  /** 入力エラー(警告)。閉じたら解決する */
  readonly showWarning: (message: string) => Promise<void>;
  readonly showInfo: (message: string) => Promise<void>;
  readonly showError: (message: string) => Promise<void>;
  /** はい/いいえ。はいで true */
  readonly confirm: (message: string, isDefaultNo?: boolean) => Promise<boolean>;
}

const Context = createContext<MessageBoxApi | null>(null);

const ICONS: Readonly<Record<Kind, string>> = { warning: "⚠", info: "ℹ", error: "✖", confirm: "？" };

export function MessageBoxProvider({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const defaultButton = useRef<HTMLButtonElement>(null);

  const open = useCallback(
    (kind: Kind, message: string, isDefaultNo = false) =>
      new Promise<boolean>((resolve) => {
        // 開いているダイアログがあれば先に閉じる(Promise を放置しない)
        setPending((prev) => {
          prev?.resolve(false);
          return { kind, message, isDefaultNo, resolve };
        });
      }),
    [],
  );

  // 開閉のたびに作り直さない(画面の useEffect が api に依存しており、作り直すと初期読み込みが再実行される)
  const api = useMemo<MessageBoxApi>(
    () => ({
      showWarning: async (m) => void (await open("warning", m)),
      showInfo: async (m) => void (await open("info", m)),
      showError: async (m) => void (await open("error", m)),
      confirm: (m, isDefaultNo = false) => open("confirm", m, isDefaultNo),
    }),
    [open],
  );

  useEffect(() => {
    if (pending !== null) {
      defaultButton.current?.focus();
    }
  }, [pending]);

  const close = (answer: boolean) => {
    pending?.resolve(answer);
    setPending(null);
  };

  return (
    <Context.Provider value={api}>
      {children}
      {pending !== null && (
        <div className="mb-backdrop">
          <div className="mb-box" role="alertdialog" aria-modal="true" aria-label={title}>
            <div className="mb-title">{title}</div>
            <div className="mb-body">
              <span className={`mb-icon mb-${pending.kind}`} aria-hidden="true">
                {ICONS[pending.kind]}
              </span>
              <p className="mb-message">{pending.message}</p>
            </div>
            <div className="mb-buttons">
              {pending.kind === "confirm" ? (
                <>
                  <button ref={pending.isDefaultNo ? undefined : defaultButton} onClick={() => close(true)}>
                    はい
                  </button>
                  <button ref={pending.isDefaultNo ? defaultButton : undefined} onClick={() => close(false)}>
                    いいえ
                  </button>
                </>
              ) : (
                <button ref={defaultButton} onClick={() => close(true)}>
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Context.Provider>
  );
}

export function useMessageBox(): MessageBoxApi {
  const api = useContext(Context);
  if (api === null) {
    throw new Error("MessageBoxProvider の中で使ってください。");
  }
  return api;
}

"use client";

import { useMemo, useState } from "react";

const WALLET = "TKRawtJus19nWkeRx2s5eNuSQgaL5tr3hh";
const CURRENCY = "USDT";
const NETWORK = "TRC20";

export function SupportButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const qrUrl = useMemo(() => {
    const payload = `${CURRENCY} ${NETWORK} ${WALLET}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=12&data=${encodeURIComponent(payload)}`;
  }, []);

  async function copyWallet() {
    await window.navigator.clipboard.writeText(WALLET);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <>
      <button
        className="inline-flex h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        Support
      </button>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">
                  Support development
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  If this product helps your lead workflow, you can support more development time.
                </p>
              </div>
              <button
                aria-label="Close support popup"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-xl text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
                onClick={() => setIsOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex justify-center rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="USDT TRC20 support wallet QR code"
                className="h-[260px] w-[260px]"
                height={260}
                src={qrUrl}
                width={260}
              />
            </div>

            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                {CURRENCY} · {NETWORK}
              </p>
              <p className="mt-2 break-all text-sm font-semibold text-slate-950 dark:text-slate-100">
                {WALLET}
              </p>
            </div>

            <button
              className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-md bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-800"
              onClick={() => void copyWallet()}
              type="button"
            >
              {copied ? "Copied" : "Copy wallet"}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

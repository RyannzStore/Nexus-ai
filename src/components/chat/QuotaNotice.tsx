"use client";

import { Hourglass, X } from "lucide-react";
import { useEffect, useState } from "react";
import { formatWait } from "@/lib/chat/client";
import type { Quota } from "./ChatContext";

export function QuotaNotice({ quota, onDismiss }: { quota: Quota; onDismiss: () => void }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = quota.until ? Math.ceil((quota.until - now) / 1000) : null;

  useEffect(() => {
    if (left !== null && left <= 0) onDismiss();
  }, [left, onDismiss]);

  return (
    <div className="quota" role="alert">
      <Hourglass size={18} className="mt-0.5 flex-none" />
      <div className="flex-1">
        <p>{quota.message}</p>
        {left !== null && left > 0 && <p className="mt-1 opacity-80">Bisa dicoba lagi dalam {formatWait(left)}.</p>}
      </div>
      <button type="button" className="icon-btn !h-8 !w-8" aria-label="Tutup pemberitahuan" onClick={onDismiss}>
        <X size={15} />
      </button>
    </div>
  );
}

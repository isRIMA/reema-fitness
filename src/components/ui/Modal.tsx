"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center">
      <button className="absolute inset-0 cursor-default" aria-label="إغلاق" onClick={onClose} />
      <div
        className={`card relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-t-[32px] p-4 sm:rounded-[32px] sm:p-5 ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-teal-deep"
            onClick={onClose}
            type="button"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

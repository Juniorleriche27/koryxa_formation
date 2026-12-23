"use client";

import { Download } from "lucide-react";
import { usePwaInstall } from "./PwaProvider";

export default function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const { canInstall, triggerInstall } = usePwaInstall();

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={triggerInstall}
      title="Installer KORYXA comme application (Mobile & PC)"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 font-bold text-[#008b58] shadow-xs transition hover:border-[#00a86b] hover:bg-[#00a86b] hover:text-white active:scale-95 ${
        compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
      }`}
    >
      <Download size={14} className="shrink-0" />
      <span className="hidden sm:inline">Installer l&apos;app</span>
      <span className="sm:hidden">App</span>
    </button>
  );
}

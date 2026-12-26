"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Code2 } from "lucide-react";
import Footer from "@/components/layout/Footer";
import PythonReferenceExplorer from "@/components/python/PythonReferenceExplorer";

export default function MementoPythonPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2545] flex flex-col antialiased">
      {/* Header épuré identique à /formation-gratuite */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="kx-container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 transition hover:opacity-90">
            <span className="flex h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              <Image
                src="/assets/brand/koryxa-formation-logo.webp"
                alt="KORYXA"
                width={32}
                height={32}
                className="h-full w-full object-contain"
              />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black tracking-tight text-[#0B2545]">
                KORY<span className="text-[#00a86b]">XA</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-500">Pôle Formation</span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-[#008b58]">
              <Code2 size={13} /> Mémento 100 % Offert
            </span>
            <Link
              href="/mementos"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#008b58] transition"
            >
              <ArrowLeft size={14} /> Tous les mémentos
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-14">
        <PythonReferenceExplorer showHero />
      </main>

      <Footer />
    </div>
  );
}

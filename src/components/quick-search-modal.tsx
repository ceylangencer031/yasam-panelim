"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckSquare,
  CreditCard,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { formatCurrency, formatDateTr } from "@/modules/finance/format";

interface QuickSearchItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  group: "Sayfa" | "Hesap" | "İşlem" | "Görev";
}

const STATIC_PAGES: QuickSearchItem[] = [
  { id: "p-panel", title: "Ana Sayfa", subtitle: "Genel özet paneli", href: "/panel", group: "Sayfa" },
  { id: "p-nobet", title: "Nöbet Çizelgesi", subtitle: "Nöbetim, şef ve saat hesabı", href: "/nobet", group: "Sayfa" },
  { id: "p-todo", title: "Yapılacaklar & Market", subtitle: "Alışveriş ve görev listesi", href: "/yapilacaklar", group: "Sayfa" },
  { id: "p-spor", title: "Maçlar & Formula 1", subtitle: "Canlı skor ve fikstür", href: "/spor", group: "Sayfa" },
  { id: "p-pc", title: "Bilgisayarım", subtitle: "Donanım ve sürücü takibi", href: "/bilgisayar", group: "Sayfa" },
  { id: "p-kesfet", title: "Keşfet", subtitle: "Oyun, film ve dizi", href: "/kesfet", group: "Sayfa" },
  { id: "p-hava", title: "Hava Durumu", subtitle: "Rüzgâr ve 5 günlük tahmin", href: "/hava-durumu", group: "Sayfa" },
  { id: "p-finans", title: "Finans Merkezi", subtitle: "Hesaplar, taksitler, bütçeler", href: "/finans", group: "Sayfa" },
  { id: "p-taksit", title: "Taksitler", subtitle: "Finans → Taksit planları", href: "/finans?sekme=installments", group: "Sayfa" },
  { id: "p-butce", title: "Bütçeler", subtitle: "Finans → Kategori limitleri", href: "/finans?sekme=budgets", group: "Sayfa" },
  { id: "p-profil", title: "Profil & Ayarlar", subtitle: "Tema ve görünüm", href: "/profil", group: "Sayfa" },
];

export function QuickSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const { accounts, transactions, todos, currency } = useAppData();

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dynamicItems: QuickSearchItem[] = [
      ...accounts.map((a) => ({
        id: `acc-${a.id}`,
        title: a.name,
        subtitle: formatCurrency(a.balance, currency),
        href: `/finans/hesap/${a.id}`,
        group: "Hesap" as const,
      })),
      ...todos
        .filter((t) => !t.isDone)
        .slice(0, 20)
        .map((t) => ({
          id: `todo-${t.id}`,
          title: t.title,
          subtitle:
            t.listType === "shopping"
              ? "Market listesi"
              : t.listType === "reminder"
                ? "Hatırlatıcı"
                : "Yapılacaklar",
          href: "/yapilacaklar",
          group: "Görev" as const,
        })),
      ...transactions.slice(0, 30).map((t) => ({
        id: `tx-${t.id}`,
        title: t.title || t.note || "Finans işlemi",
        subtitle: `${formatCurrency(t.amount, currency)} · ${formatDateTr(t.transaction_date)}`,
        href: "/finans?sekme=transactions",
        group: "İşlem" as const,
      })),
    ];

    const pool = [...STATIC_PAGES, ...dynamicItems];
    if (!q) return pool.slice(0, 10);
    return pool
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [accounts, currency, query, todos, transactions]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-3 pt-16 backdrop-blur-sm sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-default)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Sayfa, hesap, işlem veya görev ara..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Sonuç bulunamadı.
            </p>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  setQuery("");
                  router.push(item.href);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                    {item.group === "Hesap" ? (
                      <CreditCard className="h-3.5 w-3.5" />
                    ) : item.group === "Görev" ? (
                      <CheckSquare className="h-3.5 w-3.5" />
                    ) : item.group === "İşlem" ? (
                      <Wallet className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-[var(--bg-page)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

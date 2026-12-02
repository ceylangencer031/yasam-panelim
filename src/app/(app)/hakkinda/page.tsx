"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  TrendingUp,
  Cpu,
  Wind,
  Trophy,
  Gamepad2,
  Wallet,
  CheckSquare,
  SlidersHorizontal,
  Sparkles,
  Lock,
  Smartphone,
} from "lucide-react";
import { APP_CONFIG } from "@/core/config/app";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Özel Güvenlik Nöbet Çizelgesi & Vardiyamdaki Nöbetçi Şef",
    href: "/nobet",
    description:
      "Bugün hangi nöbette olduğunuzu, sizinle aynı vardiyada (Gündüz veya Gece) görevli nöbetçi şefi ve sıradaki nöbetinizi üst bantta ve Nöbetim kartında görürsünüz. Kaydırmasız tam ekran çizelge, aylık saat hesabı, geçmiş dönem arşivi ve fotoğrafla / Excel ile otomatik liste aktarma destekler.",
  },
  {
    icon: CheckSquare,
    title: "Yapılacaklar, Market & Hatırlatıcı Listesi",
    href: "/yapilacaklar",
    description:
      "Market alışverişlerinizi (ör. yumurta, süt), günlük işlerinizi ve saatli hatırlatıcılarınızı saniyeler içinde ekleyin, tamamladığınızda tek tıkla Alındı / Yapıldı işaretleyin.",
  },
  {
    icon: Cpu,
    title: "Bilgisayarım (Canlı Parça Değerleri & Otomatik Yazılım Kontrolü)",
    href: "/bilgisayar",
    description:
      "Ceylan Gencer ve Mustafa Gencer sistemlerindeki her parçanın canlı Türkiye piyasa değerini izler. Tek tıkla inen güvenli Windows tarayıcısı ile bilgisayarınızda yüklü sürücü ve yazılımların hangilerinin Güncel, hangilerinin Güncelleme Gerekli olduğunu otomatik raporlar.",
  },
  {
    icon: Wind,
    title: "Detaylı Hava Durumu & Rüzgâr Pusulası",
    href: "/hava-durumu",
    description:
      "Birden fazla il/ilçe için anlık hava, dönen rüzgâr pusulası, sürekli rüzgâr hızı, ani rüzgâr hamlesi (gust), 24 saatlik rüzgâr ve sıcaklık grafikleri, önümüzdeki 5 gün tahmini ile gerçekleşmiş son 5 gün gözlemlerini ayrı ayrı sunar.",
  },
  {
    icon: Trophy,
    title: "Maçlar, Yayın Kanalları & Formula 1",
    href: "/spor",
    description:
      "Süper Lig, 1. Lig, UEFA kupaları ve 5 büyük Avrupa liginde canlı skorlar, önümüzdeki 5 gün fikstürü, önemli maçların Türkiye saati ve yayın kanalları, favori takım takibi ve tüm sezon Formula 1 yarış takvimi.",
  },
  {
    icon: Gamepad2,
    title: "Oyun Fırsatları, Film & Dizi Keşfet",
    href: "/kesfet",
    description:
      "Epic Games haftalık ücretsiz oyunları, Steam & Epic'te indirime giren yüksek puanlı önemli oyunlar, yakında çıkacak oyunlar ile dijitale yeni düşen güncel filmler ve diziler.",
  },
  {
    icon: Wallet,
    title: "Finans: Canlı Piyasalar, Döviz/Altın/Fon, Hesaplar & OCR",
    href: "/finans",
    description:
      "Canlı Dolar, Euro, Gram Altın ve Bitcoin kurlarını izleyin; bankalarınızdaki Dolar, Gram Altın, Euro, BTC ve TEFAS fonlarınızı canlı TL değeriyle takip edin; banka ekran görüntüsü yükleyerek harcama ve taksitleri otomatik kaydedin.",
  },
  {
    icon: TrendingUp,
    title: "Canlı Piyasalar & Portföy Takibi",
    href: "/finans",
    description:
      "Finans bölümünde yer alan canlı piyasa bandı sayesinde döviz, gram altın ve Bitcoin varlıklarınızın toplam TL karşılığı ve kâr/zarar durumu otomatik hesaplanır.",
  },
  {
    icon: SlidersHorizontal,
    title: "Üst Menü & Ana Sayfa Sıralama + iPhone (iOS) / Klasik Tema",
    href: "/profil",
    description:
      "Özelleştir penceresinden istemediğiniz bölümleri kapatın, hem üst menü çubuğunun hem Ana Sayfa'nın sırasını değiştirin; iPhone (iOS) teması ile Klasik tema arasında dilediğiniz an geçiş yapın.",
  },
];

export default function AboutPage() {
  return (
    <div className="space-y-6">
      {/* Üst Marka & Tanıtım Kartı */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Image
            src="/icons/icon-192.png"
            alt={APP_CONFIG.name}
            width={64}
            height={64}
            className="rounded-2xl shadow-md"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {APP_CONFIG.name}
              </h1>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
                v{APP_CONFIG.version}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {APP_CONFIG.tagline}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Sayfa Yapımcısı:{" "}
              <strong className="text-[var(--text-primary)]">
                {APP_CONFIG.creator}
              </strong>
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <strong>{APP_CONFIG.name}</strong>; günlük hayatta ihtiyaç duyulan
          nöbet takibi, canlı piyasalar, bilgisayar donanım ve sürücü takibi,
          detaylı hava ve rüzgâr durumu, maçlar, Formula 1, oyun fırsatları,
          film-dizi, yapılacaklar listesi ve kişisel finansı tek bir hızlı,
          sade ve reklamsız çatı altında birleştiren kişisel yaşam merkezidir.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-page)] p-3 text-xs">
            <Lock className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">
              Kişiye özel tam veri izolasyonu (RLS)
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-page)] p-3 text-xs">
            <Smartphone className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">
              iPhone, Android ve Bilgisayar tam uyumlu
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-page)] p-3 text-xs">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">
              Fotoğraftan otomatik çizelge &amp; harcama okuma
            </span>
          </div>
        </div>
      </section>

      {/* Modül Modül Detaylı Açıklamalar */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Bu Sayfa Ne İşe Yarar? (Tüm Özellikler)
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Link
                key={f.title}
                href={f.href}
                prefetch
                className="group rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--accent)]"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {f.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {f.description}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

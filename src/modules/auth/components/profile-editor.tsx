"use client";

import Image from "next/image";
import { useActionState, useState, useTransition } from "react";
import {
  Camera,
  Trash2,
  MapPin,
  Search,
  Star,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Bell,
  Palette,
} from "lucide-react";
import { APP_CONFIG } from "@/core/config/app";
import type { ProfileRow, SavedLocationRow } from "@/core/types/database";
import { createBrowserSupabaseClient } from "@/core/supabase/client";
import { useTheme } from "@/components/theme-provider";
import {
  deleteLocationAction,
  saveLocationAction,
  setDefaultLocationAction,
  updateAvatarUrlAction,
  updateProfileAction,
  type ActionState,
} from "@/modules/auth/actions";
import { useAppData } from "@/core/store/app-data-provider";

interface LocationSearchItem {
  id: number;
  name: string;
  label: string;
  district: string | null;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

const initialState: ActionState = { status: "idle", message: "" };

export function ProfileEditor({
  userId,
  userEmail,
  profile,
  locations,
}: {
  userId: string;
  userEmail: string;
  profile: ProfileRow;
  locations: SavedLocationRow[];
}) {
  const { setTheme, uiStyle, setUiStyle } = useTheme();
  const { refreshAll } = useAppData();
  const [profileState, formAction, isSavingProfile] = useActionState(
    async (prevState: ActionState, formData: FormData) => {
      const res = await updateProfileAction(prevState, formData);
      if (res.status === "success") {
        await refreshAll();
      }
      return res;
    },
    initialState
  );

  // Profil fotoğrafı durumu
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [avatarStatus, setAvatarStatus] = useState<ActionState>(initialState);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Konum arama durumu
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<LocationSearchItem[]>([]);
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [locationStatus, setLocationStatus] = useState<ActionState>(initialState);
  const [isMutatingLocation, startLocationTransition] = useTransition();

  const displayName = profile.full_name?.trim() || userEmail.split("@")[0];
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  async function handleAvatarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setAvatarStatus({
        status: "error",
        message: "Lütfen yalnızca resim dosyası (JPG, PNG, WebP) seçin.",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarStatus({
        status: "error",
        message: "Profil fotoğrafı en fazla 2 MB boyutunda olabilir.",
      });
      return;
    }

    setUploadingAvatar(true);
    setAvatarStatus(initialState);

    try {
      const supabase = createBrowserSupabaseClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${userId}/avatar.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const cacheBustedUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      const result = await updateAvatarUrlAction(cacheBustedUrl);
      if (result.status === "success") {
        setAvatarUrl(cacheBustedUrl);
        await refreshAll();
      }
      setAvatarStatus(result);
    } catch (err) {
      setAvatarStatus({
        status: "error",
        message:
          err instanceof Error
            ? `Fotoğraf yüklenemedi: ${err.message}`
            : "Fotoğraf yüklenirken bir hata oluştu.",
      });
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function handleAvatarRemove() {
    setUploadingAvatar(true);
    const result = await updateAvatarUrlAction(null);
    if (result.status === "success") {
      setAvatarUrl(null);
      await refreshAll();
    }
    setAvatarStatus(result);
    setUploadingAvatar(false);
  }

  async function handleLocationSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLocationStatus({
        status: "error",
        message: "Arama yapmak için en az 2 karakter girin (ör. Kadıköy, Ankara).",
      });
      return;
    }

    setSearchingLocation(true);
    setLocationStatus(initialState);

    try {
      const res = await fetch(
        `/api/locations/search?q=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as {
        results?: LocationSearchItem[];
        error?: string;
      };
      if (!res.ok) {
        setLocationStatus({
          status: "error",
          message: data.error ?? "Konum araması başarısız oldu.",
        });
        setSearchResults([]);
      } else {
        setSearchResults(data.results ?? []);
        if ((data.results ?? []).length === 0) {
          setLocationStatus({
            status: "error",
            message: `"${trimmed}" için eşleşen şehir veya ilçe bulunamadı.`,
          });
        }
      }
    } catch {
      setLocationStatus({
        status: "error",
        message: "Konum servisine erişilemedi. İnternet bağlantınızı kontrol edin.",
      });
    } finally {
      setSearchingLocation(false);
    }
  }

  function handleSaveLocation(item: LocationSearchItem) {
    startLocationTransition(async () => {
      const result = await saveLocationAction({
        name: item.name,
        district: item.district,
        city: item.city,
        country: item.country,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone,
        isDefault: locations.length === 0,
      });
      setLocationStatus(result);
      if (result.status === "success") {
        setSearchResults([]);
        setSearchQuery("");
        await refreshAll();
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Profil Fotoğrafı Bölümü */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Profil Fotoğrafı
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Fotoğrafınız yalnızca kendi klasörünüzde güvenle saklanır (en fazla 2 MB).
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-5">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={displayName}
              width={72}
              height={72}
              unoptimized
              className="h-18 w-18 rounded-full border border-[var(--border-default)] object-cover"
            />
          ) : (
            <div className="flex h-18 w-18 items-center justify-center rounded-full bg-[var(--accent)] text-xl font-bold text-white">
              {initials || "K"}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="avatar-file-input"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              {uploadingAvatar ? "Yükleniyor..." : "Fotoğraf Yükle"}
            </label>
            <input
              id="avatar-file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarUpload}
              disabled={uploadingAvatar}
              className="hidden"
            />

            {avatarUrl && (
              <button
                type="button"
                onClick={handleAvatarRemove}
                disabled={uploadingAvatar}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Kaldır
              </button>
            )}
          </div>
        </div>

        {avatarStatus.status !== "idle" && avatarStatus.message && (
          <p
            className={`mt-4 text-sm font-medium ${
              avatarStatus.status === "error"
                ? "text-[var(--danger)]"
                : "text-[var(--success)]"
            }`}
          >
            {avatarStatus.message}
          </p>
        )}
      </section>

      {/* 2. Kişisel Bilgiler, Tema, Para Birimi ve Bildirim Ayarları */}
      <form
        action={formAction}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-6"
      >
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Hesap ve Uygulama Tercihleri
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Yaptığınız değişiklikler tüm cihazlarınıza otomatik olarak yansır.
          </p>
        </div>

        {profileState.status !== "idle" && profileState.message && (
          <div
            role={profileState.status === "error" ? "alert" : "status"}
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
              profileState.status === "error"
                ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
            }`}
          >
            {profileState.status === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{profileState.message}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-fullname"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Ad Soyad
            </label>
            <input
              id="profile-fullname"
              name="fullName"
              type="text"
              required
              defaultValue={profile.full_name}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-email"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              E-posta Adresi
            </label>
            <input
              id="profile-email"
              type="email"
              value={userEmail}
              disabled
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-muted)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-currency"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Varsayılan Para Birimi
            </label>
            <select
              id="profile-currency"
              name="defaultCurrency"
              defaultValue={profile.default_currency}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {APP_CONFIG.supportedCurrencies.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.symbol} — {cur.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-theme"
              className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <Palette className="h-4 w-4 text-[var(--text-muted)]" />
              Görünüm Teması
            </label>
            <select
              id="profile-theme"
              name="theme"
              defaultValue={profile.theme}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "light" || v === "dark" || v === "system") {
                  setTheme(v);
                }
              }}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="system">Cihaz Ayarına Göre (Otomatik)</option>
              <option value="light">Açık Tema</option>
              <option value="dark">Koyu Tema</option>
            </select>
          </div>
        </div>

        {/* Arayüz Stili (iPhone iOS vs Klasik Tema) */}
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Arayüz Stili (iPhone / Klasik Tema)
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                iPhone tarzı cam efektli ve akıcı geçişli tema ile önceki klasik
                tasarım arasında dilediğiniz zaman geçiş yapın.
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
              <button
                type="button"
                onClick={() => setUiStyle("ios")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  uiStyle === "ios"
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                iPhone (iOS) Tema
              </button>
              <button
                type="button"
                onClick={() => setUiStyle("classic")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  uiStyle === "classic"
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Klasik Tema
              </button>
            </div>
          </div>
        </div>

        {/* Bildirim Tercihleri */}
        <div className="border-t border-[var(--border-default)] pt-5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Bildirim ve Hatırlatma Tercihleri
            </h3>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              {
                name: "creditCardDue",
                label: "Kredi kartı son ödeme tarihi hatırlatmaları",
                checked: profile.notification_settings?.credit_card_due ?? true,
              },
              {
                name: "installmentDue",
                label: "Taksit ödeme hatırlatmaları",
                checked: profile.notification_settings?.installment_due ?? true,
              },
              {
                name: "debtDue",
                label: "Borç ödeme hatırlatmaları",
                checked: profile.notification_settings?.debt_due ?? true,
              },
              {
                name: "favoriteTeamMatch",
                label: "Favori takım maç bildirimleri",
                checked:
                  profile.notification_settings?.favorite_team_match ?? true,
              },
              {
                name: "weatherAlert",
                label: "Önemli hava durumu uyarıları",
                checked: profile.notification_settings?.weather_alert ?? true,
              },
            ].map((toggle) => (
              <label
                key={toggle.name}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-3 text-sm text-[var(--text-primary)] cursor-pointer"
              >
                <input
                  type="checkbox"
                  name={toggle.name}
                  defaultChecked={toggle.checked}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>{toggle.label}</span>
              </label>
            ))}

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-3">
              <label
                htmlFor="reminder-days-before"
                className="text-sm text-[var(--text-primary)]"
              >
                Kaç gün önceden hatırlat?
              </label>
              <input
                id="reminder-days-before"
                name="reminderDaysBefore"
                type="number"
                min={1}
                max={14}
                defaultValue={
                  profile.notification_settings?.reminder_days_before ?? 3
                }
                className="w-16 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-center font-mono text-sm text-[var(--text-primary)] tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--border-default)] pt-5">
          <button
            id="btn-save-profile"
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {isSavingProfile ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Kaydediliyor...
              </>
            ) : (
              "Değişiklikleri Kaydet"
            )}
          </button>
        </div>
      </form>

      {/* 3. Kayıtlı Konumlar (Hava Durumu ve Ana Sayfa için) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Konum Seçimi ve Kayıtlı Şehirler
          </h2>
        </div>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          İl veya ilçe arayıp kaydedebilirsiniz. Seçtiğiniz varsayılan konum ana
          sayfada ve hava durumu modülünde kullanılır.
        </p>

        <form onSubmit={handleLocationSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="location-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="İl veya ilçe ara (ör. Kadıköy, Çankaya, İzmir)"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <button
            id="btn-search-location"
            type="submit"
            disabled={searchingLocation}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {searchingLocation ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Ara"
            )}
          </button>
        </form>

        {locationStatus.status !== "idle" && locationStatus.message && (
          <p
            className={`mt-3 text-sm font-medium ${
              locationStatus.status === "error"
                ? "text-[var(--danger)]"
                : "text-[var(--success)]"
            }`}
          >
            {locationStatus.message}
          </p>
        )}

        {searchResults.length > 0 && (
          <div className="mt-3 divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
            {searchResults.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {item.name}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.label}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isMutatingLocation}
                  onClick={() => handleSaveLocation(item)}
                  className="rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
                >
                  Ekle
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 space-y-2">
          {locations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-sm text-[var(--text-muted)]">
              Henüz kayıtlı konumunuz yok. Yukarıdan il veya ilçe arayarak
              ekleyebilirsiniz.
            </p>
          ) : (
            locations.map((loc) => (
              <div
                key={loc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {loc.name}
                      {loc.is_default && (
                        <span className="ml-2 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                          Varsayılan
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {loc.country} · {loc.latitude.toFixed(2)},{" "}
                      {loc.longitude.toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!loc.is_default && (
                    <button
                      type="button"
                      disabled={isMutatingLocation}
                      onClick={() =>
                        startLocationTransition(async () => {
                          const res = await setDefaultLocationAction(loc.id);
                          setLocationStatus(res);
                          if (res.status === "success") {
                            await refreshAll();
                          }
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Varsayılan Yap
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isMutatingLocation}
                    onClick={() =>
                      startLocationTransition(async () => {
                        const res = await deleteLocationAction(loc.id);
                        setLocationStatus(res);
                        if (res.status === "success") {
                          await refreshAll();
                        }
                      })
                    }
                    aria-label={`${loc.name} konumunu sil`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Sil
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

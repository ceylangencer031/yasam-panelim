"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import {
  forgotPasswordAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  type ActionState,
} from "@/modules/auth/actions";

const initialState: ActionState = { status: "idle", message: "" };

function StatusBanner({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) return null;

  const isError = state.status === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
        isError
          ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{state.message}</span>
    </div>
  );
}

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string;
  initialError?: string;
}) {
  const loginInitialState: ActionState = initialError
    ? { status: "error", message: initialError }
    : initialState;
  const [state, formAction, isPending] = useActionState(
    signInAction,
    loginInitialState
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Hesabınıza Giriş Yapın
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tüm cihazlarınızda senkronize kişisel yaşam panelinize erişin.
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={nextPath ?? "/panel"} />

        <StatusBanner state={state} />

        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            E-posta Adresi
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="ornek@eposta.com"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Şifre
            </label>
            <Link
              href="/sifremi-unuttum"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Şifremi Unuttum
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="••••••••"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          id="btn-login-submit"
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Giriş Yapılıyor...
            </>
          ) : (
            <>
              Giriş Yap
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
        Henüz hesabınız yok mu?{" "}
        <Link
          href="/kayit"
          className="font-semibold text-[var(--accent)] hover:underline"
        >
          Ücretsiz Kayıt Olun
        </Link>
      </p>
    </div>
  );
}

export function SignupForm() {
  const [state, formAction, isPending] = useActionState(
    signUpAction,
    initialState
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Ücretsiz Hesap Oluşturun
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Verileriniz yalnızca size özel saklanır ve diğer kullanıcılarla asla
          paylaşılmaz.
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <StatusBanner state={state} />

        <div className="space-y-1.5">
          <label
            htmlFor="signup-name"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Ad Soyad
          </label>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            placeholder="Örn. Ahmet Yılmaz"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-email"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            E-posta Adresi
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="ornek@eposta.com"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Şifre (En az 8 karakter)
          </label>
          <div className="relative">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="En az 8 karakter"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-confirm-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Şifre Tekrar
          </label>
          <input
            id="signup-confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Şifrenizi tekrar girin"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <button
          id="btn-signup-submit"
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Hesap Oluşturuluyor...
            </>
          ) : (
            <>
              Hesap Oluştur
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
        Zaten bir hesabınız var mı?{" "}
        <Link
          href="/giris"
          className="font-semibold text-[var(--accent)] hover:underline"
        >
          Giriş Yapın
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    forgotPasswordAction,
    initialState
  );

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Şifre Sıfırlama
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Kayıtlı e-posta adresinizi girin, yeni şifre belirleme bağlantısını
          gönderelim.
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <StatusBanner state={state} />

        <div className="space-y-1.5">
          <label
            htmlFor="forgot-email"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            E-posta Adresi
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="ornek@eposta.com"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <button
          id="btn-forgot-submit"
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Gönderiliyor...
            </>
          ) : (
            "Sıfırlama Bağlantısı Gönder"
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
        <Link
          href="/giris"
          className="font-semibold text-[var(--accent)] hover:underline"
        >
          Giriş Ekranına Dön
        </Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    initialState
  );

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Yeni Şifre Belirleyin
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Hesabınız için güçlü, en az 8 karakterli yeni bir şifre girin.
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <StatusBanner state={state} />

        <div className="space-y-1.5">
          <label
            htmlFor="reset-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Yeni Şifre
          </label>
          <input
            id="reset-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="En az 8 karakter"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reset-confirm"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Yeni Şifre Tekrar
          </label>
          <input
            id="reset-confirm"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Yeni şifrenizi tekrar girin"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <button
          id="btn-reset-submit"
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Güncelleniyor...
            </>
          ) : (
            "Şifremi Güncelle"
          )}
        </button>
      </form>

      {state.status === "success" && (
        <div className="mt-4 text-center">
          <Link
            href="/panel"
            className="text-sm font-semibold text-[var(--accent)] hover:underline"
          >
            Kontrol Paneline Git →
          </Link>
        </div>
      )}
    </div>
  );
}

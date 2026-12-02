"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Loader2, Lock } from "lucide-react";
import { pinSignInAction, type ActionState } from "@/modules/auth/actions";

const USERS = [
  { key: "mustafa", name: "Mustafa Gencer", initials: "MG" },
  { key: "ceylan", name: "Ceylan Gencer", initials: "CG" },
] as const;

const initialState: ActionState = { status: "idle", message: "" };

export function PinLoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string;
  initialError?: string;
}) {
  const [selectedUser, setSelectedUser] = useState<"mustafa" | "ceylan">(
    "ceylan"
  );
  const [pin, setPin] = useState("");

  const loginInitial: ActionState = initialError
    ? { status: "error", message: initialError }
    : initialState;

  const [state, formAction, isPending] = useActionState(
    pinSignInAction,
    loginInitial
  );

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8">
      <div className="text-center">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Kullanıcı Seçin
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Devam etmek için isminize tıklayıp 4 haneli şifrenizi girin.
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-5">
        <input type="hidden" name="userKey" value={selectedUser} />
        <input type="hidden" name="next" value={nextPath ?? "/panel"} />

        {/* 2 Kullanıcı Seçimi */}
        <div className="grid grid-cols-2 gap-3">
          {USERS.map((u) => {
            const active = selectedUser === u.key;
            return (
              <button
                key={u.key}
                id={`select-user-${u.key}`}
                type="button"
                onClick={() => {
                  setSelectedUser(u.key);
                  setPin("");
                }}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-page)]"
                }`}
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {u.initials}
                </span>
                <span className="text-sm font-medium">{u.name}</span>
              </button>
            );
          })}
        </div>

        {/* 4 Haneli Şifre Alanı */}
        <div className="space-y-1.5">
          <label
            htmlFor="pin-input"
            className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-muted)]"
          >
            <Lock className="h-3.5 w-3.5" />
            4 Haneli Şifre
          </label>
          <input
            id="pin-input"
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            autoComplete="one-time-code"
            required
            value={pin}
            onChange={(e) =>
              setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
            placeholder="••••"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-3 text-center text-2xl font-semibold tracking-[0.6em] text-[var(--text-primary)] placeholder:tracking-[0.4em] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {state.status === "error" && state.message && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{state.message}</span>
          </div>
        )}

        <button
          id="btn-pin-login"
          type="submit"
          disabled={isPending || pin.length !== 4}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Giriş Yapılıyor...
            </>
          ) : (
            "Giriş Yap"
          )}
        </button>
      </form>
    </div>
  );
}

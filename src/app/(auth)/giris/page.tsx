import type { Metadata } from "next";
import { PinLoginForm } from "@/modules/auth/components/pin-login-form";

export const metadata: Metadata = {
  title: "Giriş",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="space-y-4">
      <PinLoginForm nextPath={params.next} initialError={params.error} />
      <p className="text-center text-xs text-[var(--text-muted)]">
        Sayfa Yapımcısı:{" "}
        <strong className="font-semibold text-[var(--text-primary)]">
          Ceylan GENCER
        </strong>
      </p>
    </div>
  );
}

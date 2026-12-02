import Image from "next/image";
import { APP_CONFIG } from "@/core/config/app";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-page)] px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <Image
          src="/icons/icon-192.png"
          alt={APP_CONFIG.name}
          width={56}
          height={56}
          className="rounded-2xl shadow-md"
        />
        <div>
          <span className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {APP_CONFIG.name}
          </span>
          <p className="text-xs text-[var(--text-muted)]">
            {APP_CONFIG.tagline}
          </p>
        </div>
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}

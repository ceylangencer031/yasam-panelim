"use client";

import { useAppData } from "@/core/store/app-data-provider";
import { BackupAndSecurityPanel } from "@/modules/auth/components/backup-and-security-panel";
import { ProfileEditor } from "@/modules/auth/components/profile-editor";

export default function ProfilePage() {
  const { user, profile, locations, loading } = useAppData();

  if (loading || !user || !profile) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-7 w-44 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-48 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Profil ve Ayarlar
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Kişisel bilgilerinizi, profil fotoğrafınızı, konumunuzu, para
          biriminizi ve temanızı yönetin.
        </p>
      </div>

      <ProfileEditor
        userId={user.id}
        userEmail={user.email}
        profile={profile}
        locations={locations}
      />

      <BackupAndSecurityPanel />
    </div>
  );
}

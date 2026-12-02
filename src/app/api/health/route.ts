import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/core/config/app";
import {
  getSupabasePublicEnv,
  getSupabaseServiceRoleKey,
} from "@/core/supabase/env";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { logEvent } from "@/core/logging/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  const { isConfigured } = getSupabasePublicEnv();
  const serviceRoleConfigured = Boolean(getSupabaseServiceRoleKey());

  if (!isConfigured) {
    return NextResponse.json({
      status: "ok",
      app: APP_CONFIG.name,
      version: APP_CONFIG.version,
      phase: "Faz 4 — Hava Durumu Modülü",
      supabase: {
        configured: false,
        serviceRoleConfigured,
        connected: false,
        schemaReady: false,
        message:
          "Supabase bağlantı anahtarları (.env.local) henüz girilmedi. supabase/README.md rehberini izleyin.",
      },
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true });

    if (error) {
      const missingTable =
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message.includes("Could not find the table");

      logEvent({
        level: "warn",
        module: "health",
        message: "Supabase sağlık kontrolünde şema veya bağlantı uyarısı",
        metadata: { code: error.code, detail: error.message },
      });

      return NextResponse.json({
        status: "ok",
        app: APP_CONFIG.name,
        version: APP_CONFIG.version,
        phase: "Faz 4 — Hava Durumu Modülü",
        supabase: {
          configured: true,
          serviceRoleConfigured,
          connected: true,
          schemaReady: !missingTable,
          message: missingTable
            ? "Supabase bağlantısı kuruldu ancak tablolar henüz oluşturulmadı. 0001_initial_schema.sql dosyasını SQL Editor'de çalıştırın."
            : `Bağlantı yanıtı alındı (${error.code ?? "bilgi"}).`,
        },
        timestamp: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      status: "ok",
      app: APP_CONFIG.name,
      version: APP_CONFIG.version,
      phase: "Faz 4 — Hava Durumu Modülü",
      supabase: {
        configured: true,
        serviceRoleConfigured,
        connected: true,
        schemaReady: true,
        message: "Supabase bağlantısı ve veritabanı şeması hazır.",
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Bilinmeyen bağlantı hatası";
    logEvent({
      level: "error",
      module: "health",
      message: "Supabase sağlık kontrolü başarısız",
      metadata: { error: errorMessage },
    });

    return NextResponse.json(
      {
        status: "degraded",
        app: APP_CONFIG.name,
        version: APP_CONFIG.version,
        phase: "Faz 4 — Hava Durumu Modülü",
        supabase: {
          configured: true,
          serviceRoleConfigured,
          connected: false,
          schemaReady: false,
          message: `Supabase sunucusuna ulaşılamadı: ${errorMessage}`,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}

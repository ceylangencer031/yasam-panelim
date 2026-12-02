import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "./env";

export async function createServerSupabaseClient() {
  const { url, anonKey, isConfigured } = getSupabasePublicEnv();

  if (!isConfigured) {
    throw new Error(
      "Supabase ortam değişkenleri (.env.local) henüz yapılandırılmadı."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Component içinden çağrıldığında cookie yazımı proxy.ts üzerinden yapılır.
        }
      },
    },
  });
}

/**
 * Sadece sunucu tarafında (Route Handler / cron / ortak önbellek yazımı) kullanılır.
 * RLS'yi atladığı için ASLA doğrudan kullanıcı finans verisi okurken kullanılmaz.
 */
export function createServiceSupabaseClient() {
  const { url, isConfigured } = getSupabasePublicEnv();
  const serviceRoleKey = getSupabaseServiceRoleKey();

  if (!isConfigured || !serviceRoleKey) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

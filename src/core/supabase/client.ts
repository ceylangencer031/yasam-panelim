import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

export function createBrowserSupabaseClient() {
  const { url, anonKey, isConfigured } = getSupabasePublicEnv();

  if (!isConfigured) {
    throw new Error(
      "Supabase ortam değişkenleri (.env.local) henüz yapılandırılmadı."
    );
  }

  return createBrowserClient(url, anonKey);
}

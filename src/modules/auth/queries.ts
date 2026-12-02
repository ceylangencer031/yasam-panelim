import { cache } from "react";
import { createServerSupabaseClient } from "@/core/supabase/server";
import type { ProfileRow, SavedLocationRow } from "@/core/types/database";

export interface AuthenticatedContext {
  user: {
    id: string;
    email: string;
    createdAt: string;
  };
  profile: ProfileRow;
  locations: SavedLocationRow[];
}

/**
 * React cache() sayesinde aynı sayfa isteği içinde layout ve page tarafından
 * tekrar çağrıldığında veritabanına ikinci kez sorgu atılmaz.
 */
export const getAuthenticatedContext = cache(
  async (): Promise<AuthenticatedContext | null> => {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const [profileRes, locationsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single<ProfileRow>(),
      supabase
        .from("saved_locations")
        .select("*")
        .eq("user_id", user.id)
        .order("is_default", { ascending: false })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
        .returns<SavedLocationRow[]>(),
    ]);

    let profile = profileRes.data;

    if (!profile) {
      const fallbackName =
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "";
      const { data: inserted } = await supabase
        .from("profiles")
        .insert({ id: user.id, full_name: fallbackName })
        .select("*")
        .single<ProfileRow>();
      profile = inserted;
    }

    if (!profile) {
      return null;
    }

    return {
      user: {
        id: user.id,
        email: user.email ?? "",
        createdAt: user.created_at,
      },
      profile,
      locations: locationsRes.data ?? [],
    };
  }
);

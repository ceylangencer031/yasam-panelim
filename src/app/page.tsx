import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { getSupabasePublicEnv } from "@/core/supabase/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    redirect("/giris");
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session) {
    redirect("/panel");
  }

  redirect("/giris");
}

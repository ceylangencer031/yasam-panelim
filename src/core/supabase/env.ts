const PLACEHOLDER_TOKENS = [
  "PROJE-ID",
  "BURAYA_",
  "your-project",
  "example",
];

function isValidEnvValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_TOKENS.some((token) => trimmed.includes(token));
}

export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const isConfigured =
    isValidEnvValue(url) &&
    isValidEnvValue(anonKey) &&
    url.startsWith("https://");

  return {
    url: url ?? "",
    anonKey: anonKey ?? "",
    isConfigured,
  };
}

export function getSupabaseServiceRoleKey() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return isValidEnvValue(serviceKey) ? serviceKey : null;
}

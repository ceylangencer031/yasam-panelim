import crypto from "crypto";

export type FamilyUserKey = "mustafa" | "ceylan";

export interface FamilyUserConfig {
  key: FamilyUserKey;
  displayName: string;
  initials: string;
  email: string;
}

export const FAMILY_USERS: FamilyUserConfig[] = [
  {
    key: "mustafa",
    displayName: "Mustafa Gencer",
    initials: "MG",
    email: "mustafa.gencer@yasampanelim.app",
  },
  {
    key: "ceylan",
    displayName: "Ceylan Gencer",
    initials: "CG",
    email: "ceylan.gencer@yasampanelim.app",
  },
];

function getExpectedPin(key: FamilyUserKey): string {
  if (key === "mustafa") {
    return (process.env.PIN_MUSTAFA ?? "3258").trim();
  }
  return (process.env.PIN_CEYLAN ?? "1158").trim();
}

export function getFamilyUser(key: string): FamilyUserConfig | null {
  return FAMILY_USERS.find((u) => u.key === key) ?? null;
}

export function verifyUserPin(key: FamilyUserKey, submittedPin: string): boolean {
  const expected = getExpectedPin(key);
  const actual = submittedPin.trim();
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

/**
 * 4 haneli basit PIN'i sunucu tarafında güçlü bir Supabase parolasına dönüştürür.
 * Böylece kullanıcı sadece 4 haneli şifre girerken veritabanında tam RLS kullanıcı
 * izolasyonu korunur.
 */
export function deriveSupabasePassword(key: FamilyUserKey): string {
  const pepper = process.env.PIN_AUTH_PEPPER ?? "yasampanelim_gencer_2026_v1";
  const pin = getExpectedPin(key);
  const hash = crypto
    .createHmac("sha256", pepper)
    .update(`${key}:${pin}`)
    .digest("hex");
  return `Yp!${hash.slice(0, 28)}`;
}

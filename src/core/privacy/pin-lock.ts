export type PinLockScope = "app" | "finance";

export interface PinLockConfig {
  hash: string;
  scope: PinLockScope;
  biometricCredentialId?: string;
}

const PIN_CONFIG_KEY = "yonetim_pin_lock_v1";
const PIN_EVENT = "yonetim-pin-config-change";

function emitPinChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PIN_EVENT));
  }
}

export async function hashPin(pin: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(`yonetim-pin:${pin}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let acc = 0;
  for (let i = 0; i < pin.length; i += 1) {
    acc = (acc * 31 + pin.charCodeAt(i)) >>> 0;
  }
  return `fallback_${acc.toString(16)}`;
}

export function getPinConfig(): PinLockConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PIN_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PinLockConfig>;
    if (!parsed.hash) return null;
    return {
      hash: parsed.hash,
      scope: parsed.scope === "finance" ? "finance" : "app",
      biometricCredentialId: parsed.biometricCredentialId,
    };
  } catch {
    return null;
  }
}

export function savePinConfig(config: PinLockConfig | null) {
  if (typeof window === "undefined") return;
  try {
    if (!config) {
      window.localStorage.removeItem(PIN_CONFIG_KEY);
    } else {
      window.localStorage.setItem(PIN_CONFIG_KEY, JSON.stringify(config));
    }
    emitPinChange();
  } catch {
    // ignore
  }
}

export function subscribePinConfig(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(PIN_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PIN_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.credentials)
  );
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlToBuffer(b64: string): ArrayBuffer {
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = window.atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function registerBiometricCredential(
  userLabel: string
): Promise<string | null> {
  if (!isWebAuthnSupported()) return null;
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "Yönetim" },
        user: {
          id: userId,
          name: userLabel || "kullanici@yonetim.app",
          displayName: userLabel || "Yönetim Kullanıcısı",
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) return null;
    return bufferToBase64Url(cred.rawId);
  } catch {
    return null;
  }
}

export async function verifyBiometricCredential(
  credentialId: string
): Promise<boolean> {
  if (!isWebAuthnSupported() || !credentialId) return false;
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: "public-key",
            id: base64UrlToBuffer(credentialId),
          },
        ],
        userVerification: "required",
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}

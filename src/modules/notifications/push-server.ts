import crypto from "node:crypto";

export interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function base64UrlDecode(input: string): Buffer {
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function base64UrlEncode(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  return b
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function getVapidPublicKey(): string | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return key ? key : null;
}

export function isVapidConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

function buildVapidJwt(
  audience: string,
  subject: string,
  publicKeyB64: string,
  privateKeyB64: string
): string {
  const pubBuf = base64UrlDecode(publicKeyB64);
  const privBuf = base64UrlDecode(privateKeyB64);

  if (pubBuf.length !== 65 || pubBuf[0] !== 0x04 || privBuf.length !== 32) {
    throw new Error("Geçersiz VAPID anahtar formatı.");
  }

  const x = base64UrlEncode(pubBuf.subarray(1, 33));
  const y = base64UrlEncode(pubBuf.subarray(33, 65));
  const d = base64UrlEncode(privBuf);

  const privateKey = crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", x, y, d },
    format: "jwk",
  });

  const header = base64UrlEncode(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const payload = base64UrlEncode(
    JSON.stringify({ aud: audience, exp, sub: subject })
  );
  const unsigned = `${header}.${payload}`;
  const signature = crypto.sign("sha256", Buffer.from(unsigned), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });

  return `${unsigned}.${base64UrlEncode(signature)}`;
}

function encryptWebPushPayload(
  uaPublicKeyB64: string,
  authSecretB64: string,
  payloadJson: string
): Buffer {
  const uaPublic = base64UrlDecode(uaPublicKeyB64);
  const authSecret = base64UrlDecode(authSecretB64);

  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const salt = crypto.randomBytes(16);

  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "utf8"),
    uaPublic,
    asPublic,
  ]);
  const ikm = Buffer.from(
    crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32)
  );

  const cek = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      ikm,
      salt,
      Buffer.from("Content-Encoding: aes128gcm\0", "utf8"),
      16
    )
  );
  const nonce = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      ikm,
      salt,
      Buffer.from("Content-Encoding: nonce\0", "utf8"),
      12
    )
  );

  const plaintext = Buffer.concat([
    Buffer.from(payloadJson, "utf8"),
    Buffer.from([0x02]),
  ]);

  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const idLenBuf = Buffer.from([asPublic.length]);

  return Buffer.concat([salt, rsBuf, idLenBuf, asPublic, encrypted, authTag]);
}

export async function sendWebPushNotification(
  subscription: PushSubscriptionPayload,
  payload: {
    title: string;
    body: string;
    url?: string;
    tag?: string;
  }
): Promise<{ ok: true } | { ok: false; status?: number; error: string }> {
  const publicKey = getVapidPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();

  if (!publicKey || !privateKey) {
    return {
      ok: false,
      error:
        "VAPID anahtarları (NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY) yapılandırılmadı.",
    };
  }

  try {
    const endpointUrl = new URL(subscription.endpoint);
    const subject =
      process.env.VAPID_SUBJECT?.trim() || "mailto:noreply@yonetim.app";
    const jwt = buildVapidJwt(
      endpointUrl.origin,
      subject,
      publicKey,
      privateKey
    );

    const bodyBuf = encryptWebPushPayload(
      subscription.keys.p256dh,
      subscription.keys.auth,
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/panel",
        tag: payload.tag || "yonetim-push",
      })
    );

    const response = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        TTL: "86400",
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aes128gcm",
        Authorization: `vapid t=${jwt}, k=${publicKey}`,
      },
      body: new Uint8Array(bodyBuf),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return {
        ok: false,
        status: response.status,
        error: errText || `Push sunucusu hata döndü (${response.status}).`,
      };
    }

    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Web Push gönderimi başarısız.";
    return { ok: false, error: message };
  }
}

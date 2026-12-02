const GEMINI_VISION_MODELS = [
  "gemini-3-flash-preview",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
];

export async function callGeminiVisionJson<T>(input: {
  prompt: string;
  imageBase64: string;
  mimeType: string;
}): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error:
        "Yapay zekâ görsel okuma için GEMINI_API_KEY sunucuda tanımlı değil.",
    };
  }

  let lastError = "Görsel okuma servisi yanıt vermedi.";
  let lastStatus = 502;

  for (const model of GEMINI_VISION_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: input.prompt },
                {
                  inline_data: {
                    mime_type: input.mimeType,
                    data: input.imageBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      });

      if (res.status === 503 || res.status === 429 || res.status === 404) {
        lastStatus = res.status;
        lastError = `Model (${model}) şu an yoğun (${res.status}).`;
        continue;
      }

      if (!res.ok) {
        const txt = await res.text();
        return {
          ok: false,
          status: res.status,
          error: `Görsel analiz hatası (${res.status}): ${txt.slice(0, 140)}`,
        };
      }

      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText) {
        lastError = "Görselden okunabilir veri çıkarılamadı.";
        continue;
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const parsed = JSON.parse(cleaned) as T;
      return { ok: true, data: parsed };
    } catch (err) {
      lastError =
        err instanceof Error ? err.message : "Görsel okuma sırasında hata oluştu.";
    }
  }

  return { ok: false, status: lastStatus, error: lastError };
}

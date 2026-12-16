const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export interface PropertyTranslationResult {
  descriptionAr: string | null;
  descriptionEn: string | null;
  nearestLandmarkAr: string | null;
  nearestLandmarkEn: string | null;
}

const SYSTEM_INSTRUCTIONS = `You are a professional real estate translator for Sulaymaniyah / Kurdistan Region, Iraq (Kurdish Sorani <-> Arabic <-> English).

CRITICAL RULES — FOLLOW EVERY RULE STRICTLY:
1. Translate the given Kurdish Sorani real estate "description" and "nearestLandmark" into natural, accurate Arabic ("ar") and English ("en").
2. PRESERVE EXACT FORMATTING: Keep ALL line breaks, spacing, emojis, bullet points, symbols, hashtags (#), numbers, prices, and stylistic structure identical to the original text. Do NOT remove, reorder, or add extra commentary.
3. PROPER NOUNS & PLACE NAMES MUST NEVER BE TRANSLATED BY MEANING — TRANSLITERATE THEM PHONETICALLY ONLY:
   - Names of residential complexes, cities, neighborhoods, streets, schools, mosques, hospitals, companies, and people must keep their proper name phonetically.
   - Example: "نزیک بەهاران ستیتی" -> English: "Near Baharan City" | Arabic: "قرب من بهاران ستي" (NEVER translate "Baharan" to "Springs" or "الربيع"!).
   - Example: "بەختیاری" -> English: "Bakhtyari" | Arabic: "بختياري" (NEVER "Lucky").
   - Example: "ڕزگاری" -> English: "Rizgari" | Arabic: "رزكاري" (NEVER "Salvation").
   - Example: "ئاشتی" -> English: "Ashti" | Arabic: "آشتي" (NEVER "Peace").
   - Example: "سەرچنار" -> English: "Sarchinar" | Arabic: "سرجنار".
   - Example: "هاوسلاند" -> English: "Houseland" | Arabic: "هاوسلاند".
4. If an input field is empty or null, return null for its translations.
5. Output ONLY valid JSON matching the exact schema:
   {
     "descriptionAr": string | null,
     "descriptionEn": string | null,
     "nearestLandmarkAr": string | null,
     "nearestLandmarkEn": string | null
   }`;

export async function translatePropertyTexts(input: {
  description?: string | null;
  nearestLandmark?: string | null;
}): Promise<PropertyTranslationResult> {
  const desc = typeof input.description === 'string' ? input.description.trim() : '';
  const landmark = typeof input.nearestLandmark === 'string' ? input.nearestLandmark.trim() : '';

  const empty: PropertyTranslationResult = {
    descriptionAr: null,
    descriptionEn: null,
    nearestLandmarkAr: null,
    nearestLandmarkEn: null,
  };

  if (!desc && !landmark) return empty;

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    console.warn('[GeminiTranslate] GEMINI_API_KEY is not configured');
    return empty;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTIONS }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: JSON.stringify({
                  description: desc || null,
                  nearestLandmark: landmark || null,
                }),
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[GeminiTranslate] HTTP ${res.status}:`, errText.slice(0, 300));
      return empty;
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return empty;

    const parsed = JSON.parse(rawText) as Partial<PropertyTranslationResult>;
    return {
      descriptionAr: desc && typeof parsed.descriptionAr === 'string' ? parsed.descriptionAr.trim() : null,
      descriptionEn: desc && typeof parsed.descriptionEn === 'string' ? parsed.descriptionEn.trim() : null,
      nearestLandmarkAr:
        landmark && typeof parsed.nearestLandmarkAr === 'string' ? parsed.nearestLandmarkAr.trim() : null,
      nearestLandmarkEn:
        landmark && typeof parsed.nearestLandmarkEn === 'string' ? parsed.nearestLandmarkEn.trim() : null,
    };
  } catch (err) {
    console.warn('[GeminiTranslate] Translation failed:', err instanceof Error ? err.message : err);
    return empty;
  } finally {
    clearTimeout(timer);
  }
}

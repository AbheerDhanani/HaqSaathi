// Shared Gemini REST helper (API key stays on the server).
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest'];

export function getGeminiKey() {
  return (process.env.GEMINI_API_KEY || '').trim();
}

export function geminiModelChain() {
  const configured = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  return [...new Set([configured, DEFAULT_GEMINI_MODEL, ...FALLBACK_MODELS])];
}

/**
 * Calls generateContent and returns parsed JSON from the model (responseMimeType=application/json).
 * Tries the configured model then fallbacks. Throws the last error if every model fails.
 */
export async function generateGeminiJson({ systemPrompt, parts, maxOutputTokens = 1200, timeoutMs = 30_000 }) {
  const apiKey = getGeminiKey();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'NO_KEY';
    throw err;
  }
  let lastErr = null;
  for (const model of geminiModelChain()) {
    try {
      const response = await fetch(
        `${(process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '')}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts }],
            generationConfig: { temperature: 0.1, maxOutputTokens, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        }
      );
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        const err = new Error(`Gemini HTTP ${response.status}: ${body.slice(0, 200)}`);
        err.status = response.status;
        throw err;
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('') || '';
      if (!text) throw new Error('Gemini returned an empty response');
      const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
      return { json: JSON.parse(cleaned), model };
    } catch (err) {
      lastErr = err;
      if (err.status === 401 || err.status === 403) break; // bad key: no point retrying
    }
  }
  throw lastErr;
}

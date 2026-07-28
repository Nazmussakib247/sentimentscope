// Sentiment service layer.
//
// Default behaviour: runs the local rule-based engine (works offline, no backend).
// When VITE_API_URL is set in the environment, the same functions transparently
// call a backend exposing:
//   POST {VITE_API_URL}/analyze         body: { text, model }            -> AnalysisResult
//   POST {VITE_API_URL}/analyze-bulk    body: { texts: string[], model } -> AnalysisResult[]
//
// Call sites (Predictions, BatchPredict, etc.) only need to use analyzeOne /
// analyzeMany — swapping to the real backend is a config change, not a code change.

import { analyze, type AnalysisResult } from "./engine";

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");

export const isRemote = Boolean(API_URL);

export type Model = "fast" | "accurate";

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`API ${path} failed (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

/** Analyze a single text. Falls back to the local engine if the backend errors. */
export async function analyzeOne(text: string, model: Model = "fast"): Promise<AnalysisResult> {
  if (!API_URL) return analyze(text, model);
  try {
    const remote = await postJson<Partial<AnalysisResult>>("/analyze", { text, model });
    // Ensure required client-side fields exist even if backend omits them
    return {
      ...analyze(text, model),
      ...remote,
      text,
      model,
      timestamp: remote.timestamp ?? Date.now(),
    } as AnalysisResult;
  } catch (err) {
    console.warn("[sentiment/api] /analyze failed, using local engine:", err);
    return analyze(text, model);
  }
}

/**
 * Analyze many texts. Uses the backend's /analyze-bulk when available, otherwise
 * runs the local engine in async chunks so the UI never blocks.
 *
 * `onProgress(done, total)` is called after every chunk.
 */
export async function analyzeMany(
  texts: string[],
  model: Model = "fast",
  onProgress?: (done: number, total: number) => void,
): Promise<AnalysisResult[]> {
  const total = texts.length;
  if (total === 0) return [];

  if (API_URL) {
    // Send to backend in chunks of 200 so progress still updates and we don't
    // hit request size limits.
    const out: AnalysisResult[] = [];
    const chunkSize = 200;
    for (let i = 0; i < total; i += chunkSize) {
      const chunk = texts.slice(i, i + chunkSize);
      try {
        const remote = await postJson<Partial<AnalysisResult>[]>("/analyze-bulk", {
          texts: chunk,
          model,
        });
        remote.forEach((r, idx) => {
          const text = chunk[idx];
          out.push({
            ...analyze(text, model),
            ...r,
            text,
            model,
            timestamp: r.timestamp ?? Date.now(),
          } as AnalysisResult);
        });
      } catch (err) {
        console.warn("[sentiment/api] /analyze-bulk failed, using local engine for chunk:", err);
        chunk.forEach((t) => out.push(analyze(t, model)));
      }
      onProgress?.(Math.min(total, i + chunkSize), total);
      await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  }

  // Local pipeline — chunked so the UI keeps painting.
  const out: AnalysisResult[] = [];
  const chunkSize = Math.max(1, Math.ceil(total / 40));
  for (let i = 0; i < total; i += chunkSize) {
    const chunk = texts.slice(i, i + chunkSize);
    for (const t of chunk) out.push(analyze(t, model));
    onProgress?.(Math.min(total, i + chunkSize), total);
    await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}

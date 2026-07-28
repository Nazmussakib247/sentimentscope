import { useCallback, useEffect, useState } from "react";
import type { ModelId, TrainingResult } from "@/lib/training/trainer";
import { readJson, writeJson } from "@/lib/storage";

export type StoredTrainingResult = TrainingResult & {
  datasetId: string;
  datasetName: string;
  trainedAt: string; // ISO
};

const KEY = "sentimentscope:training-results";
const CHANGED = "training-results:changed";

function read(): Partial<Record<ModelId, StoredTrainingResult>> {
  return readJson<Partial<Record<ModelId, StoredTrainingResult>>>(KEY, {});
}

/**
 * Persists the latest real training result per model so pages like
 * Model Comparison can show actual metrics instead of placeholders.
 */
export function useTrainingResults() {
  const [results, setResults] = useState<Partial<Record<ModelId, StoredTrainingResult>>>(() =>
    read(),
  );

  useEffect(() => {
    const refresh = () => setResults(read());
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGED, refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGED, refresh);
    };
  }, []);

  const save = useCallback((result: StoredTrainingResult) => {
    setResults((prev) => {
      const next = { ...prev, [result.modelId]: result };
      if (writeJson(KEY, next)) window.dispatchEvent(new Event(CHANGED));
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setResults({});
    if (writeJson(KEY, {})) window.dispatchEvent(new Event(CHANGED));
  }, []);

  return { results, save, clear };
}

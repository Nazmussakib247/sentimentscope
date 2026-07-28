import { useCallback, useEffect, useState } from "react";
import type { AnalysisResult } from "@/lib/sentiment/engine";
import { readJson, writeJson } from "@/lib/storage";

export type DatasetAnalysis = {
  id: string;            // analysis id (= datasetId for simplicity, latest wins)
  datasetId: string;
  datasetName: string;
  textColumn: string;
  createdAt: string;     // ISO
  results: AnalysisResult[];
};

const KEY = "sentimentscope:dataset-analyses";

function read(): DatasetAnalysis[] {
  const parsed = readJson<DatasetAnalysis[]>(KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function write(items: DatasetAnalysis[]) {
  if (writeJson(KEY, items)) {
    window.dispatchEvent(new CustomEvent("dataset-analyses:changed"));
  }
}

export function useDatasetAnalyses() {
  const [analyses, setAnalyses] = useState<DatasetAnalysis[]>(() => read());

  useEffect(() => {
    const refresh = () => setAnalyses(read());
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("dataset-analyses:changed", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("dataset-analyses:changed", refresh);
    };
  }, []);

  const upsert = useCallback((a: DatasetAnalysis) => {
    setAnalyses((prev) => {
      const next = [a, ...prev.filter((p) => p.datasetId !== a.datasetId)];
      write(next);
      return next;
    });
  }, []);

  const remove = useCallback((datasetId: string) => {
    setAnalyses((prev) => {
      const next = prev.filter((p) => p.datasetId !== datasetId);
      write(next);
      return next;
    });
  }, []);

  const getByDataset = useCallback(
    (datasetId: string) => analyses.find((a) => a.datasetId === datasetId) || null,
    [analyses],
  );

  const clear = useCallback(() => {
    setAnalyses([]);
    write([]);
  }, []);

  return { analyses, upsert, remove, getByDataset, clear };
}

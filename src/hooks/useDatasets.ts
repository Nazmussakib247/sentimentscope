import { useCallback, useEffect, useState } from "react";
import { readJson, writeJson } from "@/lib/storage";

export type StoredDataset = {
  id: string;
  name: string;
  rows: number;
  cols: number;
  size: number; // bytes
  date: string; // ISO
  status: "Ready" | "Processing";
  headers: string[];
  textColumn: string;
  textColumnIndex: number;
  preview: string[][]; // first ~10 rows
  texts: string[]; // all extracted texts from the chosen column
  /** Raw label cells aligned with `texts` (present when a label column was detected). */
  labels?: (string | null)[];
};

const KEY = "sentimentscope:datasets";
const MAX = 25;

function read(): StoredDataset[] {
  const parsed = readJson<StoredDataset[]>(KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function write(items: StoredDataset[]): boolean {
  return writeJson(KEY, items.slice(0, MAX));
}

export function useDatasets() {
  const [datasets, setDatasets] = useState<StoredDataset[]>(() => read());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setDatasets(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((ds: StoredDataset) => {
    setDatasets((prev) => {
      const next = [ds, ...prev].slice(0, MAX);
      write(next);
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setDatasets((prev) => {
      const next = prev.filter((d) => d.id !== id);
      write(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setDatasets([]);
    write([]);
  }, []);

  return { datasets, add, remove, clear };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

import { useCallback, useEffect, useState } from "react";
import type { AnalysisResult } from "@/lib/sentiment/engine";
import { pushNotification } from "@/hooks/useNotifications";
import { readJson, writeJson } from "@/lib/storage";

const KEY = "sentiment_history_v1";
const MAX = 200;

export function useHistory() {
  const [history, setHistory] = useState<AnalysisResult[]>([]);

  useEffect(() => {
    setHistory(readJson<AnalysisResult[]>(KEY, []));
  }, []);

  const persist = (next: AnalysisResult[]) => {
    setHistory(next);
    writeJson(KEY, next);
  };

  const add = useCallback((r: AnalysisResult) => {
    setHistory((prev) => {
      const next = [r, ...prev].slice(0, MAX);
      writeJson(KEY, next);
      return next;
    });
    const sentiment = r.sentiment;
    const type = sentiment === "Positive" ? "success" : sentiment === "Negative" ? "warning" : "info";
    pushNotification({
      type,
      title: `New ${sentiment.toLowerCase()} prediction`,
      description: `"${(r.text || "").slice(0, 80)}${(r.text || "").length > 80 ? "…" : ""}" · ${(r.confidence * 100).toFixed(0)}% confidence`,
      href: "/predictions",
    });
  }, []);

  const addMany = useCallback((rs: AnalysisResult[]) => {
    setHistory((prev) => {
      const next = [...rs, ...prev].slice(0, MAX);
      writeJson(KEY, next);
      return next;
    });
    if (rs.length > 0) {
      const pos = rs.filter((r) => r.sentiment === "Positive").length;
      const neg = rs.filter((r) => r.sentiment === "Negative").length;
      const neu = rs.filter((r) => r.sentiment === "Neutral").length;
      pushNotification({
        type: "success",
        title: `Batch analysis complete`,
        description: `${rs.length} rows analyzed · ${pos} positive · ${neg} negative · ${neu} neutral`,
        href: "/batch",
      });
    }
  }, []);

  const clear = useCallback(() => {
    persist([]);
    pushNotification({
      type: "info",
      title: "History cleared",
      description: "All previous analysis results were removed.",
    });
  }, []);

  return { history, add, addMany, clear };
}

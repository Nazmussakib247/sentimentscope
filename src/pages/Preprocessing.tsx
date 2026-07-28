import { useMemo, useState } from "react";
import { CheckCircle2, Circle, Loader2, Download, FileText, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useDatasets } from "@/hooks/useDatasets";
import {
  runPreprocessing,
  exportProcessedCSV,
  preprocessOne,
  type PreprocessOptions,
  type PreprocessSummary,
  type PreprocessRowResult,
} from "@/lib/preprocessing";
import { pushNotification } from "@/hooks/useNotifications";

const steps: { id: keyof PreprocessOptions; name: string; desc: string }[] = [
  { id: "clean", name: "Text Cleaning", desc: "Remove HTML tags, URLs, emails, special characters, and extra whitespace" },
  { id: "lower", name: "Lowercase Conversion", desc: "Convert all text to lowercase for consistency" },
  { id: "stopwords", name: "Stopword Removal", desc: "Remove common English stopwords (the, is, at, etc.)" },
  { id: "tokenize", name: "Tokenization", desc: "Split text into individual tokens/words" },
  { id: "stem", name: "Stemming", desc: "Reduce words to their root form (running → run)" },
  { id: "missing", name: "Handle Missing Values", desc: "Drop rows with empty or missing text data" },
];

export default function Preprocessing() {
  const { datasets } = useDatasets();
  const [selectedId, setSelectedId] = useState<string>("");
  const [enabled, setEnabled] = useState<PreprocessOptions>({
    clean: true, lower: true, stopwords: true, tokenize: true, stem: true, missing: true,
  });
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [summary, setSummary] = useState<PreprocessSummary | null>(null);
  const [allResults, setAllResults] = useState<PreprocessRowResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const selected = useMemo(
    () => datasets.find((d) => d.id === selectedId) ?? datasets[0],
    [datasets, selectedId]
  );

  const livePreview = useMemo(() => {
    if (!selected) return null;
    const sample = selected.texts.slice(0, 3);
    return sample.map((t) => ({ ...preprocessOne(t, enabled), original: t }));
  }, [selected, enabled]);

  const handleRun = async () => {
    if (!selected) {
      const msg = "Please upload a dataset first on the Datasets page.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setError(null);
    setProcessing(true);
    setProgress(0);
    setSummary(null);
    setAllResults([]);

    try {
      // Chunked processing so the UI can show progress on large files.
      const texts = selected.texts;
      const total = texts.length;
      const chunkSize = Math.max(500, Math.ceil(total / 20));
      let cursor = 0;
      const collected: string[] = [];

      await new Promise<void>((resolve) => {
        const tick = () => {
          const end = Math.min(cursor + chunkSize, total);
          for (let i = cursor; i < end; i++) collected.push(texts[i]);
          cursor = end;
          setProgress(Math.round((cursor / total) * 100));
          if (cursor < total) {
            setTimeout(tick, 0);
          } else {
            resolve();
          }
        };
        tick();
      });

      const result = runPreprocessing(collected, enabled);
      // Re-run to capture all rows (not just summary sample) for export
      const fullRows: PreprocessRowResult[] = [];
      for (const t of collected) {
        if (enabled.missing && (!t || !String(t).trim())) continue;
        const r = preprocessOne(t, enabled);
        if (enabled.missing && r.tokens.length === 0) continue;
        fullRows.push(r);
      }

      setSummary(result);
      setAllResults(fullRows);
      toast.success(
        `Pipeline complete — ${result.cleanedRows.toLocaleString()} rows in ${result.durationMs}ms`
      );
      pushNotification({
        type: "success",
        title: "Preprocessing complete",
        description: `${selected.name}: ${result.cleanedRows.toLocaleString()} rows · ${result.totalTokens.toLocaleString()} tokens`,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Preprocessing failed";
      console.error("[Preprocessing] error", e);
      setError(msg);
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  const handleExport = () => {
    if (!allResults.length || !selected) return;
    const csv = exportProcessedCSV(allResults);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selected.name.replace(/\.csv$/i, "")}-processed.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported processed CSV");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-header">Data Preprocessing</h1>
          <p className="page-subtitle">Configure and run the text cleaning pipeline on your dataset</p>
        </div>
        <div className="flex items-center gap-2">
          {summary && (
            <Button
              variant="outline"
              onClick={handleExport}
              className="text-sm gap-2"
            >
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          )}
          <Button
            onClick={handleRun}
            disabled={processing || !selected}
            className="gradient-primary text-primary-foreground font-medium text-sm gap-2"
          >
            {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {processing ? "Processing..." : "Run Pipeline"}
          </Button>
        </div>
      </div>

      {/* Dataset selector */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <FileText className="h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-semibold text-foreground">Source dataset</p>
              <p className="text-xs text-muted-foreground">
                {datasets.length === 0
                  ? "No datasets available — upload a CSV from the Datasets page."
                  : `${datasets.length} dataset${datasets.length === 1 ? "" : "s"} available`}
              </p>
            </div>
          </div>
          {datasets.length > 0 && (
            <select
              value={selected?.id ?? ""}
              onChange={(e) => { setSelectedId(e.target.value); setSummary(null); setAllResults([]); }}
              disabled={processing}
              className="text-xs bg-secondary text-foreground border border-border rounded-lg px-3 py-2 min-w-[220px]"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.rows.toLocaleString()} rows
                </option>
              ))}
            </select>
          )}
        </div>

        {selected && (
          <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-border">
            <div>
              <p className="metric-label">Text column</p>
              <p className="text-xs font-mono text-foreground mt-0.5">{selected.textColumn}</p>
            </div>
            <div>
              <p className="metric-label">Total rows</p>
              <p className="text-sm font-semibold text-foreground mt-0.5">{selected.rows.toLocaleString()}</p>
            </div>
            <div>
              <p className="metric-label">Texts available</p>
              <p className="text-sm font-semibold text-foreground mt-0.5">{selected.texts.length.toLocaleString()}</p>
            </div>
            <div>
              <p className="metric-label">Columns</p>
              <p className="text-sm font-semibold text-foreground mt-0.5">{selected.cols}</p>
            </div>
          </div>
        )}

        {processing && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Processing rows...</span>
              <span className="text-foreground font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-start gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/30">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <p className="text-xs text-destructive">{error}</p>
          </div>
        )}
      </motion.div>

      {/* Pipeline steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {steps.map((step, i) => (
          <motion.div
            key={step.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="stat-card flex items-start gap-4"
          >
            <div className="mt-0.5">
              {summary && enabled[step.id] ? (
                <CheckCircle2 className="h-5 w-5 text-success" />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">{step.name}</h3>
                <Switch
                  checked={enabled[step.id]}
                  disabled={processing}
                  onCheckedChange={(v) => setEnabled({ ...enabled, [step.id]: v })}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">{step.desc}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Live preview */}
      {selected && livePreview && livePreview.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-3">Live preview</h3>
          <p className="text-xs text-muted-foreground mb-3">
            How the first {livePreview.length} rows transform with current settings.
          </p>
          <div className="space-y-3">
            {livePreview.map((row, i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg bg-secondary/30 border border-border">
                <div>
                  <p className="metric-label mb-1">Original</p>
                  <p className="text-xs text-muted-foreground line-clamp-3">{row.original || "—"}</p>
                </div>
                <div>
                  <p className="metric-label mb-1">Processed ({row.tokens.length} tokens)</p>
                  <p className="text-xs text-foreground line-clamp-3">{row.processed || "—"}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Summary results */}
      {summary && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
          <h3 className="text-sm font-semibold text-success mb-3">✓ Pipeline Complete</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Original Rows", value: summary.originalRows.toLocaleString() },
              { label: "Cleaned Rows", value: summary.cleanedRows.toLocaleString() },
              { label: "Removed Rows", value: summary.removedRows.toLocaleString() },
              { label: "Total Tokens", value: summary.totalTokens.toLocaleString() },
              { label: "Unique Tokens", value: summary.uniqueTokens.toLocaleString() },
              { label: "Avg Tokens / Row", value: String(summary.avgTokenLength) },
              { label: "Removed Stopwords", value: summary.removedStopwords.toLocaleString() },
              { label: "Duration", value: `${summary.durationMs} ms` },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="metric-label">{stat.label}</p>
                <p className="text-lg font-bold text-foreground mt-1">{stat.value}</p>
              </div>
            ))}
          </div>

          {summary.topTokens.length > 0 && (
            <div className="mt-5 pt-4 border-t border-border">
              <p className="text-xs font-semibold text-foreground mb-2">Top tokens</p>
              <div className="flex flex-wrap gap-2">
                {summary.topTokens.map((t) => (
                  <span
                    key={t.token}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-[11px]"
                  >
                    <span className="font-mono text-primary">{t.token}</span>
                    <span className="text-muted-foreground">{t.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

import { Fragment, useMemo, useRef, useState } from "react";
import { Upload, Download, Loader2, CheckCircle2, AlertTriangle, FileText, Trash2, Search, ChevronDown, ChevronUp, Sparkles, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { parseCSV, toCSV, downloadFile } from "@/lib/csv";
import { type AnalysisResult } from "@/lib/sentiment/engine";
import { analyzeMany } from "@/lib/sentiment/api";
import { useHistory } from "@/hooks/useHistory";

type SentFilter = "all" | "Positive" | "Negative" | "Neutral";

export default function BatchPredict() {
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [processedCount, setProcessedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [filename, setFilename] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<SentFilter>("all");
  const [expanded, setExpanded] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addMany } = useHistory();

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return results
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => filter === "all" || r.sentiment === filter)
      .filter(({ r }) => !s || r.text.toLowerCase().includes(s));
  }, [results, search, filter]);

  const reset = () => {
    setResults([]);
    setProgress(0);
    setProcessedCount(0);
    setTotalCount(0);
    setFilename("");
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      const msg = "Invalid file format. Please upload a .csv file.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setError(null);
    setResults([]);
    setProgress(0);
    setProcessedCount(0);
    setFilename(file.name);

    let text: string;
    try {
      text = await file.text();
    } catch {
      const msg = "Could not read file contents.";
      setError(msg);
      toast.error(msg);
      return;
    }

    const { headers, rows } = parseCSV(text);
    if (rows.length === 0) {
      const msg = "CSV is empty or could not be parsed.";
      setError(msg);
      toast.error(msg);
      return;
    }
    // Find a text-like column
    const textIdx = headers.findIndex((h) => /text|review|comment|message|content/i.test(h));
    const idx = textIdx >= 0 ? textIdx : 0;
    const colName = headers[idx] || `column ${idx + 1}`;

    // Build the list of non-empty texts to analyze
    const texts = rows
      .map((row) => (row[idx] || "").trim())
      .filter((t) => t.length > 0);

    if (texts.length === 0) {
      const msg = `No non-empty text found in column "${colName}".`;
      setError(msg);
      toast.error(msg);
      return;
    }

    setTotalCount(texts.length);
    setProcessing(true);
    toast.info(`Analyzing ${texts.length} rows from "${colName}"...`);

    try {
      const out = await analyzeMany(texts, "fast", (done, total) => {
        setProcessedCount(done);
        setProgress(Math.min(100, Math.round((done / total) * 100)));
      });

      setResults(out);
      addMany(out);
      setProcessedCount(out.length);
      setProgress(100);
      toast.success(`Analyzed ${out.length} rows successfully`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f && f.name.endsWith(".csv")) handleFile(f);
  };

  const exportResults = () => {
    const headers = ["text", "sentiment", "confidence", "tone", "is_sarcastic", "language", "aspects", "top_keywords", "quality_warning"];
    const rows = results.map((r) => [
      r.text,
      r.sentiment,
      (r.confidence * 100).toFixed(1) + "%",
      r.tone,
      r.isSarcastic ? "yes" : "no",
      r.language,
      r.aspects.map((a) => `${a.aspect}:${a.sentiment}`).join("; "),
      r.topKeywords.map((k) => k.word).join("; "),
      r.qualityWarning || "",
    ]);
    downloadFile(`sentiment-${filename || "results"}.csv`, toCSV(headers, rows));
  };

  const summary = results.reduce(
    (acc, r) => {
      acc[r.sentiment]++;
      if (r.qualityWarning) acc.warnings++;
      return acc;
    },
    { Positive: 0, Negative: 0, Neutral: 0, warnings: 0 } as Record<string, number>,
  );

  const sentColor = (s: string) =>
    s === "Positive" ? "text-success" : s === "Negative" ? "text-destructive" : "text-warning";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Batch Prediction</h1>
        <p className="page-subtitle">Upload a CSV and analyze sentiment for every row</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={onChange}
          className="hidden"
        />
        <div
          onClick={() => inputRef.current?.click()}
          onDrop={onDrop}
          onDragOver={(e) => e.preventDefault()}
          className="border-2 border-dashed border-border rounded-xl p-10 text-center hover:border-primary/40 transition-colors cursor-pointer"
        >
          <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">Click to upload or drop a CSV file</p>
          <p className="text-xs text-muted-foreground mt-1">
            We auto-detect a column named text / review / comment / message
          </p>
          {filename && (
            <p className="text-xs text-primary mt-3 flex items-center justify-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> {filename}
            </p>
          )}
        </div>
        {error && (
          <div className="mt-3 flex items-start gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/30">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <p className="text-xs text-destructive">{error}</p>
          </div>
        )}
      </motion.div>

      {(processing || results.length > 0) && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              {processing ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-success" />
              )}
              {processing ? "Processing..." : "Batch Complete"}
            </h3>
            {!processing && results.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={reset}
                  className="text-xs gap-1.5 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportResults}
                  className="text-xs gap-1.5 border-border text-foreground hover:bg-secondary"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </Button>
              </div>
            )}
          </div>
          <Progress value={progress} className="h-2 mb-4" />
          <p className="text-xs text-muted-foreground mb-4">
            {processing
              ? `${processedCount} / ${totalCount} rows processed...`
              : `${results.length} rows analyzed · ${summary.Positive} positive · ${summary.Negative} negative · ${summary.Neutral} neutral${summary.warnings ? ` · ${summary.warnings} warnings` : ""}`}
          </p>

          {!processing && results.length > 0 && (
            <>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search text..."
                    className="text-xs pl-8 pr-3 py-1.5 rounded-lg bg-secondary border-none text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 w-56"
                  />
                </div>
                <div className="inline-flex rounded-lg bg-secondary p-0.5">
                  {(["all", "Positive", "Negative", "Neutral"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={`text-xs px-2.5 py-1 rounded-md transition-colors ${
                        filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {f === "all" ? "All" : f}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-muted-foreground ml-auto">
                  {filtered.length} of {results.length} shown
                </span>
              </div>

              <div className="overflow-x-auto max-h-[500px] overflow-y-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-card z-10">
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium w-12">#</th>
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium">Text</th>
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium w-28">Sentiment</th>
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium w-20">Conf.</th>
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium w-24">Tone</th>
                      <th className="text-right py-2 px-3 text-muted-foreground font-medium w-16">Why?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(({ r, i }) => {
                      const isOpen = expanded === i;
                      return (
                        <Fragment key={i}>
                          <tr className="border-b border-border/50 hover:bg-secondary/30">
                            <td className="py-2 px-3 text-muted-foreground">{i + 1}</td>
                            <td className="py-2 px-3 text-foreground max-w-xs truncate" title={r.text}>{r.text}</td>
                            <td className={`py-2 px-3 font-medium ${sentColor(r.sentiment)}`}>{r.sentiment}</td>
                            <td className="py-2 px-3 font-mono text-muted-foreground">{(r.confidence * 100).toFixed(0)}%</td>
                            <td className="py-2 px-3 text-muted-foreground">
                              {r.isSarcastic ? "Sarcastic" : r.tone}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                onClick={() => setExpanded(isOpen ? null : i)}
                                className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                                aria-label="Toggle explanation"
                              >
                                {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </button>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="bg-secondary/20">
                              <td colSpan={6} className="py-3 px-4 space-y-2">
                                {r.topKeywords.length > 0 && (
                                  <div>
                                    <p className="metric-label mb-1.5 flex items-center gap-1">
                                      <Sparkles className="h-3 w-3" /> Detected Keywords
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {r.topKeywords.map((k, ki) => (
                                        <span
                                          key={ki}
                                          className={`text-[11px] px-2 py-0.5 rounded ${
                                            k.impact > 0
                                              ? "bg-success/15 text-success border border-success/30"
                                              : "bg-destructive/15 text-destructive border border-destructive/30"
                                          }`}
                                        >
                                          {k.word} ({k.impact > 0 ? "+" : ""}{k.impact.toFixed(1)})
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {r.ruleApplied.length > 0 && (
                                  <div>
                                    <p className="metric-label mb-1.5 flex items-center gap-1">
                                      <Info className="h-3 w-3" /> Applied Rules
                                    </p>
                                    <ul className="space-y-0.5">
                                      {r.ruleApplied.map((rule, ri) => (
                                        <li key={ri} className="text-[11px] text-muted-foreground">• {rule}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                          No rows match your filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}

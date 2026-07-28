import { useMemo } from "react";
import { Download, FileText, FileJson, FileSpreadsheet, Inbox, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useHistory } from "@/hooks/useHistory";
import { useDatasetAnalyses } from "@/hooks/useDatasetAnalyses";
import { toCSV, downloadFile } from "@/lib/csv";
import type { AnalysisResult } from "@/lib/sentiment/engine";

function resultsToCSV(results: AnalysisResult[]): string {
  const headers = ["text", "sentiment", "confidence", "tone", "is_sarcastic", "language", "top_keywords", "rules", "aspects", "timestamp"];
  const rows = results.map((r) => [
    r.text,
    r.sentiment,
    (r.confidence * 100).toFixed(1) + "%",
    r.tone,
    r.isSarcastic ? "yes" : "no",
    r.language,
    r.topKeywords.map((k) => k.word).join("; "),
    r.ruleApplied.join(" | "),
    r.aspects.map((a) => `${a.aspect}:${a.sentiment}`).join("; "),
    new Date(r.timestamp).toISOString(),
  ]);
  return toCSV(headers, rows);
}

function buildReport(results: AnalysisResult[]): string {
  const total = results.length;
  const counts = { Positive: 0, Negative: 0, Neutral: 0 };
  for (const r of results) counts[r.sentiment]++;
  const pct = (n: number) => total > 0 ? ((n / total) * 100).toFixed(1) + "%" : "0%";
  const lines = [
    "SENTIMENT ANALYSIS REPORT",
    "=========================",
    `Generated: ${new Date().toLocaleString()}`,
    `Total analyses: ${total}`,
    "",
    "DISTRIBUTION",
    "------------",
    `Positive: ${counts.Positive} (${pct(counts.Positive)})`,
    `Negative: ${counts.Negative} (${pct(counts.Negative)})`,
    `Neutral:  ${counts.Neutral} (${pct(counts.Neutral)})`,
    "",
    "RECENT SAMPLES",
    "--------------",
    ...results.slice(0, 20).map((r, i) =>
      `${i + 1}. [${r.sentiment} ${(r.confidence * 100).toFixed(0)}%] ${r.text.slice(0, 120)}`,
    ),
  ];
  return lines.join("\n");
}

export default function ExportPage() {
  const { history } = useHistory();
  const { analyses } = useDatasetAnalyses();

  const ts = useMemo(() => new Date().toISOString().split("T")[0], []);

  const exportHistoryCSV = () => {
    if (history.length === 0) return toast.error("No history to export");
    downloadFile(`sentiment-history-${ts}.csv`, resultsToCSV(history));
    toast.success(`Exported ${history.length} predictions as CSV`);
  };

  const exportHistoryJSON = () => {
    if (history.length === 0) return toast.error("No history to export");
    downloadFile(`sentiment-history-${ts}.json`, JSON.stringify(history, null, 2), "application/json");
    toast.success(`Exported ${history.length} predictions as JSON`);
  };

  const exportReport = () => {
    if (history.length === 0) return toast.error("No history to export");
    downloadFile(`sentiment-report-${ts}.txt`, buildReport(history), "text/plain");
    toast.success("Report generated");
  };

  const exportAnalysisCSV = (datasetId: string) => {
    const a = analyses.find((x) => x.datasetId === datasetId);
    if (!a) return;
    downloadFile(`analysis-${a.datasetName}.csv`, resultsToCSV(a.results));
    toast.success(`Exported "${a.datasetName}"`);
  };

  const formats = [
    {
      name: "CSV Export", desc: "Export all prediction history as CSV", icon: FileSpreadsheet, ext: ".csv",
      action: exportHistoryCSV,
    },
    {
      name: "JSON Export", desc: "Export all history with full metadata as JSON", icon: FileJson, ext: ".json",
      action: exportHistoryJSON,
    },
    {
      name: "Summary Report", desc: "Generate a readable text report with stats", icon: FileText, ext: ".txt",
      action: exportReport,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Export</h1>
        <p className="page-subtitle">Download your prediction history and dataset analyses</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {formats.map((f, i) => (
          <motion.div key={f.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="stat-card text-center">
            <f.icon className="h-10 w-10 text-primary mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-foreground">{f.name}</h3>
            <p className="text-xs text-muted-foreground mt-1 mb-4">{f.desc}</p>
            <Button
              variant="outline"
              onClick={f.action}
              disabled={history.length === 0}
              className="text-xs gap-1.5 border-border text-foreground hover:bg-secondary"
            >
              <Download className="h-3.5 w-3.5" /> Download {f.ext}
            </Button>
          </motion.div>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card">
        <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
          <Database className="h-4 w-4 text-primary" />
          Stored Dataset Analyses
        </h3>
        {analyses.length === 0 ? (
          <div className="text-center py-10">
            <Inbox className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">
              No dataset analyses yet. Upload a CSV in <strong>Datasets</strong> and click <strong>Analyze</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {analyses.map((a) => (
              <div key={a.datasetId} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{a.datasetName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {a.results.length.toLocaleString()} rows · {new Date(a.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => exportAnalysisCSV(a.datasetId)}
                  className="p-1.5 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                  aria-label="Download"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}

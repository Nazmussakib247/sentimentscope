import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft, Download, Search, Smile, Frown, Meh, Loader2, FileText,
  ChevronDown, ChevronUp, Sparkles, Info, BarChart3, AlertTriangle,
  TrendingDown, TrendingUp, Lightbulb,
} from "lucide-react";
import { generateInsights } from "@/lib/insights";
import AskCompassAI, { type CompassContext } from "@/components/AskCompassAI";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip,
} from "recharts";
import { useDatasets } from "@/hooks/useDatasets";
import { useDatasetAnalyses } from "@/hooks/useDatasetAnalyses";
import { useHistory } from "@/hooks/useHistory";
import { analyzeMany } from "@/lib/sentiment/api";
import { toCSV, downloadFile } from "@/lib/csv";
import type { AnalysisResult, Sentiment } from "@/lib/sentiment/engine";

const STOPWORDS = new Set([
  "the","a","an","is","it","this","that","of","and","or","but","i","you","we","they",
  "he","she","to","for","in","on","at","with","my","your","our","be","was","were",
  "are","am","been","have","has","had","do","does","did","not","no","so","very",
  "just","really","quite","much","more","most","also","than","then","as","by","from",
]);

const tooltipStyle = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--popover-foreground))",
};

const sentIcon = { Positive: Smile, Negative: Frown, Neutral: Meh } as const;
const sentColor: Record<Sentiment, string> = {
  Positive: "text-success",
  Negative: "text-destructive",
  Neutral: "text-warning",
};
const sentChartColor: Record<Sentiment, string> = {
  Positive: "hsl(var(--success))",
  Negative: "hsl(var(--destructive))",
  Neutral: "hsl(var(--warning))",
};

export default function DatasetAnalysis() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { datasets } = useDatasets();
  const { getByDataset, upsert, remove } = useDatasetAnalyses();
  const { addMany } = useHistory();

  const dataset = datasets.find((d) => d.id === id);
  const existing = id ? getByDataset(id) : null;

  const [results, setResults] = useState<AnalysisResult[]>(existing?.results ?? []);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | Sentiment>("all");
  const [expanded, setExpanded] = useState<number | null>(null);

  // Load existing results when dataset changes
  useEffect(() => {
    if (existing) setResults(existing.results);
  }, [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const insights = useMemo(() => {
    const total = results.length;
    const counts = { Positive: 0, Negative: 0, Neutral: 0 };
    const wordMap = new Map<string, number>();
    for (const r of results) {
      counts[r.sentiment]++;
      const words = r.text.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
      for (const w of words) {
        if (w.length < 3 || STOPWORDS.has(w)) continue;
        wordMap.set(w, (wordMap.get(w) || 0) + 1);
      }
    }
    const pieData = (["Positive", "Negative", "Neutral"] as const).map((s) => ({
      name: s, value: counts[s], color: sentChartColor[s],
    }));
    const wordFreq = Array.from(wordMap.entries())
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    const avgConf = total > 0 ? results.reduce((s, r) => s + r.confidence, 0) / total : 0;
    return { total, counts, pieData, wordFreq, avgConf };
  }, [results]);

  const insightEngine = useMemo(() => generateInsights(results), [results]);

  const compassContext = useMemo<CompassContext>(() => {
    const aspectStats: Record<string, { Positive: number; Negative: number; Neutral: number; total: number }> = {};
    for (const r of results) {
      for (const a of r.aspects || []) {
        if (!aspectStats[a.aspect]) aspectStats[a.aspect] = { Positive: 0, Negative: 0, Neutral: 0, total: 0 };
        aspectStats[a.aspect][a.sentiment]++;
        aspectStats[a.aspect].total++;
      }
    }
    const entries = Object.entries(aspectStats);
    const topNegativeAspects = entries
      .map(([aspect, s]) => ({ aspect, count: s.Negative, total: s.total }))
      .filter(a => a.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map(({ aspect, count }) => ({ aspect, count }));
    const topPositiveAspects = entries
      .map(([aspect, s]) => ({ aspect, count: s.Positive }))
      .filter(a => a.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    return {
      datasetName: dataset?.name,
      total: insights.total,
      positive: insights.counts.Positive,
      negative: insights.counts.Negative,
      neutral: insights.counts.Neutral,
      avgConfidence: insights.avgConf,
      topNegativeAspects,
      topPositiveAspects,
      insights: insightEngine.insights.map(i => i.message.replace(/\*\*/g, "")),
      recommendations: insightEngine.recommendations.map(r => ({
        aspect: r.aspect, severity: r.severity, suggestion: r.suggestion,
      })),
    };
  }, [results, insights, insightEngine, dataset?.name]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return results
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => filter === "all" || r.sentiment === filter)
      .filter(({ r }) => !s || r.text.toLowerCase().includes(s));
  }, [results, search, filter]);

  if (!dataset) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/datasets")} className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        </div>
        <div className="stat-card text-center py-16">
          <AlertTriangle className="h-10 w-10 text-warning mx-auto mb-3" />
          <p className="text-sm text-foreground">Dataset not found.</p>
          <Link to="/datasets" className="text-xs text-primary hover:underline mt-2 inline-block">
            Go to Datasets
          </Link>
        </div>
      </div>
    );
  }

  const runAnalysis = async () => {
    setRunning(true);
    setProgress(0);
    setDone(0);
    setTotal(dataset.texts.length);
    toast.info(`Analyzing ${dataset.texts.length} rows from "${dataset.textColumn}"...`);
    try {
      const out = await analyzeMany(dataset.texts, "fast", (d, t) => {
        setDone(d);
        setProgress(Math.round((d / t) * 100));
      });
      setResults(out);
      addMany(out);
      upsert({
        id: dataset.id,
        datasetId: dataset.id,
        datasetName: dataset.name,
        textColumn: dataset.textColumn,
        createdAt: new Date().toISOString(),
        results: out,
      });
      toast.success(`Analyzed ${out.length} rows`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed.";
      toast.error(msg);
    } finally {
      setRunning(false);
      setProgress(100);
    }
  };

  const exportCSV = () => {
    const headers = ["row", "text", "sentiment", "confidence", "tone", "is_sarcastic", "language", "top_keywords", "rules", "aspects"];
    const rows = results.map((r, i) => [
      i + 1,
      r.text,
      r.sentiment,
      (r.confidence * 100).toFixed(1) + "%",
      r.tone,
      r.isSarcastic ? "yes" : "no",
      r.language,
      r.topKeywords.map((k) => k.word).join("; "),
      r.ruleApplied.join(" | "),
      r.aspects.map((a) => `${a.aspect}:${a.sentiment}`).join("; "),
    ]);
    downloadFile(`analysis-${dataset.name}.csv`, toCSV(headers, rows));
    toast.success("CSV exported");
  };

  const exportJSON = () => {
    const blob = JSON.stringify(
      { dataset: dataset.name, textColumn: dataset.textColumn, createdAt: new Date().toISOString(), results },
      null,
      2,
    );
    downloadFile(`analysis-${dataset.name}.json`, blob, "application/json");
    toast.success("JSON exported");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/datasets")}
            className="gap-1.5 mt-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="page-header flex items-center gap-2">
              <FileText className="h-6 w-6 text-primary" />
              {dataset.name}
            </h1>
            <p className="page-subtitle">
              {dataset.rows.toLocaleString()} rows · text column: <span className="text-primary font-mono">{dataset.textColumn}</span>
              {existing && !running && (
                <span className="ml-2 text-[11px]">· last analyzed {new Date(existing.createdAt).toLocaleString()}</span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {results.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={exportJSON} className="text-xs gap-1.5">
                <Download className="h-3.5 w-3.5" /> JSON
              </Button>
              <Button variant="outline" size="sm" onClick={exportCSV} className="text-xs gap-1.5">
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </>
          )}
          <Button
            onClick={runAnalysis}
            disabled={running}
            className="gradient-primary text-primary-foreground text-sm gap-2"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {running ? "Analyzing..." : results.length > 0 ? "Re-analyze" : "Analyze Dataset"}
          </Button>
        </div>
      </div>

      {running && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              Processing {done} / {total} rows...
            </p>
            <span className="text-xs font-mono text-primary">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </motion.div>
      )}

      {results.length === 0 && !running && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card text-center py-16">
          <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">No analysis yet</p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Click "Analyze Dataset" to run sentiment analysis on all {dataset.texts.length.toLocaleString()} rows.
          </p>
        </motion.div>
      )}

      {results.length > 0 && (
        <>
          {/* Insights */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="stat-card">
              <p className="metric-label">Total Rows</p>
              <p className="text-2xl font-bold text-foreground mt-1">{insights.total.toLocaleString()}</p>
            </div>
            <div className="stat-card">
              <p className="metric-label">Positive</p>
              <p className="text-2xl font-bold text-success mt-1">
                {((insights.counts.Positive / insights.total) * 100).toFixed(0)}%
              </p>
              <p className="text-[11px] text-muted-foreground">{insights.counts.Positive} rows</p>
            </div>
            <div className="stat-card">
              <p className="metric-label">Negative</p>
              <p className="text-2xl font-bold text-destructive mt-1">
                {((insights.counts.Negative / insights.total) * 100).toFixed(0)}%
              </p>
              <p className="text-[11px] text-muted-foreground">{insights.counts.Negative} rows</p>
            </div>
            <div className="stat-card">
              <p className="metric-label">Avg Confidence</p>
              <p className="text-2xl font-bold text-primary mt-1">
                {(insights.avgConf * 100).toFixed(0)}%
              </p>
            </div>
          </div>

          {/* Insights, Recommendations & Ask Compass AI */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="stat-card"
            >
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Insights</h3>
              </div>
              <ul className="space-y-2.5">
                {insightEngine.insights.map((ins, idx) => {
                  const IconCmp =
                    ins.icon === "TrendingDown" ? TrendingDown
                    : ins.icon === "TrendingUp" ? TrendingUp
                    : ins.icon === "AlertTriangle" ? AlertTriangle
                    : ins.icon === "Sparkles" ? Sparkles
                    : Info;
                  const colorCls =
                    ins.level === "warning" ? "text-destructive"
                    : ins.level === "success" ? "text-success"
                    : "text-primary";
                  // Render **bold** segments
                  const parts = ins.message.split(/(\*\*[^*]+\*\*)/g);
                  return (
                    <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                      <IconCmp className={`h-4 w-4 mt-0.5 shrink-0 ${colorCls}`} />
                      <span className="text-foreground/90">
                        {parts.map((p, i) =>
                          p.startsWith("**") && p.endsWith("**") ? (
                            <strong key={i} className="text-foreground font-semibold">
                              {p.slice(2, -2)}
                            </strong>
                          ) : (
                            <span key={i}>{p}</span>
                          ),
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="stat-card"
            >
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="h-4 w-4 text-warning" />
                <h3 className="text-sm font-semibold text-foreground">Recommendations</h3>
              </div>
              {insightEngine.recommendations.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No urgent action items — sentiment looks healthy.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {insightEngine.recommendations.map((rec, idx) => {
                    const sevCls =
                      rec.severity === "high"
                        ? "bg-destructive/15 text-destructive border-destructive/30"
                        : rec.severity === "medium"
                        ? "bg-warning/15 text-warning border-warning/30"
                        : "bg-muted text-muted-foreground border-border";
                    return (
                      <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                        <Lightbulb className="h-4 w-4 mt-0.5 shrink-0 text-warning" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <span className="font-semibold text-foreground">{rec.aspect}</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wide ${sevCls}`}>
                              {rec.severity}
                            </span>
                          </div>
                          <p className="text-foreground/80">{rec.suggestion}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.div>

            <AskCompassAI context={compassContext} />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
              <h3 className="text-sm font-semibold text-foreground mb-4">Sentiment Distribution</h3>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={insights.pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                    dataKey="value" strokeWidth={0}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {insights.pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="stat-card">
              <h3 className="text-sm font-semibold text-foreground mb-4">Counts by Sentiment</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={insights.pieData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {insights.pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card lg:col-span-2">
              <h3 className="text-sm font-semibold text-foreground mb-4">Most Frequent Words</h3>
              {insights.wordFreq.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={insights.wordFreq} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <YAxis type="category" dataKey="word" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} width={80} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" fill="hsl(var(--accent))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-10">Not enough data</p>
              )}
            </motion.div>
          </div>

          {/* Filters + Results table */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <h3 className="text-sm font-semibold text-foreground">Row-by-Row Results</h3>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search text..."
                    className="text-xs pl-8 pr-3 py-1.5 rounded-lg bg-secondary border-none text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 w-48"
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
              </div>
            </div>

            <p className="text-xs text-muted-foreground mb-3">
              Showing {filtered.length} of {results.length} rows
            </p>

            <div className="overflow-x-auto max-h-[600px] overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-card z-10">
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-3 text-muted-foreground font-medium w-12">#</th>
                    <th className="text-left py-2 px-3 text-muted-foreground font-medium">Text</th>
                    <th className="text-left py-2 px-3 text-muted-foreground font-medium w-28">Sentiment</th>
                    <th className="text-left py-2 px-3 text-muted-foreground font-medium w-20">Conf.</th>
                    <th className="text-right py-2 px-3 text-muted-foreground font-medium w-16">Why?</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(({ r, i }) => {
                    const Icon = sentIcon[r.sentiment];
                    const isOpen = expanded === i;
                    return (
                      <Fragment key={i}>
                        <tr className="border-b border-border/50 hover:bg-secondary/30">
                          <td className="py-2 px-3 text-muted-foreground">{i + 1}</td>
                          <td className="py-2 px-3 text-foreground max-w-md truncate" title={r.text}>{r.text}</td>
                          <td className={`py-2 px-3 font-medium ${sentColor[r.sentiment]}`}>
                            <span className="inline-flex items-center gap-1.5">
                              <Icon className="h-3.5 w-3.5" />
                              {r.sentiment}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-muted-foreground">
                            {(r.confidence * 100).toFixed(0)}%
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              onClick={() => setExpanded(isOpen ? null : i)}
                              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                            >
                              {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-secondary/20">
                            <td colSpan={5} className="py-3 px-4">
                              <div className="space-y-2">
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
                                {r.emojis.length > 0 && (
                                  <div className="text-[11px] text-muted-foreground">
                                    Emojis detected: <span className="text-foreground">{r.emojis.join(" ")}</span>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                        No rows match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { remove(dataset.id); setResults([]); toast.success("Analysis cleared"); }}
                className="text-xs text-muted-foreground hover:text-destructive"
              >
                Clear stored analysis
              </Button>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}

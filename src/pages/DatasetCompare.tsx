import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  GitCompare, AlertTriangle, TrendingDown, TrendingUp, Minus, Database, Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
} from "recharts";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useDatasetAnalyses, type DatasetAnalysis } from "@/hooks/useDatasetAnalyses";
import type { AnalysisResult, Sentiment } from "@/lib/sentiment/engine";

const tooltipStyle = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--popover-foreground))",
};

type Stats = {
  total: number;
  counts: Record<Sentiment, number>;
  pct: Record<Sentiment, number>;
  avgConf: number;
  aspects: Record<string, { Positive: number; Negative: number; Neutral: number; total: number }>;
};

function computeStats(results: AnalysisResult[]): Stats {
  const counts: Record<Sentiment, number> = { Positive: 0, Negative: 0, Neutral: 0 };
  const aspects: Stats["aspects"] = {};
  let confSum = 0;
  for (const r of results) {
    counts[r.sentiment]++;
    confSum += r.confidence;
    for (const a of r.aspects || []) {
      if (!aspects[a.aspect]) aspects[a.aspect] = { Positive: 0, Negative: 0, Neutral: 0, total: 0 };
      aspects[a.aspect][a.sentiment]++;
      aspects[a.aspect].total++;
    }
  }
  const total = results.length || 1;
  return {
    total: results.length,
    counts,
    pct: {
      Positive: counts.Positive / total,
      Negative: counts.Negative / total,
      Neutral: counts.Neutral / total,
    },
    avgConf: results.length ? confSum / results.length : 0,
    aspects,
  };
}

function fmtPct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function DiffBadge({ diff, invert = false }: { diff: number; invert?: boolean }) {
  // For "Negative", an increase is bad (red). invert flips coloring.
  if (Math.abs(diff) < 0.005) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <Minus className="h-3 w-3" /> 0%
      </span>
    );
  }
  const positiveChange = diff > 0;
  const good = invert ? !positiveChange : positiveChange;
  const cls = good ? "text-success" : "text-destructive";
  const Icon = positiveChange ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${cls}`}>
      <Icon className="h-3 w-3" />
      {positiveChange ? "+" : ""}{(diff * 100).toFixed(1)}%
    </span>
  );
}

function generateSummary(a: Stats, b: Stats, nameA: string, nameB: string): string[] {
  const lines: string[] = [];
  const dNeg = b.pct.Negative - a.pct.Negative;
  const dPos = b.pct.Positive - a.pct.Positive;
  const dConf = b.avgConf - a.avgConf;

  if (Math.abs(dNeg) >= 0.02) {
    lines.push(
      dNeg < 0
        ? `Negative sentiment decreased by ${fmtPct(Math.abs(dNeg))} in ${nameB} vs ${nameA}`
        : `Negative sentiment increased by ${fmtPct(dNeg)} in ${nameB} vs ${nameA}`,
    );
  }
  if (Math.abs(dPos) >= 0.02) {
    lines.push(
      dPos > 0
        ? `Positive sentiment improved by ${fmtPct(dPos)} in ${nameB}`
        : `Positive sentiment dropped by ${fmtPct(Math.abs(dPos))} in ${nameB}`,
    );
  }
  if (Math.abs(dConf) >= 0.03) {
    lines.push(
      dConf > 0
        ? `Model confidence is ${fmtPct(dConf)} higher on ${nameB}`
        : `Model confidence is ${fmtPct(Math.abs(dConf))} lower on ${nameB}`,
    );
  }

  // Aspect-level shifts
  const aspectNames = new Set([...Object.keys(a.aspects), ...Object.keys(b.aspects)]);
  const aspectDiffs: { aspect: string; diff: number }[] = [];
  for (const name of aspectNames) {
    const sa = a.aspects[name];
    const sb = b.aspects[name];
    if (!sa || !sb || sa.total < 3 || sb.total < 3) continue;
    const negA = sa.Negative / sa.total;
    const negB = sb.Negative / sb.total;
    aspectDiffs.push({ aspect: name, diff: negB - negA });
  }
  aspectDiffs.sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
  for (const d of aspectDiffs.slice(0, 2)) {
    if (Math.abs(d.diff) < 0.05) continue;
    lines.push(
      d.diff < 0
        ? `${d.aspect} improved significantly (${fmtPct(Math.abs(d.diff))} less negative)`
        : `${d.aspect} got worse (${fmtPct(d.diff)} more negative)`,
    );
  }

  if (lines.length === 0) {
    lines.push("Both datasets show very similar sentiment profiles.");
  }
  return lines;
}

export default function DatasetCompare() {
  const { analyses } = useDatasetAnalyses();
  const [idA, setIdA] = useState<string>("");
  const [idB, setIdB] = useState<string>("");

  const a = useMemo(() => analyses.find((x) => x.datasetId === idA) || null, [analyses, idA]);
  const b = useMemo(() => analyses.find((x) => x.datasetId === idB) || null, [analyses, idB]);

  const statsA = useMemo(() => (a ? computeStats(a.results) : null), [a]);
  const statsB = useMemo(() => (b ? computeStats(b.results) : null), [b]);

  const sameSelected = idA && idB && idA === idB;
  const ready = a && b && statsA && statsB && !sameSelected;

  const sentimentChartData = useMemo(() => {
    if (!ready) return [];
    return (["Positive", "Negative", "Neutral"] as const).map((s) => ({
      name: s,
      [a!.datasetName]: +(statsA!.pct[s] * 100).toFixed(1),
      [b!.datasetName]: +(statsB!.pct[s] * 100).toFixed(1),
    }));
  }, [ready, a, b, statsA, statsB]);

  const aspectChartData = useMemo(() => {
    if (!ready) return [];
    const names = new Set([...Object.keys(statsA!.aspects), ...Object.keys(statsB!.aspects)]);
    const rows: { aspect: string; [k: string]: string | number }[] = [];
    for (const name of names) {
      const sa = statsA!.aspects[name];
      const sb = statsB!.aspects[name];
      const negA = sa && sa.total ? (sa.Negative / sa.total) * 100 : 0;
      const negB = sb && sb.total ? (sb.Negative / sb.total) * 100 : 0;
      if ((sa?.total || 0) + (sb?.total || 0) < 3) continue;
      rows.push({
        aspect: name,
        [a!.datasetName]: +negA.toFixed(1),
        [b!.datasetName]: +negB.toFixed(1),
      });
    }
    return rows.sort(
      (x, y) =>
        ((y[b!.datasetName] as number) + (y[a!.datasetName] as number)) -
        ((x[b!.datasetName] as number) + (x[a!.datasetName] as number)),
    );
  }, [ready, a, b, statsA, statsB]);

  const summary = useMemo(
    () => (ready ? generateSummary(statsA!, statsB!, a!.datasetName, b!.datasetName) : []),
    [ready, statsA, statsB, a, b],
  );

  const renderSelect = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    excludeId?: string,
  ) => (
    <div className="flex-1">
      <label className="text-[11px] uppercase tracking-widest text-muted-foreground/70 mb-1.5 block">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="bg-background/40">
          <SelectValue placeholder="Select an analyzed dataset" />
        </SelectTrigger>
        <SelectContent>
          {analyses.length === 0 && (
            <div className="px-3 py-4 text-xs text-muted-foreground text-center">
              No analyzed datasets yet
            </div>
          )}
          {analyses.map((d: DatasetAnalysis) => (
            <SelectItem key={d.datasetId} value={d.datasetId} disabled={d.datasetId === excludeId}>
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{d.datasetName}</span>
                <span className="text-[10px] text-muted-foreground">
                  ({d.results.length} rows)
                </span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg gradient-primary flex items-center justify-center">
          <GitCompare className="h-4 w-4 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">Compare Datasets</h1>
          <p className="text-xs text-muted-foreground">
            Side-by-side comparison of two analyzed datasets
          </p>
        </div>
      </div>

      <div className="stat-card">
        <div className="flex flex-col md:flex-row gap-4">
          {renderSelect("Dataset A", idA, setIdA, idB)}
          {renderSelect("Dataset B", idB, setIdB, idA)}
        </div>

        {sameSelected && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-md border border-warning/30 bg-warning/10">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
            <p className="text-xs text-foreground">
              Please select two <strong>different</strong> datasets to compare.
            </p>
          </div>
        )}

        {analyses.length === 0 && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-md border border-border bg-muted/40">
            <AlertTriangle className="h-4 w-4 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground">
              No analyzed datasets found. Run analysis on at least two datasets first.
            </p>
          </div>
        )}
      </div>

      {!ready && (idA || idB) && !sameSelected && (
        <div className="stat-card text-center py-12">
          <Database className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">Select two analyzed datasets</p>
          <p className="text-xs text-muted-foreground mt-1">
            Both Dataset A and Dataset B must point to analyses already stored.
          </p>
        </div>
      )}

      {ready && (
        <>
          {/* Side-by-side stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                { label: "Dataset A", data: a!, stats: statsA! },
                { label: "Dataset B", data: b!, stats: statsB! },
              ] as const
            ).map(({ label, data, stats }, idx) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="stat-card"
              >
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground/70">
                  {label}
                </p>
                <h3 className="text-sm font-semibold text-foreground truncate mt-0.5">
                  {data.datasetName}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {stats.total.toLocaleString()} rows · {data.textColumn}
                </p>

                <div className="grid grid-cols-2 gap-2 mt-4">
                  <div className="rounded-md border border-border/60 bg-background/40 p-2.5">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Positive</p>
                    <p className="text-lg font-bold text-success">{fmtPct(stats.pct.Positive)}</p>
                    <p className="text-[10px] text-muted-foreground">{stats.counts.Positive} rows</p>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2.5">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Negative</p>
                    <p className="text-lg font-bold text-destructive">{fmtPct(stats.pct.Negative)}</p>
                    <p className="text-[10px] text-muted-foreground">{stats.counts.Negative} rows</p>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2.5">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Neutral</p>
                    <p className="text-lg font-bold text-warning">{fmtPct(stats.pct.Neutral)}</p>
                    <p className="text-[10px] text-muted-foreground">{stats.counts.Neutral} rows</p>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2.5">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Avg Confidence</p>
                    <p className="text-lg font-bold text-primary">{fmtPct(stats.avgConf)}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Difference indicators */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="stat-card"
          >
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Difference (B vs A)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {(["Positive", "Negative", "Neutral"] as const).map((s) => {
                const diff = statsB!.pct[s] - statsA!.pct[s];
                return (
                  <div key={s} className="rounded-md border border-border/60 bg-background/40 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{s}</p>
                    <div className="mt-1">
                      <DiffBadge diff={diff} invert={s === "Negative"} />
                    </div>
                  </div>
                );
              })}
              <div className="rounded-md border border-border/60 bg-background/40 p-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Confidence</p>
                <div className="mt-1">
                  <DiffBadge diff={statsB!.avgConf - statsA!.avgConf} />
                </div>
              </div>
            </div>
          </motion.div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="stat-card"
            >
              <h3 className="text-sm font-semibold text-foreground mb-4">
                Sentiment Distribution (%)
              </h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={sentimentChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey={a!.datasetName} fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey={b!.datasetName} fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="stat-card"
            >
              <h3 className="text-sm font-semibold text-foreground mb-4">
                Negative % by Aspect
              </h3>
              {aspectChartData.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center text-xs text-muted-foreground">
                  Not enough aspect mentions to compare
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={aspectChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="aspect" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey={a!.datasetName} fill="hsl(var(--primary))" radius={[4, 4, 0, 0]}>
                      {aspectChartData.map((_, i) => (
                        <Cell key={i} fill="hsl(var(--primary))" />
                      ))}
                    </Bar>
                    <Bar dataKey={b!.datasetName} fill="hsl(var(--accent))" radius={[4, 4, 0, 0]}>
                      {aspectChartData.map((_, i) => (
                        <Cell key={i} fill="hsl(var(--accent))" />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </motion.div>
          </div>

          {/* Summary */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="stat-card"
          >
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Comparison Summary</h3>
            </div>
            <ul className="space-y-2">
              {summary.map((line, i) => (
                <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-foreground/90">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </>
      )}
    </div>
  );
}

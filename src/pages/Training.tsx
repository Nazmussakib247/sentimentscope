import { useMemo, useState } from "react";
import { Brain, Play, Loader2, Database, AlertCircle, Sparkles, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

import { useDatasets } from "@/hooks/useDatasets";
import {
  buildSamplesFromStored, trainModel, MODEL_META,
  type ModelId, type TrainingResult, type TrainProgress,
} from "@/lib/training/trainer";
import { pushNotification } from "@/hooks/useNotifications";
import { useTrainingResults } from "@/hooks/useTrainingResults";

const MODELS: ModelId[] = ["lr", "nb", "svm", "lstm"];

export default function Training() {
  const { datasets } = useDatasets();
  const [selected, setSelected] = useState<ModelId>("lstm");
  const [datasetId, setDatasetId] = useState<string>(datasets[0]?.id ?? "");
  const [training, setTraining] = useState(false);
  const [progress, setProgress] = useState<TrainProgress | null>(null);
  const [results, setResults] = useState<Partial<Record<ModelId, TrainingResult>>>({});
  const { save: saveTrainingResult } = useTrainingResults();

  // Re-sync dataset selection if list changes (e.g., new upload)
  if (!datasetId && datasets[0]) setDatasetId(datasets[0].id);
  const dataset = datasets.find((d) => d.id === datasetId);

  const result = results[selected];

  const handleTrain = async () => {
    if (!dataset) {
      toast.error("Upload a dataset first on the Datasets page.");
      return;
    }
    setTraining(true);
    setProgress({ phase: "preparing", pct: 0, message: "Starting…" });
    try {
      // Uses the label column captured at upload time when available,
      // otherwise auto-labels with the rule-based engine.
      const { samples, source } = buildSamplesFromStored(dataset.texts, dataset.labels);
      if (samples.length < 20) {
        toast.error("Need at least 20 rows to train. Upload a larger dataset.");
        setTraining(false);
        setProgress(null);
        return;
      }

      const res = await trainModel(selected, samples, source, (p) => {
        setProgress(p);
      });
      setResults((prev) => ({ ...prev, [selected]: res }));
      saveTrainingResult({
        ...res,
        datasetId: dataset.id,
        datasetName: dataset.name,
        trainedAt: new Date().toISOString(),
      });
      const acc = (res.accuracy * 100).toFixed(1);
      toast.success(`${res.modelName} trained — ${acc}% accuracy`);
      pushNotification({
        type: "success",
        title: `${res.modelName} trained`,
        description: `Accuracy ${acc}% on ${res.testSize} test samples (${source === "auto" ? "auto-labeled" : "labeled"})`,
        href: "/training",
      });
    } catch (err) {
      console.error("[Training] failed:", err);
      toast.error(err instanceof Error ? err.message : "Training failed");
    } finally {
      setTraining(false);
      setTimeout(() => setProgress(null), 800);
    }
  };

  const metricsData = useMemo(() => {
    if (!result) return [];
    return [
      { name: "Accuracy", value: +(result.accuracy * 100).toFixed(2) },
      { name: "Precision", value: +(result.precision * 100).toFixed(2) },
      { name: "Recall", value: +(result.recall * 100).toFixed(2) },
      { name: "F1 Score", value: +(result.f1 * 100).toFixed(2) },
    ];
  }, [result]);

  const noDatasets = datasets.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-header">Model Training</h1>
          <p className="page-subtitle">Train and evaluate sentiment analysis models on your data</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={datasetId} onValueChange={setDatasetId} disabled={noDatasets || training}>
            <SelectTrigger className="w-[220px] h-9 text-sm">
              <Database className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue placeholder="Choose dataset" />
            </SelectTrigger>
            <SelectContent>
              {datasets.map((d) => (
                <SelectItem key={d.id} value={d.id} className="text-sm">
                  {d.name} · {d.texts.length.toLocaleString()} rows
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={handleTrain}
            disabled={training || noDatasets}
            className="gradient-primary text-primary-foreground font-medium text-sm gap-2"
          >
            {training ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {training ? "Training..." : "Train Model"}
          </Button>
        </div>
      </div>

      {noDatasets && (
        <div className="stat-card flex items-start gap-3 border-amber-500/30">
          <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-foreground">No datasets available</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Upload a CSV on the Datasets page first. The training pipeline will auto-label rows
              if no <code className="text-foreground">label</code> column is present.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {MODELS.map((id) => {
          const m = MODEL_META[id];
          const r = results[id];
          return (
            <motion.div
              key={id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => setSelected(id)}
              className={`stat-card cursor-pointer transition-all ${selected === id ? "ring-1 ring-primary shadow-glow" : ""}`}
            >
              <Brain className={`h-5 w-5 mb-2 ${selected === id ? "text-primary" : "text-muted-foreground"}`} />
              <h3 className="text-sm font-semibold text-foreground">{m.name}</h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">{m.type}</p>
              {r ? (
                <p className="text-[11px] text-primary font-mono mt-2">
                  acc {(r.accuracy * 100).toFixed(1)}%
                </p>
              ) : (
                <p className="text-[10px] text-muted-foreground mt-2 italic">not trained</p>
              )}
            </motion.div>
          );
        })}
      </div>

      {progress && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="stat-card space-y-2"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="text-foreground font-medium flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              {progress.message}
            </span>
            <span className="font-mono text-muted-foreground">{progress.pct}%</span>
          </div>
          <Progress value={progress.pct} className="h-2" />
        </motion.div>
      )}

      {result && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
            <div className="stat-card">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Train / Test</p>
              <p className="text-lg font-mono font-semibold text-foreground mt-1">
                {result.trainSize.toLocaleString()} / {result.testSize.toLocaleString()}
              </p>
            </div>
            <div className="stat-card">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Vocabulary</p>
              <p className="text-lg font-mono font-semibold text-foreground mt-1">
                {result.vocabSize.toLocaleString()} <span className="text-xs text-muted-foreground">tokens</span>
              </p>
            </div>
            <div className="stat-card">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Duration</p>
              <p className="text-lg font-mono font-semibold text-foreground mt-1">
                {(result.durationMs / 1000).toFixed(2)}s
              </p>
            </div>
            <div className="stat-card">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Labels</p>
              <Badge variant="outline" className="mt-1 gap-1 text-xs">
                <Tag className="h-3 w-3" />
                {result.labelSource === "column" ? "from column" : "auto-labeled"}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
              <h3 className="text-sm font-semibold text-foreground mb-4">Performance Metrics</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={metricsData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(222,30%,18%)" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: "hsl(215,20%,55%)", fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fill: "hsl(215,20%,55%)", fontSize: 11 }} width={80} />
                  <Tooltip contentStyle={{ background: "hsl(222,44%,9%)", border: "1px solid hsl(222,30%,18%)", borderRadius: "8px", fontSize: 12 }} />
                  <Bar dataKey="value" fill="hsl(173,80%,50%)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card">
              <h3 className="text-sm font-semibold text-foreground mb-4">
                Confusion Matrix <span className="text-[10px] text-muted-foreground font-normal">(rows = true, cols = predicted)</span>
              </h3>
              <div className="flex justify-center">
                <div>
                  <div className="flex mb-1">
                    <div className="w-16" />
                    {["Pos", "Neg", "Neu"].map((l) => (
                      <div key={l} className="w-16 text-center text-[10px] text-muted-foreground font-medium">{l}</div>
                    ))}
                  </div>
                  {result.confusion.map((row, i) => {
                    const max = Math.max(...result.confusion.flat(), 1);
                    return (
                      <div key={i} className="flex">
                        <div className="w-16 flex items-center text-[10px] text-muted-foreground font-medium">
                          {["Pos", "Neg", "Neu"][i]}
                        </div>
                        {row.map((val, j) => {
                          const intensity = val / max;
                          const isdiag = i === j;
                          return (
                            <div
                              key={j}
                              className="w-16 h-14 flex items-center justify-center rounded-md m-0.5 text-xs font-mono font-semibold"
                              style={{
                                background: isdiag
                                  ? `hsl(173 80% 50% / ${intensity * 0.5})`
                                  : `hsl(0 72% 55% / ${intensity * 0.3})`,
                                color: isdiag ? "hsl(173,80%,50%)" : "hsl(0,72%,55%)",
                              }}
                            >
                              {val}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card">
            <h3 className="text-sm font-semibold text-foreground mb-1">Classification Report</h3>
            <p className="text-[10px] text-muted-foreground mb-4">
              Accuracy: {result.accuracy.toFixed(4)} · Model: {result.modelName}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full font-mono text-xs">
                <thead>
                  <tr className="border-b border-border/40">
                    <th className="text-left py-2 pr-6 text-muted-foreground font-medium w-32"></th>
                    <th className="text-right py-2 px-4 text-muted-foreground font-medium">precision</th>
                    <th className="text-right py-2 px-4 text-muted-foreground font-medium">recall</th>
                    <th className="text-right py-2 px-4 text-muted-foreground font-medium">f1-score</th>
                    <th className="text-right py-2 px-4 text-muted-foreground font-medium">support</th>
                  </tr>
                </thead>
                <tbody>
                  {result.perClass.map((c) => (
                    <tr key={c.label} className="border-b border-border/20">
                      <td className="py-2 pr-6 text-muted-foreground">{c.label}</td>
                      <td className="text-right py-2 px-4 text-foreground">{c.precision.toFixed(2)}</td>
                      <td className="text-right py-2 px-4 text-foreground">{c.recall.toFixed(2)}</td>
                      <td className="text-right py-2 px-4 text-foreground">{c.f1.toFixed(2)}</td>
                      <td className="text-right py-2 px-4 text-foreground">{c.support}</td>
                    </tr>
                  ))}
                  <tr><td colSpan={5} className="py-1"></td></tr>
                  <tr className="border-t border-border/40">
                    <td className="py-2 pr-6 text-muted-foreground">accuracy</td>
                    <td className="text-right py-2 px-4"></td>
                    <td className="text-right py-2 px-4"></td>
                    <td className="text-right py-2 px-4 text-primary font-semibold">{result.accuracy.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.weightedAvg.support}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-6 text-muted-foreground">macro avg</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.macroAvg.precision.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.macroAvg.recall.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.macroAvg.f1.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.macroAvg.support}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-6 text-muted-foreground">weighted avg</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.weightedAvg.precision.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.weightedAvg.recall.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.weightedAvg.f1.toFixed(2)}</td>
                    <td className="text-right py-2 px-4 text-foreground">{result.weightedAvg.support}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}

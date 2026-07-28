import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import {
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend, Tooltip,
} from "recharts";
import { MODEL_META, type ModelId } from "@/lib/training/trainer";
import { useTrainingResults } from "@/hooks/useTrainingResults";

const MODEL_IDS: ModelId[] = ["lr", "nb", "svm", "lstm"];

const MODEL_COLORS: Record<ModelId, string> = {
  lr: "hsl(173,80%,50%)",
  nb: "hsl(265,70%,60%)",
  svm: "hsl(38,92%,55%)",
  lstm: "hsl(152,70%,45%)",
};

const SHORT_NAME: Record<ModelId, string> = {
  lr: "LR",
  nb: "NB",
  svm: "SVM",
  lstm: "NN",
};

const tooltipStyle = {
  background: "hsl(222,44%,9%)",
  border: "1px solid hsl(222,30%,18%)",
  borderRadius: "8px",
  fontSize: 12,
};

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

export default function ModelCompare() {
  const { results } = useTrainingResults();
  const trained = MODEL_IDS.filter((id) => results[id]);
  const hasAny = trained.length > 0;

  const models = trained.map((id) => {
    const r = results[id]!;
    return {
      id,
      name: r.modelName,
      accuracy: +(r.accuracy * 100).toFixed(1),
      precision: +(r.precision * 100).toFixed(1),
      recall: +(r.recall * 100).toFixed(1),
      f1: +(r.f1 * 100).toFixed(1),
      trainTime: formatDuration(r.durationMs),
      dataset: r.datasetName,
      color: MODEL_COLORS[id],
    };
  });

  const radarData = (["Accuracy", "Precision", "Recall", "F1 Score"] as const).map((metric) => {
    const row: Record<string, string | number> = { metric };
    for (const m of models) {
      row[SHORT_NAME[m.id]] =
        metric === "Accuracy" ? m.accuracy
        : metric === "Precision" ? m.precision
        : metric === "Recall" ? m.recall
        : m.f1;
    }
    return row;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Model Comparison</h1>
        <p className="page-subtitle">
          Compare real evaluation metrics from models you trained in this browser
        </p>
      </div>

      {!hasAny ? (
        <div className="stat-card flex items-start gap-3 border-primary/30">
          <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-foreground">No trained models yet</h3>
            <p className="text-xs text-muted-foreground mt-1">
              This page shows the actual accuracy, precision, recall, and F1 of models you train —
              no placeholder numbers. Head to the{" "}
              <Link to="/training" className="text-primary hover:underline">
                Training page
              </Link>{" "}
              to train Logistic Regression, Naive Bayes, SVM, or the simplified neural network on
              one of your datasets. Results appear here automatically.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {models.map((m, i) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="stat-card"
              >
                <div className="h-1 rounded-full mb-3" style={{ background: m.color }} />
                <h3 className="text-sm font-semibold text-foreground">{m.name}</h3>
                <p className="text-[10px] text-muted-foreground mt-0.5 truncate" title={m.dataset}>
                  on {m.dataset}
                </p>
                <div className="mt-3 space-y-2">
                  {[
                    { label: "Accuracy", val: `${m.accuracy}%` },
                    { label: "Precision", val: `${m.precision}%` },
                    { label: "Recall", val: `${m.recall}%` },
                    { label: "F1 Score", val: `${m.f1}%` },
                    { label: "Train Time", val: m.trainTime },
                  ].map((r) => (
                    <div key={r.label} className="flex justify-between">
                      <span className="text-[10px] text-muted-foreground">{r.label}</span>
                      <span className="text-xs font-mono text-foreground">{r.val}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>

          {models.length >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="stat-card"
            >
              <h3 className="text-sm font-semibold text-foreground mb-4">Radar Comparison</h3>
              <ResponsiveContainer width="100%" height={350}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="hsl(222,30%,18%)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: "hsl(215,20%,55%)", fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fill: "hsl(215,20%,55%)", fontSize: 10 }} />
                  {models.map((m) => (
                    <Radar
                      key={m.id}
                      name={SHORT_NAME[m.id]}
                      dataKey={SHORT_NAME[m.id]}
                      stroke={m.color}
                      fill={m.color}
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  ))}
                  <Legend wrapperStyle={{ fontSize: 11, color: "hsl(215,20%,55%)" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                </RadarChart>
              </ResponsiveContainer>
            </motion.div>
          )}

          {trained.length < MODEL_IDS.length && (
            <p className="text-xs text-muted-foreground">
              {MODEL_IDS.filter((id) => !results[id])
                .map((id) => MODEL_META[id].name)
                .join(", ")}{" "}
              not trained yet —{" "}
              <Link to="/training" className="text-primary hover:underline">
                train them
              </Link>{" "}
              to complete the comparison.
            </p>
          )}
        </>
      )}
    </div>
  );
}

import { useState } from "react";
import { Send, Loader2, Sparkles, Zap, Target, Trash2, Smile, Frown, Meh } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { SAMPLE_TEXTS, type AnalysisResult } from "@/lib/sentiment/engine";
import { analyzeOne } from "@/lib/sentiment/api";
import { useHistory } from "@/hooks/useHistory";
import { ResultCard } from "@/components/sentiment/ResultCard";

const sentIcon = { Positive: Smile, Negative: Frown, Neutral: Meh } as const;
const sentColor = { Positive: "text-success", Negative: "text-destructive", Neutral: "text-warning" } as const;

export default function Predictions() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState<"fast" | "accurate">("fast");
  const { history, add, clear } = useHistory();

  const predict = async () => {
    if (!text.trim()) {
      toast.error("Please enter some text to analyze");
      return;
    }
    setLoading(true);
    const minDelay = new Promise((r) => setTimeout(r, model === "fast" ? 300 : 700));
    try {
      const [r] = await Promise.all([analyzeOne(text, model), minDelay]);
      setResult(r);
      add(r);
      setText("");
      toast.success(`${r.sentiment} · ${(r.confidence * 100).toFixed(0)}% confidence`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const trySample = () => {
    const sample = SAMPLE_TEXTS[Math.floor(Math.random() * SAMPLE_TEXTS.length)];
    setText(sample);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Sentiment Prediction</h1>
        <p className="page-subtitle">Hybrid AI + rule-based sentiment analysis with explainability</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter text in English or Bangla — emojis welcome 😊"
          className="w-full min-h-[110px] rounded-lg bg-secondary border-none p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Model</span>
            <div className="inline-flex rounded-lg bg-secondary p-0.5">
              <button
                onClick={() => setModel("fast")}
                className={`text-xs px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
                  model === "fast" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Zap className="h-3 w-3" /> Fast
              </button>
              <button
                onClick={() => setModel("accurate")}
                className={`text-xs px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
                  model === "accurate" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Target className="h-3 w-3" /> Accurate
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={trySample}
              className="text-xs gap-1.5 border-border text-foreground hover:bg-secondary"
            >
              <Sparkles className="h-3.5 w-3.5" /> Try sample
            </Button>
            <Button
              onClick={predict}
              disabled={loading || !text.trim()}
              className="gradient-primary text-primary-foreground font-medium text-sm gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {loading ? "Analyzing..." : "Analyze"}
            </Button>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {result && <ResultCard key={result.timestamp} result={result} />}
      </AnimatePresence>

      {history.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-foreground">Prediction History ({history.length})</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={clear}
              className="text-xs gap-1.5 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {history.map((p, i) => {
              const Icon = sentIcon[p.sentiment];
              return (
                <button
                  key={p.timestamp + "-" + i}
                  onClick={() => setResult(p)}
                  className="w-full text-left flex items-center gap-3 p-2.5 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${sentColor[p.sentiment]}`} />
                  <p className="text-xs text-foreground flex-1 truncate">{p.text}</p>
                  <span className={`text-[10px] font-medium ${sentColor[p.sentiment]}`}>
                    {p.sentiment} · {(p.confidence * 100).toFixed(0)}%
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
}

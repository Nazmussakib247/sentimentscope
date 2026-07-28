import { useState } from "react";
import { Smile, Frown, Meh, Sparkles, AlertTriangle, Info, ChevronDown, ChevronUp, HelpCircle, Workflow, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { AnalysisResult } from "@/lib/sentiment/engine";

const sentimentMeta = {
  Positive: { icon: Smile, color: "text-success", bg: "bg-success/10", border: "border-success/30" },
  Negative: { icon: Frown, color: "text-destructive", bg: "bg-destructive/10", border: "border-destructive/30" },
  Neutral: { icon: Meh, color: "text-warning", bg: "bg-warning/10", border: "border-warning/30" },
} as const;

export function HighlightedText({ result }: { result: AnalysisResult }) {
  return (
    <p className="text-sm leading-relaxed text-foreground">
      {result.highlights.map((h, i) => {
        if (h.polarity === "neutral") return <span key={i}>{h.word} </span>;
        const cls = h.polarity === "positive"
          ? "bg-success/20 text-success px-1 rounded"
          : "bg-destructive/20 text-destructive px-1 rounded";
        return <span key={i} className={cls}>{h.word} </span>;
      })}
    </p>
  );
}

export function ResultCard({ result }: { result: AnalysisResult }) {
  const meta = sentimentMeta[result.sentiment];
  const Icon = meta.icon;
  const [whyOpen, setWhyOpen] = useState(true);
  const [howOpen, setHowOpen] = useState(false);
  const hasExplain = result.topKeywords.length > 0 || result.ruleApplied.length > 0;

  // Derive a "base" sentiment by removing rule contribution heuristically.
  // The engine logs ruleApplied; if any rules fired we infer base differs from final.
  const rulesFired = result.ruleApplied.length > 0;
  const posKeywordImpact = result.topKeywords.filter((k) => k.impact > 0).reduce((s, k) => s + k.impact, 0);
  const negKeywordImpact = result.topKeywords.filter((k) => k.impact < 0).reduce((s, k) => s + Math.abs(k.impact), 0);
  const baseLabel: "Positive" | "Negative" | "Neutral" =
    posKeywordImpact > negKeywordImpact * 1.05
      ? "Positive"
      : negKeywordImpact > posKeywordImpact * 1.05
      ? "Negative"
      : "Neutral";
  const baseScore = Math.min(0.99, Math.max(0.5, (Math.max(posKeywordImpact, negKeywordImpact) / (posKeywordImpact + negKeywordImpact + 1)) + 0.4));
  const baseColor =
    baseLabel === "Positive" ? "text-success" : baseLabel === "Negative" ? "text-destructive" : "text-warning";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`stat-card border ${meta.border}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Icon className={`h-8 w-8 ${meta.color}`} />
          <div>
            <h3 className={`text-xl font-bold ${meta.color}`}>{result.sentiment}</h3>
            <p className="text-xs text-muted-foreground">
              Confidence: {(result.confidence * 100).toFixed(1)}% · {result.model === "accurate" ? "Accurate" : "Fast"} model · {result.language.toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {result.tone !== "Neutral" && (
            <span className="text-[10px] font-medium px-2 py-1 rounded-full bg-accent/15 text-accent border border-accent/30">
              {result.tone}
            </span>
          )}
          {result.isSarcastic && (
            <span className="text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
              Sarcastic
            </span>
          )}
          {result.emojis.length > 0 && (
            <span className="text-[10px] font-medium px-2 py-1 rounded-full bg-secondary text-foreground">
              {result.emojis.join(" ")}
            </span>
          )}
        </div>
      </div>

      {/* Highlighted text */}
      <div className="mb-4 p-3 rounded-lg bg-secondary/50">
        <p className="metric-label mb-2">Explainability</p>
        <HighlightedText result={result} />
      </div>

      {/* Score bars */}
      <div className="space-y-2 mb-4">
        {(["positive", "negative", "neutral"] as const).map((key) => (
          <div key={key} className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-16 capitalize">{key}</span>
            <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${result.scores[key] * 100}%` }}
                transition={{ duration: 0.6 }}
                className={`h-full rounded-full ${
                  key === "positive" ? "bg-success" : key === "negative" ? "bg-destructive" : "bg-warning"
                }`}
              />
            </div>
            <span className="text-xs font-mono text-muted-foreground w-12 text-right">
              {(result.scores[key] * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>

      {/* "Why this result?" expandable expert-system explanation */}
      {hasExplain && (
        <div className="mb-4 rounded-lg border border-border overflow-hidden">
          <button
            onClick={() => setWhyOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2 bg-secondary/40 hover:bg-secondary/60 transition-colors text-left"
            aria-expanded={whyOpen}
          >
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <HelpCircle className="h-3.5 w-3.5 text-primary" /> Why this result?
            </span>
            {whyOpen ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          <AnimatePresence initial={false}>
            {whyOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="p-3 space-y-3">
                  {result.topKeywords.length > 0 && (
                    <div>
                      <p className="metric-label mb-2 flex items-center gap-1.5">
                        <Sparkles className="h-3 w-3" /> Detected Keywords
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {result.topKeywords.map((k, i) => (
                          <span
                            key={i}
                            className={`text-xs font-medium px-2 py-1 rounded-md ${
                              k.impact > 0
                                ? "bg-success/15 text-success border border-success/30"
                                : "bg-destructive/15 text-destructive border border-destructive/30"
                            }`}
                          >
                            {k.word} <span className="opacity-60">({k.impact > 0 ? "+" : ""}{k.impact.toFixed(1)})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {result.ruleApplied.length > 0 && (
                    <div>
                      <p className="metric-label mb-2 flex items-center gap-1.5">
                        <Info className="h-3 w-3" /> Rules Applied
                      </p>
                      <ul className="space-y-1">
                        {result.ruleApplied.map((r, i) => (
                          <li key={i} className="text-[11px] text-muted-foreground">• {r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* "How this result was generated" — hybrid AI + expert system flow */}
      <div className="mb-4 rounded-lg border border-border overflow-hidden">
        <button
          onClick={() => setHowOpen((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-2 bg-secondary/40 hover:bg-secondary/60 transition-colors text-left"
          aria-expanded={howOpen}
        >
          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Workflow className="h-3.5 w-3.5 text-accent" /> How this result was generated
          </span>
          {howOpen ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
        </button>
        <AnimatePresence initial={false}>
          {howOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="p-3 space-y-3">
                <div className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/40 border border-border">
                  <div className="h-5 w-5 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">1</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">Base AI score</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Lexicon scoring on tokens →{" "}
                      <span className={`font-semibold ${baseColor}`}>{baseLabel} ({baseScore.toFixed(2)})</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/40 border border-border">
                  <div className="h-5 w-5 rounded-full bg-warning/15 text-warning text-[10px] font-bold flex items-center justify-center shrink-0">2</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">Expert system rules</p>
                    {rulesFired ? (
                      <ul className="mt-1 space-y-0.5">
                        {result.ruleApplied.map((r, i) => (
                          <li key={i} className="text-[11px] text-muted-foreground">• {r}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] text-muted-foreground mt-0.5">No rules triggered — base score kept as-is.</p>
                    )}
                  </div>
                </div>

                <div className={`flex items-start gap-3 p-2.5 rounded-lg ${meta.bg} border ${meta.border}`}>
                  <div className="h-5 w-5 rounded-full bg-success/15 text-success text-[10px] font-bold flex items-center justify-center shrink-0">3</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">Final adjusted sentiment</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className={`font-semibold ${baseColor}`}>{baseLabel}</span>
                      <ArrowRight className="h-3 w-3 text-muted-foreground" />
                      <span className={`font-semibold ${meta.color}`}>{result.sentiment} ({result.confidence.toFixed(2)})</span>
                      <span className="text-muted-foreground">· {result.model === "accurate" ? "Accurate" : "Fast"} model</span>
                    </p>
                  </div>
                </div>

                <p className="text-[10px] text-muted-foreground italic px-1">
                  Hybrid pipeline: AI lexicon scoring → rule-based linguistic adjustments → final explainable output.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Aspects */}
      {result.aspects.length > 0 && (
        <div className="mb-4">
          <p className="metric-label mb-2">Aspect-Based Sentiment</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {result.aspects.map((a) => {
              const m = sentimentMeta[a.sentiment];
              const AIcon = m.icon;
              return (
                <div key={a.aspect} className={`p-2.5 rounded-lg border ${m.border} ${m.bg}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">{a.aspect}</span>
                    <span className={`text-[10px] font-medium ${m.color} flex items-center gap-1`}>
                      <AIcon className="h-3 w-3" />
                      {a.sentiment}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 truncate">
                    matched: {a.matched.slice(0, 3).join(", ")}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quality warning */}
      {result.qualityWarning && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-warning/10 border border-warning/30">
          <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <p className="text-xs text-warning">{result.qualityWarning}</p>
        </div>
      )}
    </motion.div>
  );
}

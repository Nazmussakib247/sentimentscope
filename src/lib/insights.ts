import type { AnalysisResult, Sentiment } from "./sentiment/engine";

export type Insight = {
  level: "info" | "warning" | "success";
  icon: "TrendingDown" | "TrendingUp" | "AlertTriangle" | "Sparkles" | "Info";
  message: string;
};

export type Recommendation = {
  aspect: string;
  suggestion: string;
  severity: "high" | "medium" | "low";
};

const RECOMMENDATION_MAP: Record<string, string> = {
  Delivery: "Improve delivery speed and logistics tracking",
  Quality: "Tighten product quality control and QA checks",
  Service: "Improve customer support response time and training",
  Price: "Review pricing strategy and value perception",
  Support: "Expand support coverage and reduce response latency",
  Features: "Prioritize the most-requested features in next release",
};

const STOP = new Set([
  "the","a","an","is","it","this","that","of","and","or","but","i","you","we","they",
  "he","she","to","for","in","on","at","with","my","your","our","be","was","were",
  "are","am","been","have","has","had","do","does","did","not","no","so","very",
  "just","really","quite","much","more","most","also","than","then","as","by","from",
]);

export function generateInsights(results: AnalysisResult[]): {
  insights: Insight[];
  recommendations: Recommendation[];
} {
  const insights: Insight[] = [];
  const recommendations: Recommendation[] = [];

  if (!results || results.length === 0) {
    return { insights, recommendations };
  }

  const total = results.length;
  const counts: Record<Sentiment, number> = { Positive: 0, Negative: 0, Neutral: 0 };
  let sarcasmCount = 0;
  let confSum = 0;

  for (const r of results) {
    counts[r.sentiment]++;
    if (r.isSarcastic) sarcasmCount++;
    confSum += r.confidence;
  }

  const posShare = counts.Positive / total;
  const negShare = counts.Negative / total;
  const neuShare = counts.Neutral / total;
  const avgConf = confSum / total;
  const sarcasmRate = sarcasmCount / total;

  // Dominant sentiment
  const dominant = (Object.entries(counts) as [Sentiment, number][])
    .sort((a, b) => b[1] - a[1])[0];
  const dominantShare = dominant[1] / total;
  insights.push({
    level: dominant[0] === "Positive" ? "success" : dominant[0] === "Negative" ? "warning" : "info",
    icon: dominant[0] === "Positive" ? "TrendingUp" : dominant[0] === "Negative" ? "TrendingDown" : "Info",
    message: `Dominant sentiment is **${dominant[0]}** (${(dominantShare * 100).toFixed(0)}% of ${total.toLocaleString()} rows)`,
  });

  // Aspect aggregation
  const aspectStats: Record<string, { Positive: number; Negative: number; Neutral: number; total: number }> = {};
  for (const r of results) {
    for (const a of r.aspects || []) {
      if (!aspectStats[a.aspect]) aspectStats[a.aspect] = { Positive: 0, Negative: 0, Neutral: 0, total: 0 };
      aspectStats[a.aspect][a.sentiment]++;
      aspectStats[a.aspect].total++;
    }
  }

  const aspectNeg = Object.entries(aspectStats)
    .filter(([, s]) => s.total >= 3)
    .map(([name, s]) => ({ name, negPct: s.Negative / s.total, posPct: s.Positive / s.total, total: s.total }))
    .sort((a, b) => b.negPct - a.negPct);

  if (aspectNeg.length > 0) {
    const worst = aspectNeg[0];
    if (worst.negPct >= 0.3) {
      insights.push({
        level: "warning",
        icon: "TrendingDown",
        message: `Highest negative aspect: **${worst.name}** (${(worst.negPct * 100).toFixed(0)}% of ${worst.total} mentions are negative)`,
      });
    }
    const bestPos = [...aspectNeg].sort((a, b) => b.posPct - a.posPct)[0];
    if (bestPos.posPct >= 0.7) {
      insights.push({
        level: "success",
        icon: "Sparkles",
        message: `Strong positive signal on **${bestPos.name}** (${(bestPos.posPct * 100).toFixed(0)}% positive mentions)`,
      });
    }
  }

  // Trend rules
  if (negShare > 0.6) {
    insights.push({
      level: "warning",
      icon: "AlertTriangle",
      message: `Customer satisfaction is critically low — ${(negShare * 100).toFixed(0)}% of feedback is negative`,
    });
  } else if (negShare > 0.4) {
    insights.push({
      level: "warning",
      icon: "AlertTriangle",
      message: `High negative volume detected — over ${(negShare * 100).toFixed(0)}% of feedback is negative`,
    });
  }

  if (posShare > 0.7) {
    insights.push({
      level: "success",
      icon: "TrendingUp",
      message: `Strong positive sentiment overall (${(posShare * 100).toFixed(0)}% positive)`,
    });
  }

  if (sarcasmRate > 0.1) {
    insights.push({
      level: "info",
      icon: "Info",
      message: `Sarcasm detected in ${(sarcasmRate * 100).toFixed(0)}% of rows — true negativity may be higher`,
    });
  }

  if (avgConf < 0.6) {
    insights.push({
      level: "info",
      icon: "Info",
      message: `Many ambiguous rows — average confidence is ${(avgConf * 100).toFixed(0)}%, consider re-training`,
    });
  }

  if (neuShare > 0.5) {
    insights.push({
      level: "info",
      icon: "Info",
      message: `Over half of feedback is neutral (${(neuShare * 100).toFixed(0)}%) — consider richer prompts to elicit opinions`,
    });
  }

  // Recommendations from aspects
  for (const a of aspectNeg) {
    if (a.negPct < 0.4) continue;
    const suggestion = RECOMMENDATION_MAP[a.name];
    if (!suggestion) continue;
    const severity: Recommendation["severity"] =
      a.negPct >= 0.6 ? "high" : a.negPct >= 0.5 ? "medium" : "low";
    recommendations.push({ aspect: a.name, suggestion, severity });
    if (recommendations.length >= 4) break;
  }

  // Fallback: top negative keywords
  if (recommendations.length === 0 && negShare > 0.2) {
    const wordImpact: Record<string, number> = {};
    for (const r of results) {
      if (r.sentiment !== "Negative") continue;
      for (const k of r.topKeywords || []) {
        if (k.impact >= 0) continue;
        const w = k.word.toLowerCase();
        if (STOP.has(w) || w.length < 3) continue;
        wordImpact[w] = (wordImpact[w] || 0) + Math.abs(k.impact);
      }
    }
    const topWords = Object.entries(wordImpact)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([w]) => w);
    if (topWords.length > 0) {
      recommendations.push({
        aspect: "General",
        suggestion: `Investigate top negative keywords: ${topWords.join(", ")}`,
        severity: negShare > 0.4 ? "high" : "medium",
      });
    }
  }

  // Always add a positive reinforcement if doing well
  if (recommendations.length === 0 && posShare > 0.6) {
    recommendations.push({
      aspect: "General",
      suggestion: "Maintain current quality and amplify positive customer stories in marketing",
      severity: "low",
    });
  }

  return { insights, recommendations };
}

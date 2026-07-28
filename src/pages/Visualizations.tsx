import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, AreaChart, Area,
} from "recharts";
import { useHistory } from "@/hooks/useHistory";
import { Inbox } from "lucide-react";

const tooltipStyle = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--popover-foreground))",
};

const STOPWORDS = new Set([
  "the","a","an","is","it","this","that","of","and","or","but","i","you","we","they",
  "he","she","to","for","in","on","at","with","my","your","our","be","was","were",
  "are","am","been","have","has","had","do","does","did","not","no","so","very",
  "just","really","quite","much","more","most","also","than","then","as","by","from",
]);

export default function Visualizations() {
  const { history } = useHistory();

  const data = useMemo(() => {
    const sentDist = [
      { name: "Positive", value: history.filter((h) => h.sentiment === "Positive").length, color: "hsl(var(--success))" },
      { name: "Negative", value: history.filter((h) => h.sentiment === "Negative").length, color: "hsl(var(--destructive))" },
      { name: "Neutral", value: history.filter((h) => h.sentiment === "Neutral").length, color: "hsl(var(--warning))" },
    ];

    const wordMap = new Map<string, number>();
    for (const h of history) {
      const words = h.text.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
      for (const w of words) {
        if (w.length < 3 || STOPWORDS.has(w)) continue;
        wordMap.set(w, (wordMap.get(w) || 0) + 1);
      }
    }
    const wordFreq = Array.from(wordMap.entries())
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Group by day for timeline
    const byDay = new Map<string, { positive: number; negative: number; neutral: number }>();
    for (const h of history) {
      const d = new Date(h.timestamp);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      const cur = byDay.get(key) || { positive: 0, negative: 0, neutral: 0 };
      cur[h.sentiment.toLowerCase() as "positive" | "negative" | "neutral"]++;
      byDay.set(key, cur);
    }
    const timeline = Array.from(byDay.entries())
      .map(([date, v]) => ({ date, ...v }))
      .reverse();

    // Aspect distribution
    const aspectMap = new Map<string, { Positive: number; Negative: number; Neutral: number }>();
    for (const h of history) {
      for (const a of h.aspects) {
        const cur = aspectMap.get(a.aspect) || { Positive: 0, Negative: 0, Neutral: 0 };
        cur[a.sentiment]++;
        aspectMap.set(a.aspect, cur);
      }
    }
    const aspectData = Array.from(aspectMap.entries()).map(([aspect, v]) => ({ aspect, ...v }));

    return { sentDist, wordFreq, timeline, aspectData };
  }, [history]);

  if (history.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-header">Visualizations</h1>
          <p className="page-subtitle">Live dashboards from your analysis history</p>
        </div>
        <div className="stat-card flex flex-col items-center justify-center py-16 text-center">
          <Inbox className="h-12 w-12 text-muted-foreground mb-3" />
          <p className="text-sm font-medium text-foreground">No analyses yet</p>
          <p className="text-xs text-muted-foreground mt-1">Run some predictions to populate the dashboards.</p>
        </div>
      </div>
    );
  }

  // Word cloud sizing
  const maxCount = data.wordFreq[0]?.count || 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Visualizations</h1>
        <p className="page-subtitle">Live dashboards built from {history.length} analyses</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Sentiment Distribution</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={data.sentDist} cx="50%" cy="50%" innerRadius={60} outerRadius={95} dataKey="value" strokeWidth={0}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                {data.sentDist.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Top Word Frequencies</h3>
          {data.wordFreq.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.wordFreq} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis type="category" dataKey="word" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} width={70} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" fill="hsl(var(--accent))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-10">Not enough data</p>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card lg:col-span-2">
          <h3 className="text-sm font-semibold text-foreground mb-4">Sentiment Timeline</h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data.timeline}>
              <defs>
                <linearGradient id="posGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="negGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="neuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--warning))" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="hsl(var(--warning))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="positive" stroke="hsl(var(--success))" fill="url(#posGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="negative" stroke="hsl(var(--destructive))" fill="url(#negGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="neutral" stroke="hsl(var(--warning))" fill="url(#neuGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Word Cloud</h3>
          {data.wordFreq.length > 0 ? (
            <div className="flex flex-wrap gap-2 items-center justify-center min-h-[200px]">
              {data.wordFreq.map((w) => {
                const size = 12 + (w.count / maxCount) * 28;
                const opacity = 0.5 + (w.count / maxCount) * 0.5;
                return (
                  <span
                    key={w.word}
                    style={{ fontSize: `${size}px`, opacity }}
                    className="font-semibold text-primary"
                  >
                    {w.word}
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-10">Not enough data</p>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Aspect-Based Sentiment</h3>
          {data.aspectData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.aspectData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="aspect" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Positive" stackId="a" fill="hsl(var(--success))" />
                <Bar dataKey="Neutral" stackId="a" fill="hsl(var(--warning))" />
                <Bar dataKey="Negative" stackId="a" fill="hsl(var(--destructive))" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-10">No aspects detected yet</p>
          )}
        </motion.div>
      </div>
    </div>
  );
}

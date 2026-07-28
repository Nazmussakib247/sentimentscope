import { useMemo } from "react";
import { Activity, Database, Brain, TrendingUp, Smile, Frown, Meh } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { motion } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from "recharts";
import { useHistory } from "@/hooks/useHistory";

const sentimentColors: Record<string, string> = {
  Positive: "text-success",
  Negative: "text-destructive",
  Neutral: "text-warning",
};
const sentIcons = { Positive: Smile, Negative: Frown, Neutral: Meh } as const;

const tooltipStyle = {
  background: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  fontSize: 12,
  color: "hsl(var(--popover-foreground))",
};

export default function Dashboard() {
  const { history } = useHistory();

  const stats = useMemo(() => {
    const total = history.length;
    const pos = history.filter((h) => h.sentiment === "Positive").length;
    const neg = history.filter((h) => h.sentiment === "Negative").length;
    const neu = history.filter((h) => h.sentiment === "Neutral").length;
    const avgConf = total > 0 ? (history.reduce((s, h) => s + h.confidence, 0) / total) * 100 : 0;
    const aspects = new Set<string>();
    history.forEach((h) => h.aspects.forEach((a) => aspects.add(a.aspect)));

    // Last 7 days bucket
    const days: { name: string; positive: number; negative: number; neutral: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toLocaleDateString("en-US", { weekday: "short" });
      const startTs = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const endTs = startTs + 24 * 3600 * 1000;
      const day = history.filter((h) => h.timestamp >= startTs && h.timestamp < endTs);
      days.push({
        name: key,
        positive: day.filter((h) => h.sentiment === "Positive").length,
        negative: day.filter((h) => h.sentiment === "Negative").length,
        neutral: day.filter((h) => h.sentiment === "Neutral").length,
      });
    }

    const pie = [
      { name: "Positive", value: pos, color: "hsl(var(--success))" },
      { name: "Negative", value: neg, color: "hsl(var(--destructive))" },
      { name: "Neutral", value: neu, color: "hsl(var(--warning))" },
    ];

    return { total, pos, neg, neu, avgConf, aspectsCount: aspects.size, days, pie };
  }, [history]);

  const recent = history.slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Dashboard</h1>
        <p className="page-subtitle">Overview of your sentiment analysis activity</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Analyses" value={stats.total.toLocaleString()} change={`${stats.pos} positive`} changeType="positive" icon={Activity} />
        <StatCard label="Aspects Tracked" value={String(stats.aspectsCount)} change="Price · Quality · Service · Delivery" changeType="positive" icon={Database} />
        <StatCard label="Models Available" value="2" change="Fast · Accurate" changeType="positive" icon={Brain} />
        <StatCard label="Avg Confidence" value={`${stats.avgConf.toFixed(1)}%`} change={stats.total > 0 ? "Live data" : "No data yet"} changeType="positive" icon={TrendingUp} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card lg:col-span-2">
          <h3 className="text-sm font-semibold text-foreground mb-4">Last 7 Days</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={stats.days}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="positive" fill="hsl(var(--success))" radius={[3, 3, 0, 0]} />
              <Bar dataKey="negative" fill="hsl(var(--destructive))" radius={[3, 3, 0, 0]} />
              <Bar dataKey="neutral" fill="hsl(var(--warning))" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Sentiment Split</h3>
          {stats.total > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={stats.pie} cx="50%" cy="50%" innerRadius={50} outerRadius={75} dataKey="value" strokeWidth={0}>
                    {stats.pie.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                {stats.pie.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                    <span className="text-[10px] text-muted-foreground">{d.name} ({d.value})</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-10">No analyses yet</p>
          )}
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Confidence Trend</h3>
          {history.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={[...history].reverse().slice(-20).map((h, i) => ({ idx: String(i + 1), confidence: +(h.confidence * 100).toFixed(1) }))}>
                <defs>
                  <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="idx" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis domain={[40, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="confidence" stroke="hsl(var(--primary))" fill="url(#accGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-10">No data</p>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="stat-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">Recent Predictions</h3>
          {recent.length > 0 ? (
            <div className="space-y-3">
              {recent.map((p, i) => {
                const Icon = sentIcons[p.sentiment];
                return (
                  <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary/50">
                    <Icon className={`h-4 w-4 shrink-0 ${sentimentColors[p.sentiment]}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-foreground truncate">{p.text}</p>
                      <p className={`text-[10px] ${sentimentColors[p.sentiment]}`}>
                        {p.sentiment} · {(p.confidence * 100).toFixed(0)}%
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-10">No predictions yet</p>
          )}
        </motion.div>
      </div>
    </div>
  );
}

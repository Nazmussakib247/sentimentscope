import { useMemo, useState } from "react";
import { Users, Brain, Database, Activity, Shield, Trash2, Download, RefreshCw, HardDrive, FileText, AlertTriangle } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useDatasets, formatBytes } from "@/hooks/useDatasets";
import { useDatasetAnalyses } from "@/hooks/useDatasetAnalyses";
import { useHistory } from "@/hooks/useHistory";
import { useAuth, getInitials } from "@/hooks/useAuth";
import { toast } from "sonner";

type StoredAccount = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

function readAllAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem("sentimentscope:users");
    if (!raw) return [];
    const arr = JSON.parse(raw) as Array<StoredAccount & { password?: string }>;
    return arr.map(({ password: _p, ...rest }) => rest);
  } catch {
    return [];
  }
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "—";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function Admin() {
  const { user } = useAuth();
  const { datasets, remove: removeDataset, clear: clearDatasets } = useDatasets();
  const { analyses, remove: removeAnalysis, clear: clearAnalyses } = useDatasetAnalyses();
  const { history, clear: clearHistory } = useHistory();
  const [accounts, setAccounts] = useState<StoredAccount[]>(() => readAllAccounts());
  const [search, setSearch] = useState("");
  const [tick, setTick] = useState(0);

  const refresh = () => {
    setAccounts(readAllAccounts());
    setTick((t) => t + 1);
    toast.success("Refreshed");
  };

  // Real metrics
  const totalRowsAnalyzed = useMemo(
    () => analyses.reduce((sum, a) => sum + a.results.length, 0) + history.length,
    [analyses, history],
  );

  const totalStorageBytes = useMemo(
    () => datasets.reduce((sum, d) => sum + (d.size || 0), 0),
    [datasets],
  );

  const sentimentTotals = useMemo(() => {
    const all = [...history, ...analyses.flatMap((a) => a.results)];
    const pos = all.filter((r) => r.sentiment === "Positive").length;
    const neg = all.filter((r) => r.sentiment === "Negative").length;
    const neu = all.filter((r) => r.sentiment === "Neutral").length;
    return { pos, neg, neu, total: all.length };
  }, [history, analyses]);

  const avgConfidence = useMemo(() => {
    const all = [...history, ...analyses.flatMap((a) => a.results)];
    if (all.length === 0) return 0;
    return all.reduce((s, r) => s + (r.confidence || 0), 0) / all.length;
  }, [history, analyses]);

  // Per-user activity (uses real local accounts + count of analyses owned by current session as best-effort)
  const userRows = useMemo(() => {
    const list: Array<StoredAccount & { analyses: number; lastActive: string; isCurrent: boolean }> = accounts.map((a) => ({
      ...a,
      analyses: 0,
      lastActive: timeAgo(a.createdAt),
      isCurrent: user?.id === a.id,
    }));
    // attribute current usage to the active user
    if (user) {
      const idx = list.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        list[idx].analyses = totalRowsAnalyzed;
        list[idx].lastActive = "active now";
      } else {
        list.unshift({
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
          analyses: totalRowsAnalyzed,
          lastActive: "active now",
          isCurrent: true,
        });
      }
    }
    const filtered = search
      ? list.filter(
          (u) =>
            u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.email.toLowerCase().includes(search.toLowerCase()),
        )
      : list;
    return filtered.sort((a, b) => b.analyses - a.analyses);
    // 'tick' intentionally triggers a re-read of localStorage-derived data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts, user, totalRowsAnalyzed, search, tick]);

  const datasetRows = useMemo(() => {
    return datasets.map((d) => {
      const analysis = analyses.find((a) => a.datasetId === d.id);
      return {
        id: d.id,
        name: d.name,
        rows: d.rows,
        size: d.size,
        date: d.date,
        status: d.status,
        analyzed: !!analysis,
        analyzedRows: analysis?.results.length || 0,
      };
    });
  }, [datasets, analyses]);

  const exportSystemReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      currentUser: user ? { id: user.id, name: user.name, email: user.email } : null,
      stats: {
        users: userRows.length,
        datasets: datasets.length,
        analyses: analyses.length,
        totalRowsAnalyzed,
        storageBytes: totalStorageBytes,
        avgConfidence,
        sentimentTotals,
      },
      datasets: datasetRows,
      users: userRows.map(({ isCurrent: _i, ...u }) => u),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `system-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("System report downloaded");
  };

  const handleClearAll = () => {
    clearDatasets();
    clearAnalyses();
    clearHistory();
    toast.success("All system data cleared");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <div>
            <h1 className="page-header">Admin Panel</h1>
            <p className="page-subtitle">Real-time monitoring of users, datasets, and system activity</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportSystemReport}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export Report
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Clear All Data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all system data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all datasets, analyses, and prediction history from this browser.
                  User accounts will be preserved. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleClearAll}>Clear all data</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={userRows.length.toString()}
          change={user ? `1 active session` : "no active session"}
          changeType={user ? "positive" : "neutral"}
          icon={Users}
        />
        <StatCard
          label="Datasets"
          value={datasets.length.toString()}
          change={`${datasetRows.filter((d) => d.analyzed).length} analyzed`}
          changeType="neutral"
          icon={Database}
        />
        <StatCard
          label="Rows Analyzed"
          value={totalRowsAnalyzed.toLocaleString()}
          change={`${analyses.length} dataset runs`}
          changeType="positive"
          icon={Activity}
        />
        <StatCard
          label="Storage Used"
          value={formatBytes(totalStorageBytes)}
          change={`avg conf ${(avgConfidence * 100).toFixed(0)}%`}
          changeType="neutral"
          icon={HardDrive}
        />
      </div>

      {/* Sentiment overview */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="stat-card"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" /> System-Wide Sentiment Distribution
          </h3>
          <span className="text-xs text-muted-foreground">{sentimentTotals.total.toLocaleString()} total predictions</span>
        </div>
        {sentimentTotals.total === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No predictions yet. Run an analysis to see sentiment breakdown here.
          </p>
        ) : (
          <div className="space-y-2.5">
            {[
              { label: "Positive", count: sentimentTotals.pos, color: "bg-success" },
              { label: "Neutral", count: sentimentTotals.neu, color: "bg-muted-foreground" },
              { label: "Negative", count: sentimentTotals.neg, color: "bg-destructive" },
            ].map((row) => {
              const pct = sentimentTotals.total > 0 ? (row.count / sentimentTotals.total) * 100 : 0;
              return (
                <div key={row.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="font-mono text-foreground">
                      {row.count.toLocaleString()} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div className={`h-full ${row.color} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* User Management */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="stat-card overflow-hidden"
      >
        <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-foreground">User Management</h3>
          <Input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 text-xs max-w-xs"
          />
        </div>
        {userRows.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No registered users found in this browser.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  {["User", "Email", "Role", "Predictions", "Last Active"].map((h) => (
                    <th key={h} className="text-left py-2.5 px-3 text-muted-foreground font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {userRows.map((u) => (
                  <tr key={u.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="py-3 px-3 text-foreground font-medium">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] font-semibold">
                          {getInitials(u.name)}
                        </div>
                        {u.name}
                        {u.isCurrent && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/20 text-primary font-medium">
                            YOU
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground">{u.email}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-secondary text-muted-foreground">
                        User
                      </span>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground font-mono">
                      {u.analyses.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-muted-foreground">{u.lastActive}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Dataset Management */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="stat-card overflow-hidden"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Database className="h-4 w-4 text-primary" /> Dataset Management
        </h3>
        {datasetRows.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No datasets uploaded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  {["Dataset", "Rows", "Size", "Uploaded", "Status", "Actions"].map((h) => (
                    <th key={h} className="text-left py-2.5 px-3 text-muted-foreground font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {datasetRows.map((d) => (
                  <tr key={d.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="py-3 px-3 text-foreground font-medium truncate max-w-[200px]">{d.name}</td>
                    <td className="py-3 px-3 text-muted-foreground font-mono">{d.rows.toLocaleString()}</td>
                    <td className="py-3 px-3 text-muted-foreground font-mono">{formatBytes(d.size)}</td>
                    <td className="py-3 px-3 text-muted-foreground">{timeAgo(d.date)}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          d.analyzed
                            ? "bg-success/20 text-success"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {d.analyzed ? `Analyzed (${d.analyzedRows})` : d.status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1">
                        {d.analyzed && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[10px]"
                            onClick={() => {
                              removeAnalysis(d.id);
                              toast.success("Analysis cleared");
                            }}
                          >
                            Clear analysis
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-destructive hover:text-destructive"
                          onClick={() => {
                            removeDataset(d.id);
                            removeAnalysis(d.id);
                            toast.success(`Deleted "${d.name}"`);
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Recent Activity */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="stat-card overflow-hidden"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" /> Recent Analysis Activity
        </h3>
        {analyses.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No recent analysis runs.
          </p>
        ) : (
          <div className="space-y-2">
            {analyses.slice(0, 8).map((a) => {
              const pos = a.results.filter((r) => r.sentiment === "Positive").length;
              const neg = a.results.filter((r) => r.sentiment === "Negative").length;
              const neu = a.results.filter((r) => r.sentiment === "Neutral").length;
              return (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-secondary/30 text-xs"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-foreground truncate">{a.datasetName}</div>
                    <div className="text-muted-foreground text-[10px] mt-0.5">
                      {a.results.length} rows · column "{a.textColumn}" · {timeAgo(a.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10px] shrink-0">
                    <span className="text-success">+{pos}</span>
                    <span className="text-muted-foreground">~{neu}</span>
                    <span className="text-destructive">-{neg}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* System Health */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="stat-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-primary" /> System Health
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-secondary/40">
            <div className="text-muted-foreground mb-1">Storage Quota</div>
            <div className="font-mono text-foreground">
              {formatBytes(totalStorageBytes)} / ~5 MB
            </div>
            <div className="h-1.5 mt-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full bg-primary"
                style={{ width: `${Math.min(100, (totalStorageBytes / (5 * 1024 * 1024)) * 100)}%` }}
              />
            </div>
          </div>
          <div className="p-3 rounded-lg bg-secondary/40">
            <div className="text-muted-foreground mb-1">Avg Model Confidence</div>
            <div className="font-mono text-foreground">{(avgConfidence * 100).toFixed(1)}%</div>
            <div
              className={`text-[10px] mt-2 ${
                avgConfidence >= 0.7 ? "text-success" : avgConfidence >= 0.5 ? "text-warning" : "text-destructive"
              }`}
            >
              {avgConfidence >= 0.7 ? "Healthy" : avgConfidence >= 0.5 ? "Acceptable" : avgConfidence > 0 ? "Low — retrain advised" : "No data"}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-secondary/40">
            <div className="text-muted-foreground mb-1">History Buffer</div>
            <div className="font-mono text-foreground">{history.length} / 200</div>
            <div className="text-[10px] mt-2 text-muted-foreground">Single-prediction history</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

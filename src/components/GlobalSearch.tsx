import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowRight } from "lucide-react";
import {
  LayoutDashboard, Database, Wand2, Brain, MessageSquare, FileStack,
  BarChart3, GitCompare, Link as LinkIcon, Download,
  Shield, User as UserIcon,
} from "lucide-react";

type Entry = {
  title: string;
  description: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
};

const ENTRIES: Entry[] = [
  { title: "Dashboard", description: "Overview, stats, and recent activity", url: "/", icon: LayoutDashboard, keywords: "home overview stats" },
  { title: "Datasets", description: "Upload and manage CSV datasets", url: "/datasets", icon: Database, keywords: "csv upload data" },
  { title: "Preprocessing", description: "Clean, tokenize, and normalize text", url: "/preprocessing", icon: Wand2, keywords: "clean tokenize stopwords" },
  { title: "Model Training", description: "Train LR, NB, SVM, and an LSTM-inspired neural net", url: "/training", icon: Brain, keywords: "train model machine learning lstm" },
  { title: "Predictions", description: "Single-text sentiment prediction", url: "/predictions", icon: MessageSquare, keywords: "predict text single" },
  { title: "Batch Predict", description: "Predict sentiment over a CSV", url: "/batch", icon: FileStack, keywords: "bulk csv batch" },
  { title: "Visualizations", description: "Charts and aggregate insights", url: "/visualizations", icon: BarChart3, keywords: "charts graphs insights" },
  { title: "Model Compare", description: "Compare model performance", url: "/compare", icon: GitCompare, keywords: "compare models radar" },
  { title: "Compare Datasets", description: "Side-by-side dataset comparison", url: "/compare-datasets", icon: GitCompare, keywords: "compare datasets diff" },
  { title: "Kaggle Bookmarks", description: "Save Kaggle dataset links to download and upload", url: "/kaggle", icon: LinkIcon, keywords: "kaggle bookmark dataset import" },
  { title: "Export", description: "Download history and analyses", url: "/export", icon: Download, keywords: "export download csv json" },
  { title: "Admin", description: "System metrics and management", url: "/admin", icon: Shield, keywords: "admin users metrics" },
  { title: "Profile", description: "Manage your account", url: "/profile", icon: UserIcon, keywords: "profile account settings" },
];

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ENTRIES.slice(0, 6);
    return ENTRIES.filter((e) =>
      e.title.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q) ||
      e.keywords.toLowerCase().includes(q),
    ).slice(0, 8);
  }, [query]);

  useEffect(() => setActiveIdx(0), [query]);

  // Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const go = (entry: Entry) => {
    navigate(entry.url);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIdx];
      if (target) go(target);
    }
  };

  return (
    <div ref={containerRef} className="relative hidden md:block">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search anything..."
        aria-label="Search the app"
        className="h-8 w-64 rounded-lg bg-secondary border-none pl-9 pr-12 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
      />
      <kbd className="absolute right-2 top-1/2 -translate-y-1/2 hidden lg:inline-flex items-center px-1.5 h-4 rounded text-[9px] font-mono text-muted-foreground bg-background/60 border border-border pointer-events-none">
        ⌘K
      </kbd>

      {open && (
        <div className="absolute top-full left-0 mt-2 w-80 rounded-lg border border-border bg-popover shadow-xl overflow-hidden z-50 animate-in fade-in-0 slide-in-from-top-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs text-muted-foreground">No results for "{query}"</p>
            </div>
          ) : (
            <ul className="py-1 max-h-80 overflow-auto">
              {filtered.map((e, idx) => {
                const Icon = e.icon;
                const active = idx === activeIdx;
                return (
                  <li key={e.url}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => go(e)}
                      className={`w-full text-left px-3 py-2 flex items-center gap-2.5 transition-colors ${
                        active ? "bg-secondary" : "hover:bg-secondary/60"
                      }`}
                    >
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">{e.title}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{e.description}</p>
                      </div>
                      <ArrowRight className={`h-3 w-3 shrink-0 transition-opacity ${active ? "opacity-100 text-primary" : "opacity-0"}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="px-3 py-1.5 border-t border-border bg-background/50 flex items-center justify-between text-[9px] text-muted-foreground">
            <span>↑↓ navigate · ↵ open · esc close</span>
            <span>{filtered.length} result{filtered.length === 1 ? "" : "s"}</span>
          </div>
        </div>
      )}
    </div>
  );
}

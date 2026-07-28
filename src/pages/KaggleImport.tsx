import { useEffect, useState } from "react";
import { Link as LinkIcon, ExternalLink, Info, BookmarkPlus, Trash2, CheckCircle2, AlertCircle, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Link } from "react-router-dom";

type KaggleBookmark = {
  id: string;
  url: string;
  owner: string;
  slug: string;
  title: string;
  addedAt: string;
};

const BOOKMARKS_KEY = "sentimentscope:kaggle-bookmarks";

function readBookmarks(): KaggleBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as KaggleBookmark[]) : [];
  } catch {
    return [];
  }
}

function writeBookmarks(items: KaggleBookmark[]) {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

/** Parses a Kaggle dataset URL → { owner, slug } or null. */
function parseKaggleUrl(input: string): { owner: string; slug: string; canonical: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accept full URLs or paths like "kaggle.com/datasets/owner/slug" or "owner/slug"
  let path = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      if (!u.hostname.includes("kaggle.com")) return null;
      path = u.pathname;
    } else if (trimmed.includes("kaggle.com")) {
      path = trimmed.substring(trimmed.indexOf("kaggle.com") + "kaggle.com".length);
    }
  } catch {
    return null;
  }

  // Match /datasets/owner/slug or owner/slug
  const m = path.match(/(?:^|\/)(?:datasets\/)?([\w-]+)\/([\w-]+)/i);
  if (!m) return null;
  const [, owner, slug] = m;
  if (owner === "datasets") return null;
  return {
    owner,
    slug,
    canonical: `https://www.kaggle.com/datasets/${owner}/${slug}`,
  };
}

function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

const POPULAR = [
  { name: "Twitter Sentiment Analysis", url: "https://www.kaggle.com/datasets/kazanova/sentiment140", rows: "1.6M" },
  { name: "IMDB Movie Reviews", url: "https://www.kaggle.com/datasets/lakshmi25npathi/imdb-dataset-of-50k-movie-reviews", rows: "50K" },
  { name: "Amazon Product Reviews", url: "https://www.kaggle.com/datasets/bittlingmayer/amazonreviews", rows: "3.6M" },
  { name: "Yelp Reviews", url: "https://www.kaggle.com/datasets/yelp-dataset/yelp-dataset", rows: "6.9M" },
];

export default function KaggleImport() {
  const [url, setUrl] = useState("");
  const [bookmarks, setBookmarks] = useState<KaggleBookmark[]>(() => readBookmarks());
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ReturnType<typeof parseKaggleUrl>>(null);

  // Live-validate as the user types
  useEffect(() => {
    if (!url.trim()) {
      setError(null);
      setParsed(null);
      return;
    }
    const result = parseKaggleUrl(url);
    if (!result) {
      setError("That doesn't look like a valid Kaggle dataset URL.");
      setParsed(null);
    } else {
      setError(null);
      setParsed(result);
    }
  }, [url]);

  const saveBookmark = () => {
    if (!parsed) return;
    const exists = bookmarks.find((b) => b.owner === parsed.owner && b.slug === parsed.slug);
    if (exists) {
      toast.info("Already saved to your bookmarks");
      return;
    }
    const item: KaggleBookmark = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: parsed.canonical,
      owner: parsed.owner,
      slug: parsed.slug,
      title: titleFromSlug(parsed.slug),
      addedAt: new Date().toISOString(),
    };
    const next = [item, ...bookmarks];
    setBookmarks(next);
    writeBookmarks(next);
    setUrl("");
    toast.success(`Saved "${item.title}"`);
  };

  const removeBookmark = (id: string) => {
    const next = bookmarks.filter((b) => b.id !== id);
    setBookmarks(next);
    writeBookmarks(next);
    toast.success("Bookmark removed");
  };

  const applyPopular = (popUrl: string) => {
    setUrl(popUrl);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-header">Kaggle Bookmarks</h1>
        <p className="page-subtitle">Save links to Kaggle datasets, then download their CSVs and upload them on the Datasets page</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
        <div className="flex items-start gap-3 mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            Paste a Kaggle dataset URL to validate and bookmark it. Then download its CSV from Kaggle and upload it on the{" "}
            <Link to="/datasets" className="text-primary hover:underline font-medium">Datasets</Link> page.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1">
            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.kaggle.com/datasets/owner/dataset-name"
              className="w-full h-10 rounded-lg bg-secondary border-none pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <Button
            onClick={saveBookmark}
            disabled={!parsed}
            className="gradient-primary text-primary-foreground font-medium text-sm gap-1.5"
          >
            <BookmarkPlus className="h-3.5 w-3.5" /> Save
          </Button>
        </div>

        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 flex items-start gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-3.5 w-3.5 text-destructive shrink-0 mt-0.5" />
            <p className="text-xs text-destructive">{error}</p>
          </motion.div>
        )}

        {parsed && !error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 p-3 rounded-lg bg-success/10 border border-success/20">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground">Valid dataset detected</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  <span className="font-mono">{parsed.owner}/{parsed.slug}</span>
                </p>
                <a
                  href={parsed.canonical}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 mt-1.5 text-[11px] text-primary hover:underline"
                >
                  Open on Kaggle <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="stat-card">
        <h3 className="text-sm font-semibold text-foreground mb-3">Your Bookmarks ({bookmarks.length})</h3>
        {bookmarks.length === 0 ? (
          <div className="text-center py-8">
            <BookmarkPlus className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No bookmarks yet — paste a Kaggle URL above to start</p>
          </div>
        ) : (
          <div className="space-y-2">
            {bookmarks.map((b) => (
              <div key={b.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors group">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground truncate">{b.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate font-mono">{b.owner}/{b.slug}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={b.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                    aria-label="Open on Kaggle"
                    title="Open on Kaggle"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <Link
                    to="/datasets"
                    className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                    aria-label="Upload CSV"
                    title="Upload the downloaded CSV"
                  >
                    <Upload className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    onClick={() => removeBookmark(b.id)}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100"
                    aria-label="Remove bookmark"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card">
        <h3 className="text-sm font-semibold text-foreground mb-3">Popular Sentiment Datasets</h3>
        <div className="space-y-2">
          {POPULAR.map((ds) => (
            <div key={ds.name} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground">{ds.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{ds.rows} rows · {ds.url.replace(/^https?:\/\//, "")}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => applyPopular(ds.url)}
                  className="text-[10px] px-2 py-1 rounded-md text-primary hover:bg-primary/10 transition-colors font-medium"
                >
                  Use
                </button>
                <a
                  href={ds.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-md text-muted-foreground hover:text-primary transition-colors"
                  aria-label="Open on Kaggle"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

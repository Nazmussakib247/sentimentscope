import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, Sparkles, Loader2, Trash2, WifiOff } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";

type Msg = { role: "user" | "assistant"; content: string };

export type CompassContext = {
  datasetName?: string;
  total: number;
  positive: number;
  negative: number;
  neutral: number;
  avgConfidence: number;
  topNegativeAspects: { aspect: string; count: number }[];
  topPositiveAspects: { aspect: string; count: number }[];
  insights: string[];
  recommendations: { aspect: string; severity: string; suggestion: string }[];
};

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");
const MAX_HISTORY = 10;

const SUGGESTIONS = [
  "How to improve delivery?",
  "Why is quality low?",
  "Give action plan for negative reviews",
  "ডেলিভারি কীভাবে উন্নত করব?",
];

function buildSystemPrompt(ctx: CompassContext) {
  return `You are "Ask Compass AI", an assistant embedded in the SentimentScope dashboard.

Answer based on this dataset context only. Be concise and actionable.

Dataset${ctx.datasetName ? ` "${ctx.datasetName}"` : ""}:
- Total analyzed: ${ctx.total}
- Positive: ${ctx.positive}
- Negative: ${ctx.negative}
- Neutral: ${ctx.neutral}
- Average confidence: ${(ctx.avgConfidence * 100).toFixed(0)}%

Top issues (negative aspects):
${ctx.topNegativeAspects.map((a) => `- ${a.aspect} (${a.count} mentions)`).join("\n") || "- none"}

Top strengths (positive aspects):
${ctx.topPositiveAspects.map((a) => `- ${a.aspect} (${a.count} mentions)`).join("\n") || "- none"}`;
}

export default function AskCompassAI({ context }: { context: CompassContext }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(!API_URL);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  // Probe the backend once so the UI can show a clear offline state
  // instead of failing on first send.
  useEffect(() => {
    if (!API_URL) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    fetch(`${API_URL}/healthz`, { signal: ctrl.signal })
      .then((res) => setOffline(!res.ok))
      .catch(() => setOffline(true))
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, []);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading || !API_URL) return;

    const next: Msg[] = [...messages, { role: "user", content: trimmed }];
    setMessages(next);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed.slice(0, 2000),
          context: buildSystemPrompt(context),
          history: messages.slice(-MAX_HISTORY),
        }),
      });

      const data: { reply?: string; error?: string } = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        const friendly =
          res.status === 429
            ? "Rate limit reached — please wait a bit before asking again."
            : data.error || "The AI assistant could not answer. Please try again.";
        setMessages((m) => [...m, { role: "assistant", content: `⚠️ ${friendly}` }]);
        return;
      }

      setOffline(false);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: data.reply || "No response" },
      ]);
    } catch {
      setOffline(true);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            "⚠️ The AI assistant is unreachable right now. Everything else in SentimentScope keeps working offline.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col h-[520px] stat-card overflow-hidden"
    >
      {/* HEADER */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <div>
            <h3 className="text-sm font-semibold">Ask Compass AI</h3>
            <p className="text-[10px] text-muted-foreground mt-1">
              I’m your Sentiment Compass AI — built by{" "}
              <span className="font-semibold text-primary">Sakib-888</span>
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            onClick={() => setMessages([])}
            aria-label="Clear conversation"
            className="text-muted-foreground hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* OFFLINE BANNER */}
      {offline && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-600 dark:text-amber-400">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          {API_URL
            ? "AI assistant offline — the API server is unreachable. Analysis features keep working."
            : "AI assistant not configured — set VITE_API_URL to enable chat. Analysis features keep working."}
        </div>
      )}

      {/* CHAT AREA */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              👋 Ask me anything about your dataset
            </p>

            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  disabled={offline || loading}
                  className="text-xs px-3 py-1 rounded-full bg-secondary hover:bg-secondary/80 border disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] px-3 py-2 rounded-lg text-xs ${
                m.role === "user" ? "bg-primary text-white" : "bg-secondary"
              }`}
            >
              {m.role === "assistant" ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
              ) : (
                m.content
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Thinking...
          </div>
        )}
      </div>

      {/* INPUT */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-3 flex gap-2 border rounded-xl p-2 bg-secondary/40"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={offline ? "AI assistant unavailable" : "Ask about delivery, quality..."}
          maxLength={2000}
          className="flex-1 bg-transparent text-xs outline-none disabled:cursor-not-allowed"
          disabled={loading || offline}
        />

        <Button type="submit" size="sm" disabled={loading || offline || !input.trim()}>
          <Send className="h-3.5 w-3.5" />
        </Button>
      </form>
    </motion.div>
  );
}

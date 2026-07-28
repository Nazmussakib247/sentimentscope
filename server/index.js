// SentimentScope API server — hardened Groq proxy for "Ask Compass AI".
//
// Security features:
//   - CORS allowlist via ALLOWED_ORIGINS env (comma-separated)
//   - Rate limiting (20 req / 15 min / IP on /api/ask)
//   - helmet security headers
//   - 50kb JSON body limit + strict input validation with length caps
//   - Sanitized error responses (details stay in server logs)
//   - 30s upstream timeout on the Groq call

import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import Groq from "groq-sdk";

const PORT = Number(process.env.PORT) || 5000;
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const MAX_MESSAGE_CHARS = 2000;
const MAX_CONTEXT_CHARS = 6000;
const MAX_HISTORY_MESSAGES = 10;
const GROQ_TIMEOUT_MS = 30_000;

if (!process.env.GROQ_API_KEY) {
  console.error("FATAL: GROQ_API_KEY is not set. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:8080")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // behind Render/Railway/Fly proxies

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow non-browser tools (no Origin header) and allowlisted origins only.
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error("Not allowed by CORS"));
    },
  }),
);
app.use(express.json({ limit: "50kb" }));

const askLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/** Validate the /api/ask payload. Returns an error string or null. */
function validateAskBody(body) {
  if (!body || typeof body !== "object") return "Request body must be a JSON object.";
  const { message, context, history } = body;
  if (typeof message !== "string" || !message.trim()) return "'message' is required.";
  if (message.length > MAX_MESSAGE_CHARS)
    return `'message' must be at most ${MAX_MESSAGE_CHARS} characters.`;
  if (context !== undefined && typeof context !== "string") return "'context' must be a string.";
  if (context && context.length > MAX_CONTEXT_CHARS)
    return `'context' must be at most ${MAX_CONTEXT_CHARS} characters.`;
  if (history !== undefined) {
    if (!Array.isArray(history)) return "'history' must be an array.";
    if (history.length > MAX_HISTORY_MESSAGES)
      return `'history' must contain at most ${MAX_HISTORY_MESSAGES} messages.`;
    for (const m of history) {
      if (
        !m ||
        (m.role !== "user" && m.role !== "assistant") ||
        typeof m.content !== "string" ||
        m.content.length > MAX_MESSAGE_CHARS
      ) {
        return "'history' entries must be { role: 'user'|'assistant', content: string }.";
      }
    }
  }
  return null;
}

app.get("/healthz", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

app.post("/api/ask", askLimiter, async (req, res) => {
  const invalid = validateAskBody(req.body);
  if (invalid) return res.status(400).json({ error: invalid });

  const { message, context, history = [] } = req.body;

  const messages = [
    {
      role: "system",
      content:
        context?.trim() ||
        "You are Ask Compass AI, a concise assistant for the SentimentScope sentiment-analysis dashboard.",
    },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: message.trim() },
  ];

  try {
    const response = await groq.chat.completions.create(
      { model: GROQ_MODEL, messages, max_tokens: 1024 },
      { timeout: GROQ_TIMEOUT_MS },
    );
    const reply = response.choices?.[0]?.message?.content ?? "";
    res.json({ reply });
  } catch (error) {
    console.error("[/api/ask] Groq error:", error);
    res.status(502).json({ error: "AI request failed. Please try again later." });
  }
});

// CORS rejection + malformed JSON → clean client errors, not stack traces.
app.use((err, _req, res, _next) => {
  if (err?.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed." });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body too large." });
  }
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON body." });
  }
  console.error("[server] Unhandled error:", err);
  res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`SentimentScope API listening on port ${PORT}`);
  console.log(`Allowed origins: ${allowedOrigins.join(", ")}`);
});

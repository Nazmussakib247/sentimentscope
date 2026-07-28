import {
  POSITIVE_WORDS, NEGATIVE_WORDS, NEGATIONS, INTENSIFIERS, DIMINISHERS,
  ASPECTS, SARCASM_CUES, EMOJI_SCORES, SPAM_CUES,
} from "./lexicons";

export type Sentiment = "Positive" | "Negative" | "Neutral";
export type Tone = "Neutral" | "Sarcastic" | "Emotional" | "Enthusiastic";

export interface WordHighlight {
  word: string;
  polarity: "positive" | "negative" | "neutral";
  score: number;
}

export interface AspectResult {
  aspect: string;
  sentiment: Sentiment;
  score: number;
  matched: string[];
}

export interface AnalysisResult {
  text: string;
  sentiment: Sentiment;
  confidence: number;
  scores: { positive: number; negative: number; neutral: number };
  highlights: WordHighlight[];
  topKeywords: { word: string; impact: number }[];
  aspects: AspectResult[];
  tone: Tone;
  isSarcastic: boolean;
  emojis: string[];
  ruleApplied: string[];
  qualityWarning: string | null;
  model: "fast" | "accurate";
  language: "en" | "bn" | "mixed";
  timestamp: number;
}

const tokenize = (text: string): string[] => {
  // Keep Bangla unicode + emoji tokens
  const cleaned = text.replace(/[.,!?;:"()[\]{}]/g, " ");
  return cleaned.split(/\s+/).filter(Boolean);
};

const detectLanguage = (text: string): "en" | "bn" | "mixed" => {
  const hasBangla = /[\u0980-\u09FF]/.test(text);
  const hasLatin = /[a-zA-Z]/.test(text);
  if (hasBangla && hasLatin) return "mixed";
  if (hasBangla) return "bn";
  return "en";
};

const extractEmojis = (text: string): string[] => {
  const matches = text.match(/(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\u2764\uFE0F?)/gu) || [];
  return matches;
};

const lookupScore = (word: string): { score: number; polarity: "positive" | "negative" | "neutral" } => {
  const w = word.toLowerCase();
  if (POSITIVE_WORDS[w] !== undefined) return { score: POSITIVE_WORDS[w], polarity: "positive" };
  if (NEGATIVE_WORDS[w] !== undefined) return { score: NEGATIVE_WORDS[w], polarity: "negative" };
  if (POSITIVE_WORDS[word] !== undefined) return { score: POSITIVE_WORDS[word], polarity: "positive" };
  if (NEGATIVE_WORDS[word] !== undefined) return { score: NEGATIVE_WORDS[word], polarity: "negative" };
  return { score: 0, polarity: "neutral" };
};

const detectAspects = (text: string, tokens: string[]): AspectResult[] => {
  const results: AspectResult[] = [];
  const lower = text.toLowerCase();
  for (const [aspect, keywords] of Object.entries(ASPECTS)) {
    const matched = keywords.filter((k) => lower.includes(k.toLowerCase()));
    if (matched.length === 0) continue;
    // Score sentiment in a 4-token window around each match
    let score = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tokLower = tokens[i].toLowerCase();
      if (!matched.some((m) => tokLower.includes(m.toLowerCase()))) continue;
      const window = tokens.slice(Math.max(0, i - 3), Math.min(tokens.length, i + 4));
      let negate = false;
      for (const w of window) {
        if (NEGATIONS.has(w.toLowerCase())) { negate = true; continue; }
        const { score: s } = lookupScore(w);
        if (s !== 0) score += negate ? -s : s;
        if (s !== 0) negate = false;
      }
    }
    const sentiment: Sentiment = score > 0.5 ? "Positive" : score < -0.5 ? "Negative" : "Neutral";
    results.push({ aspect, sentiment, score, matched });
  }
  return results;
};

const detectQuality = (text: string): string | null => {
  const lower = text.toLowerCase();
  if (text.trim().length < 4) return "Text too short for reliable analysis";
  if (SPAM_CUES.some((c) => lower.includes(c))) return "Possible spam or promotional content";
  // Excessive caps
  const letters = text.replace(/[^a-zA-Z]/g, "");
  if (letters.length > 8 && letters === letters.toUpperCase()) return "Excessive capitalization detected";
  // Repeated chars (e.g., "aaaaaa")
  if (/(.)\1{5,}/.test(text)) return "Suspicious repeated characters";
  return null;
};

const detectSarcasm = (text: string, posScore: number, negScore: number): boolean => {
  const lower = text.toLowerCase();
  if (SARCASM_CUES.some((c) => lower.includes(c))) return true;
  // "great..." or "wonderful!!!" with negative context — handled when both polarities exist strongly
  if (posScore > 1 && negScore < -1.5) return true;
  return false;
};

export function analyze(text: string, model: "fast" | "accurate" = "fast"): AnalysisResult {
  const language = detectLanguage(text);
  const emojis = extractEmojis(text);
  const tokens = tokenize(text);

  let posScore = 0;
  let negScore = 0;
  const highlights: WordHighlight[] = [];
  const ruleApplied: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const tokLower = tok.toLowerCase();
    const { score, polarity } = lookupScore(tok);
    if (score === 0) {
      highlights.push({ word: tok, polarity: "neutral", score: 0 });
      continue;
    }

    // Look back for negation/intensifier in previous 2 tokens
    let multiplier = 1;
    let negated = false;
    for (let j = Math.max(0, i - 2); j < i; j++) {
      const prev = tokens[j].toLowerCase();
      if (NEGATIONS.has(prev)) negated = !negated;
      if (INTENSIFIERS[prev]) multiplier *= INTENSIFIERS[prev];
      if (DIMINISHERS[prev]) multiplier *= DIMINISHERS[prev];
    }

    let final = score * multiplier;
    if (negated) {
      // Special rule: "not bad" → mildly positive (don't fully invert magnitude)
      if (polarity === "negative" && tokLower === "bad") {
        final = Math.abs(score) * 0.8;
        ruleApplied.push(`Rule: "not bad" → Positive (mild)`);
      } else {
        final = -final;
        if (polarity === "negative") {
          ruleApplied.push(`Negation flip: "not ${tokLower}" → positive`);
        } else {
          ruleApplied.push(`Negation flip: "not ${tokLower}" → negative`);
        }
      }
    } else {
      // Log direct rule application for keywords
      if (Math.abs(final) >= 1.5) {
        ruleApplied.push(`Keyword: "${tokLower}" → ${polarity} (${final > 0 ? "+" : ""}${final.toFixed(1)})`);
      }
    }

    if (final > 0) posScore += final;
    else negScore += final;

    highlights.push({
      word: tok,
      polarity: final > 0 ? "positive" : final < 0 ? "negative" : "neutral",
      score: final,
    });
  }

  // Emoji scoring
  for (const e of emojis) {
    const s = EMOJI_SCORES[e];
    if (!s) continue;
    if (s > 0) posScore += s; else negScore += s;
    ruleApplied.push(`Emoji ${e} → ${s > 0 ? "Positive" : "Negative"} (${s > 0 ? "+" : ""}${s.toFixed(1)})`);
  }

  // Emoji-only / emoji-dominant text — let emojis carry the sentiment
  const wordTokensWithScore = highlights.filter((h) => h.score !== 0).length;
  if (wordTokensWithScore === 0 && emojis.length > 0) {
    ruleApplied.push("Emoji-only text → sentiment derived from emojis");
  }

  // "very good" intensifier rule (already handled), explicit log if intensifier near positive
  const lower = text.toLowerCase();
  if (/very\s+good|very\s+nice|very\s+happy/.test(lower)) {
    ruleApplied.push("Intensifier 'very' boosted positive confidence");
  }

  // Sarcasm
  const isSarcastic = detectSarcasm(text, posScore, negScore);
  if (isSarcastic) ruleApplied.push("Sarcastic phrasing detected — sentiment dampened");

  // Mixed strong both sides → Neutral hybrid rule
  let net = posScore + negScore;
  if (Math.abs(posScore) > 1.5 && Math.abs(negScore) > 1.5 && Math.abs(net) < 1.2) {
    ruleApplied.push("Mixed positive + negative signals → Neutral");
    net = 0;
  }

  // Accurate model: small refinement (less greedy on neutral edges)
  const neutralBand = model === "accurate" ? 0.6 : 0.9;

  let sentiment: Sentiment;
  if (isSarcastic) sentiment = net > 0 ? "Negative" : "Negative"; // sarcasm flips positive surface to negative
  else if (net > neutralBand) sentiment = "Positive";
  else if (net < -neutralBand) sentiment = "Negative";
  else sentiment = "Neutral";

  // Confidence calculation
  const total = Math.abs(posScore) + Math.abs(negScore) + 1;
  const dominant = sentiment === "Positive" ? Math.abs(posScore)
                 : sentiment === "Negative" ? Math.abs(negScore)
                 : 1;
  let confidence = Math.min(0.98, 0.5 + (dominant / total) * 0.5);
  if (model === "accurate") confidence = Math.min(0.99, confidence + 0.04);
  if (isSarcastic) confidence = Math.max(0.55, confidence - 0.1);

  // Score distribution for the bars
  const expPos = Math.exp(posScore);
  const expNeg = Math.exp(-negScore);
  const expNeu = Math.exp(1 - Math.abs(net));
  const sum = expPos + expNeg + expNeu;
  const scores = {
    positive: expPos / sum,
    negative: expNeg / sum,
    neutral: expNeu / sum,
  };

  // Top keywords by absolute impact
  const topKeywords = highlights
    .filter((h) => h.score !== 0)
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
    .slice(0, 5)
    .map((h) => ({ word: h.word, impact: h.score }));

  const aspects = detectAspects(text, tokens);
  const qualityWarning = detectQuality(text);

  // Tone detection
  let tone: Tone = "Neutral";
  if (isSarcastic) tone = "Sarcastic";
  else if (emojis.length >= 2) tone = "Emotional";
  else if (sentiment === "Positive" && confidence > 0.85) tone = "Enthusiastic";

  return {
    text,
    sentiment,
    confidence,
    scores,
    highlights,
    topKeywords,
    aspects,
    tone,
    isSarcastic,
    emojis,
    ruleApplied,
    qualityWarning,
    model,
    language,
    timestamp: Date.now(),
  };
}

export const SAMPLE_TEXTS = [
  "The product quality is amazing and delivery was super fast! 😍",
  "Worst service ever, totally waste of money 😡 not recommended",
  "It's okay, nothing special but works fine",
  "Price is bit high but quality and service are excellent",
  "অসাধারণ একটা প্রোডাক্ট, দাম একটু বেশি হলেও মান ভালো",
  "yeah right, just what I needed... another broken item 🙄",
  "not bad at all, actually pretty good for the price",
];

// English stopword list (compact, common subset)
export const STOPWORDS = new Set<string>([
  "a","an","the","and","or","but","if","while","of","at","by","for","with","about","against",
  "between","into","through","during","before","after","above","below","to","from","up","down",
  "in","out","on","off","over","under","again","further","then","once","here","there","when",
  "where","why","how","all","any","both","each","few","more","most","other","some","such","no",
  "nor","not","only","own","same","so","than","too","very","s","t","can","will","just","don",
  "should","now","i","me","my","myself","we","our","ours","ourselves","you","your","yours",
  "yourself","yourselves","he","him","his","himself","she","her","hers","herself","it","its",
  "itself","they","them","their","theirs","themselves","what","which","who","whom","this","that",
  "these","those","am","is","are","was","were","be","been","being","have","has","had","having",
  "do","does","did","doing","would","could","ought","im","youre","hes","shes","its","were",
  "theyre","ive","youve","weve","theyve","id","youd","hed","shed","wed","theyd","ill","youll",
  "hell","shell","well","theyll","isnt","arent","wasnt","werent","hasnt","havent","hadnt","doesnt",
  "dont","didnt","wont","wouldnt","shant","shouldnt","cant","cannot","couldnt","mustnt","lets",
  "thats","whos","whats","heres","theres","whens","wheres","whys","hows",
]);

export type PreprocessOptions = {
  clean: boolean;
  lower: boolean;
  stopwords: boolean;
  tokenize: boolean;
  stem: boolean;
  missing: boolean;
};

export type PreprocessRowResult = {
  original: string;
  processed: string;
  tokens: string[];
  removedStopwords: number;
};

export type PreprocessSummary = {
  originalRows: number;
  cleanedRows: number;
  removedRows: number;
  totalTokens: number;
  removedStopwords: number;
  avgTokenLength: number; // avg tokens per row
  avgCharLength: number; // avg chars per processed row
  uniqueTokens: number;
  topTokens: { token: string; count: number }[];
  durationMs: number;
  options: PreprocessOptions;
  sample: PreprocessRowResult[]; // first 5
};

/** Strip HTML tags, URLs, emails, special chars, collapse whitespace. */
export function cleanText(input: string): string {
  return input
    .replace(/<[^>]*>/g, " ") // HTML
    .replace(/https?:\/\/\S+|www\.\S+/g, " ") // URLs
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, " ") // emails
    .replace(/[^\p{L}\p{M}\p{N}\s']/gu, " ") // keep letters/marks/numbers/space/apostrophe
    .replace(/\s+/g, " ")
    .trim();
}

/** Very small Porter-like suffix stripper. Good enough for in-browser demo. */
export function simpleStem(word: string): string {
  if (word.length <= 3) return word;
  const suffixes = ["ingly", "edly", "ing", "edly", "ed", "ly", "ies", "ied", "es", "s"];
  for (const suf of suffixes) {
    if (word.length - suf.length >= 3 && word.endsWith(suf)) {
      let stem = word.slice(0, -suf.length);
      // restore "y" for "ies" / "ied"
      if ((suf === "ies" || suf === "ied") && stem.length > 0) stem += "y";
      return stem;
    }
  }
  return word;
}

export function preprocessOne(text: string, opts: PreprocessOptions): PreprocessRowResult {
  let t = text ?? "";
  if (opts.clean) t = cleanText(t);
  if (opts.lower) t = t.toLowerCase();

  let tokens = opts.tokenize
    ? t.split(/\s+/).filter(Boolean)
    : t.split(/\s+/).filter(Boolean);

  let removedStopwords = 0;
  if (opts.stopwords) {
    const before = tokens.length;
    tokens = tokens.filter((tok) => !STOPWORDS.has(tok.toLowerCase()));
    removedStopwords = before - tokens.length;
  }
  if (opts.stem) tokens = tokens.map(simpleStem);

  return {
    original: text,
    processed: tokens.join(" "),
    tokens,
    removedStopwords,
  };
}

export function runPreprocessing(
  texts: string[],
  opts: PreprocessOptions
): PreprocessSummary {
  const start = performance.now();
  const originalRows = texts.length;

  // Handle missing values
  let working = texts;
  if (opts.missing) {
    working = texts.filter((t) => t != null && String(t).trim().length > 0);
  }

  const results: PreprocessRowResult[] = [];
  let totalTokens = 0;
  let totalChars = 0;
  let totalRemovedStopwords = 0;
  const tokenCounts = new Map<string, number>();

  for (const t of working) {
    const r = preprocessOne(t, opts);
    if (r.tokens.length === 0 && opts.missing) continue;
    results.push(r);
    totalTokens += r.tokens.length;
    totalChars += r.processed.length;
    totalRemovedStopwords += r.removedStopwords;
    for (const tok of r.tokens) {
      tokenCounts.set(tok, (tokenCounts.get(tok) ?? 0) + 1);
    }
  }

  const cleanedRows = results.length;
  const topTokens = [...tokenCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([token, count]) => ({ token, count }));

  return {
    originalRows,
    cleanedRows,
    removedRows: originalRows - cleanedRows,
    totalTokens,
    removedStopwords: totalRemovedStopwords,
    avgTokenLength: cleanedRows ? +(totalTokens / cleanedRows).toFixed(2) : 0,
    avgCharLength: cleanedRows ? +(totalChars / cleanedRows).toFixed(1) : 0,
    uniqueTokens: tokenCounts.size,
    topTokens,
    durationMs: Math.round(performance.now() - start),
    options: opts,
    sample: results.slice(0, 5),
  };
}

export function exportProcessedCSV(results: PreprocessRowResult[]): string {
  const escape = (s: string) => `"${(s ?? "").replace(/"/g, '""')}"`;
  const header = "original,processed,tokens\n";
  const body = results
    .map((r) => `${escape(r.original)},${escape(r.processed)},${escape(r.tokens.join("|"))}`)
    .join("\n");
  return header + body;
}

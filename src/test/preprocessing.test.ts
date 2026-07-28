import { describe, it, expect } from "vitest";
import {
  cleanText,
  simpleStem,
  preprocessOne,
  runPreprocessing,
  type PreprocessOptions,
} from "@/lib/preprocessing";

const ALL_ON: PreprocessOptions = {
  clean: true,
  lower: true,
  stopwords: true,
  tokenize: true,
  stem: false,
  missing: true,
};

describe("cleanText", () => {
  it("strips HTML tags", () => {
    expect(cleanText("<b>great</b> product")).toBe("great product");
  });

  it("strips URLs and emails", () => {
    expect(cleanText("visit https://example.com or mail me@example.com now")).toBe(
      "visit or mail now",
    );
  });

  it("keeps Bangla letters", () => {
    expect(cleanText("ভালো product!")).toBe("ভালো product");
  });

  it("collapses whitespace", () => {
    expect(cleanText("a   b\t\tc")).toBe("a b c");
  });
});

describe("simpleStem", () => {
  it("strips common suffixes", () => {
    expect(simpleStem("running")).toBe("runn");
    expect(simpleStem("walked")).toBe("walk");
  });

  it("restores y for -ies", () => {
    expect(simpleStem("stories")).toBe("story");
  });

  it("leaves short words alone", () => {
    expect(simpleStem("is")).toBe("is");
  });
});

describe("preprocessOne", () => {
  it("removes stopwords and counts them", () => {
    const r = preprocessOne("this is a great product", ALL_ON);
    expect(r.tokens).toEqual(["great", "product"]);
    expect(r.removedStopwords).toBe(3);
  });

  it("lowercases when enabled", () => {
    const r = preprocessOne("GREAT Product", { ...ALL_ON, stopwords: false });
    expect(r.processed).toBe("great product");
  });
});

describe("runPreprocessing", () => {
  it("drops empty rows when missing-handling is on", () => {
    const summary = runPreprocessing(["good stuff", "", "   ", "bad stuff"], ALL_ON);
    expect(summary.originalRows).toBe(4);
    expect(summary.cleanedRows).toBe(2);
    expect(summary.removedRows).toBe(2);
  });

  it("computes token statistics", () => {
    const summary = runPreprocessing(["great product", "great service"], {
      ...ALL_ON,
      stopwords: false,
    });
    expect(summary.totalTokens).toBe(4);
    expect(summary.uniqueTokens).toBe(3);
    expect(summary.topTokens[0]).toEqual({ token: "great", count: 2 });
  });
});

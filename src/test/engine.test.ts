import { describe, it, expect } from "vitest";
import { analyze } from "@/lib/sentiment/engine";

describe("sentiment engine", () => {
  it("classifies clearly positive English text", () => {
    const r = analyze("The product quality is amazing and delivery was super fast!");
    expect(r.sentiment).toBe("Positive");
    expect(r.confidence).toBeGreaterThan(0.5);
    expect(r.language).toBe("en");
  });

  it("classifies clearly negative English text", () => {
    const r = analyze("Worst service ever, totally waste of money. Terrible experience.");
    expect(r.sentiment).toBe("Negative");
    expect(r.confidence).toBeGreaterThan(0.5);
  });

  it("classifies neutral text", () => {
    const r = analyze("The package arrived on Tuesday afternoon.");
    expect(r.sentiment).toBe("Neutral");
  });

  it("handles negation: 'not good' is not positive", () => {
    const r = analyze("The service was not good");
    expect(r.sentiment).not.toBe("Positive");
  });

  it("applies the 'not bad' → mildly positive rule", () => {
    const r = analyze("not bad at all, actually pretty good for the price");
    expect(r.sentiment).toBe("Positive");
    expect(r.ruleApplied.some((rule) => rule.includes("not bad"))).toBe(true);
  });

  it("boosts score with intensifiers", () => {
    const plain = analyze("The food was good");
    const boosted = analyze("The food was very good");
    const plainPos = plain.highlights.find((h) => h.word.toLowerCase() === "good")?.score ?? 0;
    const boostedPos = boosted.highlights.find((h) => h.word.toLowerCase() === "good")?.score ?? 0;
    expect(boostedPos).toBeGreaterThan(plainPos);
  });

  it("detects Bangla text and scores Bangla sentiment", () => {
    const r = analyze("অসাধারণ একটা প্রোডাক্ট, মান ভালো");
    expect(r.language).toBe("bn");
    expect(r.sentiment).toBe("Positive");
  });

  it("detects mixed English/Bangla text", () => {
    const r = analyze("Delivery ভালো ছিল and quality is great");
    expect(r.language).toBe("mixed");
  });

  it("scores emoji sentiment", () => {
    const r = analyze("😍😍");
    expect(r.emojis.length).toBeGreaterThan(0);
    expect(r.sentiment).toBe("Positive");
  });

  it("detects sarcasm cues and flips to negative", () => {
    const r = analyze("yeah right, just what I needed... another broken item");
    expect(r.isSarcastic).toBe(true);
    expect(r.sentiment).toBe("Negative");
  });

  it("flags very short text with a quality warning", () => {
    const r = analyze("ok");
    expect(r.qualityWarning).toBeTruthy();
  });

  it("detects aspects (e.g. delivery) in review text", () => {
    const r = analyze("Delivery was fast and excellent");
    expect(r.aspects.map((a) => a.aspect.toLowerCase())).toContain("delivery");
  });

  it("returns a normalized score distribution", () => {
    const r = analyze("Great product, love it");
    const sum = r.scores.positive + r.scores.negative + r.scores.neutral;
    expect(sum).toBeCloseTo(1, 5);
  });

  it("never crashes on empty input", () => {
    const r = analyze("");
    expect(r.sentiment).toBe("Neutral");
    expect(r.highlights).toEqual([]);
  });
});

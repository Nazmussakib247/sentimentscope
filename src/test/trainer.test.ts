import { describe, it, expect } from "vitest";
import {
  trainModel,
  buildSamples,
  normalizeLabel,
  detectLabelColumn,
  LABELS,
  type TrainingSample,
} from "@/lib/training/trainer";

const POS = [
  "great product love the quality",
  "great service love the delivery",
  "excellent quality great product",
  "excellent delivery love this product",
  "love the excellent service",
  "great quality excellent value",
  "love this great purchase",
  "excellent product great value",
  "great delivery excellent packaging",
  "love the quality excellent purchase",
  "great value love the service",
  "excellent purchase great packaging",
  "love the product excellent delivery",
  "great packaging love the value",
  "excellent service love the purchase",
  "great product excellent quality",
];
const NEG = [
  "terrible product hate the quality",
  "terrible service hate the delivery",
  "awful quality terrible product",
  "awful delivery hate this product",
  "hate the awful service",
  "terrible quality awful value",
  "hate this terrible purchase",
  "awful product terrible value",
  "terrible delivery awful packaging",
  "hate the quality awful purchase",
  "terrible value hate the service",
  "awful purchase terrible packaging",
  "hate the product awful delivery",
  "terrible packaging hate the value",
  "awful service hate the purchase",
  "terrible product awful quality",
];
const NEU = [
  "the package arrived on tuesday",
  "the package arrived this week",
  "the box contains three parts",
  "the box arrived on monday",
  "the manual describes the parts",
  "the package weighs two kilograms",
  "the box weighs three kilograms",
  "the manual arrived with the package",
  "the parts arrived in the box",
  "the package contains the manual",
  "the box arrived on tuesday",
  "the manual contains three sections",
  "the parts weigh two kilograms",
  "the package arrived with the parts",
  "the box contains the manual",
  "the sections describe the parts",
];

const FIXTURE: TrainingSample[] = [
  ...POS.map((text) => ({ text, label: "Positive" as const })),
  ...NEG.map((text) => ({ text, label: "Negative" as const })),
  ...NEU.map((text) => ({ text, label: "Neutral" as const })),
];

describe("normalizeLabel", () => {
  it("maps common label spellings", () => {
    expect(normalizeLabel("positive")).toBe("Positive");
    expect(normalizeLabel("NEG")).toBe("Negative");
    expect(normalizeLabel("0")).toBe("Neutral");
    expect(normalizeLabel("1")).toBe("Positive");
    expect(normalizeLabel("-1")).toBe("Negative");
  });

  it("returns null for unknown labels", () => {
    expect(normalizeLabel("banana")).toBeNull();
    expect(normalizeLabel("")).toBeNull();
  });
});

describe("detectLabelColumn", () => {
  it("finds a label-ish header", () => {
    expect(detectLabelColumn(["text", "sentiment"])).toBe(1);
    expect(detectLabelColumn(["review", "label", "date"])).toBe(1);
  });

  it("returns -1 when absent", () => {
    expect(detectLabelColumn(["text", "date"])).toBe(-1);
  });
});

describe("buildSamples", () => {
  it("uses the label column when present and large enough", () => {
    const headers = ["text", "label"];
    const rows = FIXTURE.map((s) => [s.text, s.label]);
    const { samples, source } = buildSamples(
      FIXTURE.map((s) => s.text),
      rows,
      headers,
      0,
    );
    expect(source).toBe("column");
    expect(samples).toHaveLength(FIXTURE.length);
  });

  it("falls back to auto-labeling without a label column", () => {
    const { source } = buildSamples(["great product"], [["great product"]], ["text"], 0);
    expect(source).toBe("auto");
  });
});

describe("trainModel", () => {
  for (const modelId of ["nb", "lr", "svm"] as const) {
    it(`trains ${modelId} on the fixture and beats the random baseline`, async () => {
      const result = await trainModel(modelId, FIXTURE, "column", () => {});

      // sanity of split sizes
      expect(result.trainSize + result.testSize).toBe(FIXTURE.length);
      expect(result.testSize).toBeGreaterThan(0);

      // better than 3-class random guessing
      expect(result.accuracy).toBeGreaterThan(1 / 3);

      // confusion matrix cells sum to the test size
      const cells = result.confusion.flat().reduce((a, b) => a + b, 0);
      expect(cells).toBe(result.testSize);

      // metrics are valid probabilities
      for (const m of [result.precision, result.recall, result.f1]) {
        expect(m).toBeGreaterThanOrEqual(0);
        expect(m).toBeLessThanOrEqual(1);
      }

      // per-class metrics cover all three labels
      expect(result.perClass.map((c) => c.label)).toEqual(LABELS);
    }, 20000);
  }

  it("reports training progress up to 100", async () => {
    const pcts: number[] = [];
    await trainModel("nb", FIXTURE, "column", (p) => pcts.push(p.pct));
    expect(Math.max(...pcts)).toBe(100);
    expect(pcts.length).toBeGreaterThan(2);
  }, 20000);
});

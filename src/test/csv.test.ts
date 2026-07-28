import { describe, it, expect } from "vitest";
import { parseCSV, toCSV } from "@/lib/csv";

describe("parseCSV", () => {
  it("parses simple rows and headers", () => {
    const { headers, rows } = parseCSV("text,label\nhello,Positive\nbye,Negative");
    expect(headers).toEqual(["text", "label"]);
    expect(rows).toEqual([
      ["hello", "Positive"],
      ["bye", "Negative"],
    ]);
  });

  it("handles quoted fields containing commas", () => {
    const { rows } = parseCSV('text,label\n"good, but slow",Neutral');
    expect(rows[0][0]).toBe("good, but slow");
  });

  it("handles escaped quotes inside quoted fields", () => {
    const { rows } = parseCSV('text\n"she said ""wow"""');
    expect(rows[0][0]).toBe('she said "wow"');
  });

  it("handles CRLF line endings", () => {
    const { headers, rows } = parseCSV("a,b\r\n1,2\r\n3,4");
    expect(headers).toEqual(["a", "b"]);
    expect(rows).toHaveLength(2);
  });

  it("handles newlines inside quoted fields", () => {
    const { rows } = parseCSV('text\n"line1\nline2"');
    expect(rows[0][0]).toBe("line1\nline2");
  });

  it("skips fully empty rows", () => {
    const { rows } = parseCSV("a,b\n1,2\n\n \n3,4");
    expect(rows).toHaveLength(2);
  });

  it("returns empty structures for empty input", () => {
    expect(parseCSV("")).toEqual({ headers: [], rows: [] });
  });
});

describe("toCSV", () => {
  it("escapes fields with commas, quotes and newlines", () => {
    const out = toCSV(["a", "b"], [['x,y', 'he said "hi"'], ["plain", "multi\nline"]]);
    expect(out).toBe('a,b\n"x,y","he said ""hi"""\nplain,"multi\nline"');
  });

  it("round-trips through parseCSV", () => {
    const headers = ["text", "label"];
    const rows = [['tricky, "quoted"', "Positive"]];
    const parsed = parseCSV(toCSV(headers, rows));
    expect(parsed.headers).toEqual(headers);
    expect(parsed.rows).toEqual(rows);
  });
});

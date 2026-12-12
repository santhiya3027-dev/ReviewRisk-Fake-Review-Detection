import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/export";

describe("CSV spreadsheet safety", () => {
  it("prefixes spreadsheet formula markers while preserving CSV quoting", () => {
    expect(csvCell("=HYPERLINK(\"https://example.invalid\",\"click\")"))
      .toBe('"\'=HYPERLINK(""https://example.invalid"",""click"")"');
    expect(csvCell("+SUM(1,2)")).toBe('"\'+SUM(1,2)"');
    expect(csvCell("\t@SUM(1,2)")).toBe('"\'\t@SUM(1,2)"');
    expect(csvCell("ordinary, quoted text")).toBe('"ordinary, quoted text"');
  });
});

import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  type Row = { name: string; value: number };

  it("writes a header row and one row per item", () => {
    const rows: Row[] = [
      { name: "Bo", value: 10 },
      { name: "Kambia", value: 20 },
    ];
    const csv = toCsv(rows, [
      { header: "District", value: (r) => r.name },
      { header: "Value", value: (r) => r.value },
    ]);
    expect(csv).toBe("District,Value\r\nBo,10\r\nKambia,20");
  });

  it("quotes fields containing a comma, quote or newline", () => {
    const rows = [{ name: 'Western Area, "Urban"', note: "line1\nline2" }];
    const csv = toCsv(rows, [
      { header: "Name", value: (r) => r.name },
      { header: "Note", value: (r) => r.note },
    ]);
    expect(csv).toBe('Name,Note\r\n"Western Area, ""Urban""","line1\nline2"');
  });
});

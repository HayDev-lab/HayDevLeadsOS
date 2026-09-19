// CSV IMPORT HEADER ALIASES (v0.19.4) — §29–31 of the hardening spec.
//
// Import files in the wild use camelCase, spaced, upper and hyphenated
// headers. Every variant below must map onto the right lead field without
// any fuzzy guessing. These tests are PURE (no DB, no HTTP) and directly
// exercise the centralized normalizeCsvHeader + LEAD_CSV_FIELD_ALIASES pair
// that the import route wires up.

import { describe, test, expect } from "bun:test";
import {
  normalizeCsvHeader,
  LEAD_CSV_FIELD_ALIASES,
  toCsv,
  parseCsv,
  sanitizeCsvCell,
} from "../src/lib/leados/csv";

function mapHeader(raw: string): string {
  return LEAD_CSV_FIELD_ALIASES[normalizeCsvHeader(raw)] ?? "";
}

describe("normalizeCsvHeader", () => {
  test("trims, lowercases and strips separators", () => {
    expect(normalizeCsvHeader("  First Name ")).toBe("firstname");
    expect(normalizeCsvHeader("LAST_NAME")).toBe("lastname");
    expect(normalizeCsvHeader("first-name")).toBe("firstname");
    expect(normalizeCsvHeader("E-Mail Address")).toBe("emailaddress");
  });

  test("does not mangle plain single words", () => {
    expect(normalizeCsvHeader("email")).toBe("email");
    expect(normalizeCsvHeader("Company")).toBe("company");
  });
});

describe("spec §31 header variants map to the correct field", () => {
  test("camelCase", () => {
    expect(mapHeader("firstName")).toBe("firstName");
    expect(mapHeader("lastName")).toBe("lastName");
  });

  test("snake_case (legacy behaviour preserved)", () => {
    expect(mapHeader("first_name")).toBe("firstName");
    expect(mapHeader("last_name")).toBe("lastName");
  });

  test("spaced title case", () => {
    expect(mapHeader("First Name")).toBe("firstName");
    expect(mapHeader("Last Name")).toBe("lastName");
  });

  test("upper snake", () => {
    expect(mapHeader("FIRST_NAME")).toBe("firstName");
    expect(mapHeader("LAST_NAME")).toBe("lastName");
  });

  test("name-ish variants follow the existing name→firstName semantics", () => {
    expect(mapHeader("name")).toBe("firstName");
    expect(mapHeader("Full Name")).toBe("firstName");
    expect(mapHeader("full_name")).toBe("firstName");
  });

  test("established single-word headers still map", () => {
    expect(mapHeader("email")).toBe("email");
    expect(mapHeader("phone")).toBe("phone");
    expect(mapHeader("company")).toBe("company");
    expect(mapHeader("organization")).toBe("company");
    expect(mapHeader("source")).toBe("sourceType");
    expect(mapHeader("stage")).toBe("stageId");
    expect(mapHeader("owner")).toBe("ownerId");
    expect(mapHeader("priority")).toBe("priority");
    expect(mapHeader("budget")).toBe("estimatedValue");
    expect(mapHeader("summary")).toBe("summary");
    expect(mapHeader("note")).toBe("note");
  });

  test("unknown headers map to nothing (no destructive guessing)", () => {
    expect(mapHeader("секретный_столбец")).toBe("");
    expect(mapHeader("random data")).toBe("");
    expect(mapHeader("")).toBe("");
  });
});

describe("import path end-to-end (parse + map, no DB)", () => {
  test("camelCase headers produce correctly mapped rows", () => {
    const csv = "firstName,lastName,Company,Email Address,Phone Number\nԱրամ,Petrosyan,Acme,aram@acme.am,+374 10 55 44 33";
    const { headers, rows } = parseCsv(csv);
    const first = rows[0];
    const mapped: Record<string, string> = {};
    for (const h of headers) {
      const field = mapHeader(h);
      if (field) mapped[field] = first[h];
    }
    expect(mapped.firstName).toBe("Արամ");
    expect(mapped.lastName).toBe("Petrosyan");
    expect(mapped.company).toBe("Acme");
    expect(mapped.email).toBe("aram@acme.am");
    expect(mapped.phone).toBe("+374 10 55 44 33");
  });

  test("formula-injection defenses are independent of header mapping", () => {
    // Mapping changes must never touch export-side sanitization.
    expect(sanitizeCsvCell("=HYPERLINK(\"http://evil\",\"x\")")).toBe("'=HYPERLINK(\"http://evil\",\"x\")");
    expect(sanitizeCsvCell("-5")).toBe("-5");
    const csv = toCsv([{ firstName: "=CMD()", "-7": "ok" }]);
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain("-7"); // numeric-looking header stays untouched
  });
});

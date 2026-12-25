import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * Keeps docs/adr consistent: every ADR follows the format, the numbers have
 * no gaps, and the README index lists exactly the ADRs that exist.
 */

const ADR_DIR = new URL("../../../docs/adr/", import.meta.url);
const ADR_FILE = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const OTHER_FILES = new Set(["README.md", "template.md"]);
const SECTIONS = [
  "## Context",
  "## Decision",
  "## Alternatives considered",
  "## Consequences",
];

interface Adr {
  file: string;
  number: string;
  text: string;
}

function readText(file: string): string {
  return readFileSync(new URL(file, ADR_DIR), "utf8");
}

function readAdrs(): Adr[] {
  return readdirSync(ADR_DIR)
    .filter((file) => ADR_FILE.test(file))
    .sort()
    .map((file) => ({ file, number: file.slice(0, 4), text: readText(file) }));
}

function line(text: string, pattern: RegExp): string | undefined {
  return pattern.exec(text)?.[1];
}

function title(adr: Adr): string | undefined {
  return line(adr.text, /^# \d{4}\. (.+)$/m);
}

function status(adr: Adr): string | undefined {
  return line(adr.text, /^- Status: (.+)$/m);
}

interface IndexRow {
  number: string;
  file: string;
  title: string;
  status: string;
}

function readIndex(): IndexRow[] {
  const rows = readText("README.md").matchAll(
    /^\| \[(\d{4})\]\(([^)]+)\) +\| (.+?) +\| (.+?) +\|$/gm,
  );
  return [...rows].map(
    ([, number = "", file = "", rowTitle = "", rowStatus = ""]) => ({
      number,
      file,
      title: rowTitle,
      status: rowStatus,
    }),
  );
}

describe("architecture decision records", () => {
  const adrs = readAdrs();

  it("are numbered from 0001 with no gaps, and the heading matches the file", () => {
    expect(adrs.length).toBeGreaterThan(0);
    adrs.forEach((adr, index) => {
      expect(adr.number).toBe(String(index + 1).padStart(4, "0"));
      expect(line(adr.text, /^# (\d{4})\. /m), adr.file).toBe(adr.number);
    });
  });

  it("only hold ADRs, the README and the template", () => {
    for (const file of readdirSync(ADR_DIR)) {
      expect(ADR_FILE.test(file) || OTHER_FILES.has(file), file).toBe(true);
    }
  });

  it.each(adrs.map((adr) => [adr.file, adr] as const))(
    "%s has a status, a date, the tasks, and every section",
    (_file, adr) => {
      const numbers = new Set(adrs.map((other) => other.number));
      const adrStatus = status(adr) ?? "";
      const superseded = /^Superseded by (\d{4})$/.exec(adrStatus);
      expect(
        adrStatus === "Accepted" ||
          (superseded !== null && numbers.has(superseded[1] ?? "")),
        `status "${adrStatus}"`,
      ).toBe(true);
      expect(adr.text).toMatch(/^- Date: \d{4}-\d{2}-\d{2}$/m);
      expect(adr.text).toMatch(/^- Implemented in: QAL-\d+(, QAL-\d+)*$/m);
      for (const section of SECTIONS) {
        expect(adr.text, section).toContain(`\n${section}\n`);
      }
    },
  );

  it("are all in the README index, with the same title and status", () => {
    expect(readIndex()).toEqual(
      adrs.map((adr) => ({
        number: adr.number,
        file: adr.file,
        title: title(adr),
        status: status(adr),
      })),
    );
  });

  it("never link to the Jira site (task keys only)", () => {
    for (const file of readdirSync(ADR_DIR)) {
      expect(readText(file), file).not.toMatch(/atlassian\.net/i);
    }
  });
});

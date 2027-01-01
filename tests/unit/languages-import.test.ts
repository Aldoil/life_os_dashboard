import { describe, expect, it } from "vitest";
import { parseVocabText } from "@/features/languages/import-parse";

const pairs = (text: string) => parseVocabText(text).rows.map((r) => [r.term, r.translation]);

describe("parseVocabText", () => {
  it.each([
    ["tab", "apple\tjabłko\nhouse\tdom"],
    ["semicolon", "apple;jabłko\nhouse;dom"],
    ["pipe", "apple | jabłko\nhouse | dom"],
    ["dash", "apple - jabłko\nhouse – dom"],
    ["equals", "apple = jabłko\nhouse=dom"],
    ["colon", "apple: jabłko\nhouse: dom"],
    ["comma", "apple,jabłko\nhouse,dom"],
  ])("detects %s delimiter", (name, text) => {
    const result = parseVocabText(text);
    expect(result.delimiter).toBe(name);
    expect(result.rows.map((r) => [r.term, r.translation])).toEqual([["apple", "jabłko"], ["house", "dom"]]);
  });

  it("strips BOM, list prefixes, comments and blank lines", () => {
    const result = pairs("\uFEFF# Anki\n1. apple;jabłko\n\n- house;dom\n// note\n• cat;kot");
    expect(result).toEqual([["apple", "jabłko"], ["house", "dom"], ["cat", "kot"]]);
  });

  it("supports CSV quotes and an optional example column", () => {
    const result = parseVocabText('"to run, fast";"biec, szybko";He runs.\n');
    expect(result.rows[0]).toMatchObject({ term: "to run, fast", translation: "biec, szybko", example: "He runs." });
  });

  it("parses JSON arrays and {words} with aliases", () => {
    expect(pairs('[{"term":"a","translation":"b"},{"word":"c","meaning":"d"}]')).toEqual([["a", "b"], ["c", "d"]]);
    expect(pairs('{"words":[{"front":"x","back":"y","sentence":"s"}]}')).toEqual([["x", "y"]]);
  });

  it("skips unrecognised and duplicate lines with reasons", () => {
    const result = parseVocabText("apple;jabłko\nonlyoneword\nApple;Jabłko");
    expect(result.rows).toHaveLength(1);
    expect(result.skipped.map((s) => s.reason).sort()).toEqual(["duplicate", "format"]);
  });

  it("skips too-long values", () => {
    expect(parseVocabText(`${"a".repeat(201)};x`).skipped[0]?.reason).toBe("tooLong");
  });

  it("returns nothing for empty input", () => {
    expect(parseVocabText("  \n ").rows).toEqual([]);
  });
});

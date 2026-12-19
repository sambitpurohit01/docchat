import { describe, it, expect } from "vitest";
import { splitSentences } from "./splitSentences.js";

describe("splitSentences", () => {
  it("splits plain sentences on . ! ?", () => {
    expect(splitSentences("One. Two! Three?")).toEqual(["One.", "Two!", "Three?"]);
  });

  it("does not split on common abbreviations", () => {
    expect(splitSentences("Dr. Smith agreed. The meeting was short.")).toEqual([
      "Dr. Smith agreed.",
      "The meeting was short.",
    ]);
  });

  it("handles e.g. and i.e. without splitting mid-abbreviation", () => {
    expect(
      splitSentences("Bring snacks, e.g. chips and fruit. We start at noon.")
    ).toEqual(["Bring snacks, e.g. chips and fruit.", "We start at noon."]);
  });

  it("never drops text, even around an unlisted abbreviation like 'p.m.'", () => {
    // "p.m." isn't in our abbreviation list, so it's fine if it causes an
    // extra split — but every word of the source must still appear
    // somewhere in the output. (A naive match-based splitter can silently
    // drop an entire clause here — see the git history for this file.)
    const source = "Mr. Jones and Dr. Lee met at 3 p.m. yesterday.";
    const result = splitSentences(source);
    expect(result.join(" ")).toContain("Mr. Jones and Dr. Lee met at 3");
    expect(result.join(" ")).toContain("yesterday.");
  });

  it("returns an empty array for empty input", () => {
    expect(splitSentences("")).toEqual([]);
    expect(splitSentences("   ")).toEqual([]);
  });

  it("returns the whole trimmed text as one sentence when there's no terminator", () => {
    expect(splitSentences("just a fragment with no ending")).toEqual([
      "just a fragment with no ending",
    ]);
  });

  it("handles text with no whitespace after terminator at the very end", () => {
    expect(splitSentences("Is this the end?")).toEqual(["Is this the end?"]);
  });

  it("does not lose any words compared to the source text", () => {
    const source =
      "Retrieval-augmented generation combines a retriever with a generator. " +
      "It reduces hallucination compared to relying purely on a model's " +
      "parametric knowledge, e.g. facts memorized during training.";
    const sentences = splitSentences(source);
    const reconstructed = sentences.join(" ");
    const sourceWords = source.split(/\s+/).length;
    const reconstructedWords = reconstructed.split(/\s+/).length;
    expect(reconstructedWords).toBe(sourceWords);
  });
});

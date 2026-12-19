// Splits text into sentences on '.', '!', '?' followed by whitespace
// (or end of string), while trying not to break on common
// abbreviations like "Dr." or "e.g." — a plain regex on '.' would
// otherwise split "Dr. Smith agreed." into "Dr." / "Smith agreed."
//
// Approach: temporarily mask the periods inside known abbreviations
// with a placeholder character that can't appear in real text, split
// on sentence-ending punctuation, then unmask.

const ABBREVIATIONS = [
  "Mr.", "Mrs.", "Ms.", "Dr.", "Prof.", "Sr.", "Jr.", "St.",
  "vs.", "etc.", "e.g.", "i.e.", "approx.", "Inc.", "Ltd.", "Co.",
  "U.S.", "U.K.", "U.N.",
];

const PLACEHOLDER = "\u0000";

function maskAbbreviations(text) {
  let masked = text;
  for (const abbr of ABBREVIATIONS) {
    const escaped = abbr.replace(/\./g, "\\.");
    const pattern = new RegExp(`\\b${escaped}`, "g");
    // Mask EVERY period in the abbreviation, not just the last one —
    // multi-period abbreviations like "e.g." or "U.S." would otherwise
    // leave their internal periods as literal terminators, which
    // throws off the sentence-boundary regex below (it matched "e."
    // as a sentence end inside "e.g.").
    masked = masked.replace(pattern, abbr.split(".").join(PLACEHOLDER));
  }
  return masked;
}

export function splitSentences(text) {
  if (!text) return [];

  const masked = maskAbbreviations(text.trim());

  // Split (not match+extract) on whitespace that immediately follows a
  // terminator. This is deliberately the safer of the two approaches:
  // split() always accounts for 100% of the string — every character
  // ends up in exactly one piece — so there's no way for it to silently
  // drop a span of text the way a match-and-extract regex can when an
  // unlisted abbreviation (anything with an internal, non-trailing-
  // space period we didn't mask) causes a match attempt to fail
  // partway through.
  const raw = masked.split(/(?<=[.!?])\s+/);

  return raw
    .map((s) => s.split(PLACEHOLDER).join(".").trim())
    .filter((s) => s.length > 0);
}

// Splits a single page's text into overlapping chunks of ~CHUNK_SIZE
// characters. Called once per page (never crossing page boundaries —
// the caller in ingestion.js passes one page's text at a time), so
// every chunk can be labeled with a single, unambiguous page number.
//
// Prefers breaking on a paragraph boundary, then a sentence boundary,
// then a word boundary — in that order — so we basically never cut a
// chunk off mid-word.

import { CHUNK_SIZE, CHUNK_OVERLAP } from "../config/chunking.js";

// Only accept a "natural" break point if it's at least halfway through
// the target chunk size — otherwise a paragraph break near the very
// start of the window would produce tiny, wasteful chunks.
const MIN_BREAK_FRACTION = 0.5;

function findBreakPoint(window, targetSize) {
  const minBreak = targetSize * MIN_BREAK_FRACTION;

  const paragraphBreak = window.lastIndexOf("\n\n");
  if (paragraphBreak >= minBreak) return paragraphBreak;

  // Last sentence-ending punctuation followed by whitespace (or end of
  // string), searched from the end of the window backwards.
  const sentenceEndings = [...window.matchAll(/[.!?](\s|$)/g)];
  if (sentenceEndings.length > 0) {
    const last = sentenceEndings[sentenceEndings.length - 1];
    const breakPoint = last.index + 1; // include the punctuation, drop trailing whitespace
    if (breakPoint >= minBreak) return breakPoint;
  }

  const lastSpace = window.lastIndexOf(" ");
  if (lastSpace >= minBreak) return lastSpace;

  return -1; // no good natural break — caller falls back to a hard cut
}

export function chunkText(text, { chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP } = {}) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= chunkSize) return [trimmed];

  const chunks = [];
  let start = 0;

  while (start < trimmed.length) {
    const hardEnd = Math.min(start + chunkSize, trimmed.length);
    let end = hardEnd;

    if (hardEnd < trimmed.length) {
      const window = trimmed.slice(start, hardEnd);
      const breakPoint = findBreakPoint(window, chunkSize);
      if (breakPoint !== -1) end = start + breakPoint;
    }

    const chunk = trimmed.slice(start, end).trim();
    if (chunk) chunks.push(chunk);

    if (end >= trimmed.length) break;

    // Move forward by (chunk length - overlap), but always make some
    // forward progress even if overlap is misconfigured to be >= chunkSize.
    let nextStart = end - overlap;
    if (nextStart <= start) {
      nextStart = end; // no room for overlap — just move on, no overlap this time
    } else {
      // A raw character offset can land mid-word (e.g. "modest" ->
      // "mode" + "st overlap..."). Snap forward to the next word
      // boundary so the overlapping text always starts on a whole word.
      const nextSpace = trimmed.indexOf(" ", nextStart);
      nextStart = nextSpace !== -1 && nextSpace < end ? nextSpace + 1 : end;
    }
    start = nextStart;
  }

  return chunks;
}

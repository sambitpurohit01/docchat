// Chunking constants in one place so they're easy to tune. Changing
// these only affects newly-ingested documents — existing chunks in
// Atlas keep whatever size they were created with.

// Target chunk size, in characters. ~800 chars is roughly 150-200
// tokens for English text — small enough for precise retrieval,
// large enough to keep a full thought together.
export const CHUNK_SIZE = 800;

// How many characters consecutive chunks overlap by, so a sentence
// that falls right on a chunk boundary still appears whole in at
// least one chunk.
export const CHUNK_OVERLAP = 120;

// Chunks never cross a page boundary (see chunker.js) — this keeps
// the "page X" citation on every chunk unambiguous.

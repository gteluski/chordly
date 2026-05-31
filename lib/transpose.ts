// ============================================================
// Chordly — Intelligent Transposition Engine
// ============================================================

// Chromatic scale using sharps
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Chromatic scale using flats
const FLATS  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// Keys that conventionally use flats
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

// Map every note name to its chromatic index (0-11)
const NOTE_TO_INDEX: Record<string, number> = {};
SHARPS.forEach((note, i) => { NOTE_TO_INDEX[note] = i; });
FLATS.forEach((note, i) => { NOTE_TO_INDEX[note] = i; });

/**
 * Parse a chord string into root note and modifier.
 * e.g. "C#m7(9)" -> { root: "C#", modifier: "m7(9)" }
 *      "Bb"      -> { root: "Bb", modifier: "" }
 */
export function parseChord(chord: string | null): { root: string; modifier: string } | null {
  if (!chord) return null;
  const match = chord.match(/^([A-G][#b]?)(.*)/);
  if (!match) return null;
  return { root: match[1], modifier: match[2] };
}

/**
 * Get the chromatic index (0-11) for a given note name.
 */
function noteIndex(note: string): number {
  const idx = NOTE_TO_INDEX[note];
  return idx !== undefined ? idx : -1;
}

/**
 * Determine whether a target key prefers flat spelling.
 */
function prefersFlats(targetKey: string): boolean {
  return FLAT_KEYS.has(targetKey);
}

/**
 * Transpose a single root note by the given number of semitones,
 * using the appropriate enharmonic spelling for the target key context.
 */
function transposeNote(root: string, semitones: number, targetKey: string): string {
  const idx = noteIndex(root);
  if (idx === -1) return root; // Unknown note, return as-is
  const newIdx = ((idx + semitones) % 12 + 12) % 12;
  const scale = prefersFlats(targetKey) ? FLATS : SHARPS;
  return scale[newIdx];
}

/**
 * Transpose a full chord string (e.g. "C#m7") by a number of semitones.
 * Handles slash chords like "Am/G".
 */
export function transposeChord(chord: string, semitones: number, targetKey: string | null): string {
  if (semitones === 0 || !targetKey) return chord;

  // Handle slash chords (e.g. "Am7/G")
  const slashParts = chord.split('/');
  const transposedParts = slashParts.map((part, i) => {
    const parsed = parseChord(part);
    if (!parsed) return part;
    const newRoot = transposeNote(parsed.root, semitones, targetKey);
    return i === 0 ? newRoot + parsed.modifier : newRoot + parsed.modifier;
  });
  return transposedParts.join('/');
}

/**
 * Calculate the number of semitones between two keys.
 */
export function semitonesBetween(fromKey: string, toKey: string): number {
  const fromParsed = parseChord(fromKey);
  const toParsed = parseChord(toKey);
  if (!fromParsed || !toParsed) return 0;
  const fromIdx = noteIndex(fromParsed.root);
  const toIdx = noteIndex(toParsed.root);
  if (fromIdx === -1 || toIdx === -1) return 0;
  return ((toIdx - fromIdx) % 12 + 12) % 12;
}

/**
 * Calculate the effective chord shapes when a capo is applied.
 * If the song is in Bb and capo is at fret 3, the player sees G shapes.
 * 
 * @param songKey - The actual key of the song (e.g. "Bb")
 * @param capoFret - Capo position (0-7)
 * @returns The key as played with capo (the shapes the guitarist reads)
 */
export function capoKey(songKey: string | null, capoFret: number): string | null {
  if (!songKey) return null;
  if (capoFret === 0) return songKey;
  // Capo effectively raises pitch, so to get shapes, we transpose DOWN
  const parsed = parseChord(songKey);
  if (!parsed) return songKey;
  const targetKey = transposeNote(parsed.root, -capoFret, songKey);
  return targetKey + parsed.modifier;
}

/**
 * Get all 12 chromatic key names (using sharps convention).
 */
export function getAllKeys(): string[] {
  return [...SHARPS];
}

/**
 * Get the display name for a key with enharmonic equivalent shown.
 * e.g. "C#" -> "C# / Db"
 */
export function keyDisplayName(key: string): string {
  const idx = noteIndex(key);
  if (idx === -1) return key;
  const sharp = SHARPS[idx];
  const flat = FLATS[idx];
  if (sharp !== flat) return `${sharp} / ${flat}`;
  return sharp;
}

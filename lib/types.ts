// ============================================================
// Chordly — Core Type Definitions
// ============================================================

// ---- User / Auth ----
export type UserRole = 'admin' | 'editor' | 'viewer';

export interface Profile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

// ---- Songs ----
export interface Song {
  id: string;
  user_id: string;
  title: string;
  artist: string | null;
  original_key: string | null;
  content: ChordChartData;
  raw_text: string;
  created_at: string;
  updated_at: string;
}

// ---- Setlists ----
export interface Setlist {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  songs?: SetlistSong[];
}

export interface SetlistSong {
  id: string;
  setlist_id: string;
  song_id: string;
  order_index: number;
  song?: Song;
}

// ---- Chord Chart Structure ----
export type SectionType =
  | 'Introdução'
  | 'Verso'
  | 'Verso 1'
  | 'Verso 2'
  | 'Verso 3'
  | 'Refrão'
  | 'Refrão 1'
  | 'Refrão 2'
  | 'Ponte'
  | 'Ponte 1'
  | 'Ponte 2'
  | 'Solo'
  | 'Interlúdio'
  | 'Instrumental'
  | 'Final'
  | 'Pré-refrão'
  | 'Medley';

export interface ChordPosition {
  /** Character index in the lyrics string where the chord sits */
  index: number;
  /** Full chord label, e.g. "C#m7" */
  chord: string;
}

export interface ChordLine {
  chords: ChordPosition[];
  lyrics: string;
}

export interface ChordChartSection {
  id: string;
  label: SectionType | string;
  lines: ChordLine[];
}

export interface ChordChartData {
  title: string;
  artist: string;
  key: string | null;
  sections: ChordChartSection[];
}

// ---- Section Color Map ----
export const SECTION_COLORS: Record<string, string> = {
  'Introdução':  '#49850e',
  'Verso':       '#460e8c',
  'Verso 1':     '#460e8c',
  'Verso 2':     '#460e8c',
  'Verso 3':     '#460e8c',
  'Refrão':      '#9d1212',
  'Refrão 1':    '#9d1212',
  'Refrão 2':    '#9d1212',
  'Pré-refrão':  '#d55e24',
  'Ponte':       '#182fa7',
  'Ponte 1':     '#182fa7',
  'Ponte 2':     '#182fa7',
  'Solo':        '#0b126f',
  'Interlúdio':  '#0b126f',
  'Instrumental':'#4B5563',
  'Final':       '#4B5563',
  'Medley':      '#4B5563',
};

// ---- Theme ----
export type ThemeMode = 'dark' | 'light';

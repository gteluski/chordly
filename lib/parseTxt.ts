// ============================================================
// Chordly — .txt Chord Chart Parser
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import type { ChordChartData, ChordChartSection, ChordPosition } from './types';
import { SECTION_COLORS } from './types';

// Regex pattern to validate valid chords and modifiers
const CHORD_REGEX = /^[A-G][#b]?(?:m|maj|dim|aug|sus[24]?|add|7|9|11|2|4)*(?:\/[A-G][#b]?)?$/;

/**
 * Check if a line is purely a chord line (contains only chords and whitespace).
 */
function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  
  const tokens = trimmed.split(/\s+/);
  return tokens.every(token => CHORD_REGEX.test(token));
}

/**
 * Extract chord positions from a chord line.
 * Returns an array of { index, chord } objects where index is the character position.
 */
function extractChords(line: string): ChordPosition[] {
  const chords: ChordPosition[] = [];
  const regex = /[A-G][#b]?(?:m|maj|dim|aug|sus[24]?|add|7|9|11|2|4)*(?:\/[A-G][#b]?)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (CHORD_REGEX.test(match[0])) {
      chords.push({ index: match.index, chord: match[0] });
    }
  }
  return chords;
}

/**
 * Parse a raw .txt chord chart into structured ChordChartData.
 */
export function parseTxtToChordChart(rawText: string): ChordChartData {
  const allLines = rawText.split('\n');
  
  let title = 'Sem Título';
  let artist = '';
  let originalKey: string | null = null;
  
  // Parse title and artist from the first line
  if (allLines.length > 0) {
    const firstLine = allLines[0].trim();
    if (firstLine.includes(' - ')) {
      const parts = firstLine.split(' - ');
      title = parts[0].trim();
      artist = parts.slice(1).join(' - ').trim();
    } else {
      title = firstLine;
    }
  }
  
  // Look for a line matching "Tom - X", "Tom: X", "Tom X"
  for (const line of allLines) {
    const trimmed = line.trim();
    const match = trimmed.match(/^Tom\s*[-:]?\s*([A-G][#b]?)$/i);
    if (match) {
      originalKey = match[1];
      break;
    }
  }
  
  const sections: ChordChartSection[] = [];
  let currentSection: ChordChartSection | null = null;
  let pendingChords: ChordPosition[] | null = null;
  
  for (let i = 1; i < allLines.length; i++) {
    const line = allLines[i];
    const trimmed = line.trim();
    
    // Check if it's a section label like [Verso] or [Refrão]
    const bracketMatch = trimmed.match(/^\[(.+?)\]$/);
    if (bracketMatch) {
      // Flush pending chords
      if (pendingChords && currentSection) {
        currentSection.lines.push({ chords: pendingChords, lyrics: '' });
        pendingChords = null;
      }
      
      // Push completed section
      if (currentSection && currentSection.lines.length > 0) {
        sections.push(currentSection);
      }
      
      currentSection = {
        id: uuidv4(),
        label: bracketMatch[1].trim(),
        lines: [],
      };
      continue;
    }
    
    // Skip the "Tom" line itself
    if (trimmed.match(/^Tom\s*[-:]?\s*[A-G][#b]?$/i)) {
      continue;
    }
    
    // If it's a chord line
    if (isChordLine(line)) {
      if (pendingChords && currentSection) {
        currentSection.lines.push({ chords: pendingChords, lyrics: '' });
      }
      pendingChords = extractChords(line);
      continue;
    }
    
    // Lyrics line or empty line
    if (currentSection) {
      if (trimmed === '') {
        if (pendingChords) {
          currentSection.lines.push({ chords: pendingChords, lyrics: '' });
          pendingChords = null;
        }
        currentSection.lines.push({ chords: [], lyrics: '' });
      } else {
        const chords = pendingChords || [];
        currentSection.lines.push({ chords, lyrics: line.trimEnd() });
        pendingChords = null;
      }
    } else {
      if (trimmed !== '') {
        currentSection = {
          id: uuidv4(),
          label: 'Verso',
          lines: [],
        };
        const chords = pendingChords || [];
        currentSection.lines.push({ chords, lyrics: line.trimEnd() });
        pendingChords = null;
      }
    }
  }
  
  // Flush remaining pending chords
  if (pendingChords && currentSection) {
    currentSection.lines.push({ chords: pendingChords, lyrics: '' });
  }
  
  // Push final section
  if (currentSection && currentSection.lines.length > 0) {
    sections.push(currentSection);
  }
  
  // Fallback
  if (sections.length === 0) {
    sections.push({
      id: uuidv4(),
      label: 'Verso',
      lines: [{ chords: [], lyrics: rawText }],
    });
  }
  
  return {
    title,
    artist,
    key: originalKey,
    sections,
  };
}

/**
 * Get the color for a section label.
 */
export function getSectionColor(label: string): string {
  return SECTION_COLORS[label] || '#4B5563';
}

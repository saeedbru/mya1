import React from 'react';

const FA_YEH = '\u06cc';
const AR_YEH = '\u064a';
const FA_KAF = '\u06a9';
const AR_KAF = '\u0643';
const ZWNJ = '\u200c';

function normalizeForHighlight(value: string): string {
  return value
    .replace(/[\u064a\u0649]/g, FA_YEH)
    .replace(/\u0643/g, FA_KAF)
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0640/g, '')
    .replace(/[\u064b-\u0652]/g, '')
    .toLowerCase();
}

function buildTermPattern(term: string): string {
  let pattern = '';
  for (const ch of term) {
    if (ch === FA_YEH) {
      pattern += `[${FA_YEH}${AR_YEH}]`;
    } else if (ch === FA_KAF) {
      pattern += `[${FA_KAF}${AR_KAF}]`;
    } else if (ch === ' ') {
      pattern += `[\\s${ZWNJ}]`;
    } else {
      pattern += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return pattern;
}

interface HighlightProps {
  text: string;
  query: string;
}

export const Highlight: React.FC<HighlightProps> = ({ text, query }) => {
  if (!text) return null;
  const normalizedQuery = normalizeForHighlight(query || '');
  const terms = normalizedQuery.split(/\s+/).filter((term) => term.length > 0);
  if (terms.length === 0) return <>{text}</>;

  const regex = new RegExp(terms.map(buildTermPattern).join('|'), 'gi');
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  regex.lastIndex = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(<mark key={key++}>{match[0]}</mark>);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return <>{parts}</>;
};

import { normalizeText } from './normalize';

export interface HighlightOptions {
  preTag?: string;
  postTag?: string;
  maxLength?: number;
  highlightWholeWords?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildTermPattern(term: string): string {
  let pattern = '';
  for (const ch of term) {
    if (ch === '\u06cc' || ch === '\u064a') {
      pattern += '[\\u06cc\\u064a]';
    } else if (ch === '\u06a9' || ch === '\u0643') {
      pattern += '[\\u06a9\\u0643]';
    } else if (ch === ' ') {
      pattern += '[\\s\\u200c]';
    } else {
      pattern += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return pattern;
}

class SearchHighlighter {
  private defaultOptions: HighlightOptions = {
    preTag: '<mark>',
    postTag: '</mark>',
    maxLength: 200,
    highlightWholeWords: true
  };

  highlight(text: string, query: string, options: HighlightOptions = {}): string {
    const opts = { ...this.defaultOptions, ...options };
    const preTag = opts.preTag || '<mark>';
    const postTag = opts.postTag || '</mark>';
    if (!text || !query) return escapeHtml(this.truncate(text || '', opts.maxLength || 200));

    const normalizedQuery = normalizeText(query);
    const terms = normalizedQuery.split(/\s+/).filter(term => term.length > 0);
    if (terms.length === 0) return escapeHtml(this.truncate(text, opts.maxLength || 200));

    const regex = new RegExp(terms.map(buildTermPattern).join('|'), 'gi');
    const truncated = this.truncate(text, opts.maxLength || 200);

    let result = '';
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(truncated)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      result += escapeHtml(truncated.slice(lastIndex, match.index));
      result += `${preTag}${escapeHtml(match[0])}${postTag}`;
      lastIndex = match.index + match[0].length;
    }
    result += escapeHtml(truncated.slice(lastIndex));
    return result;
  }

  truncate(text: string, maxLength: number): string {
    if (!text) return '';
    if (text.length <= maxLength) return text;

    const truncated = text.slice(0, maxLength);
    const lastSpace = truncated.lastIndexOf(' ');

    if (lastSpace > maxLength * 0.7) {
      return truncated.slice(0, lastSpace) + '...';
    }

    return truncated + '...';
  }

  highlightMultipleFields(fields: Record<string, string>, query: string, options: HighlightOptions = {}): Record<string, string> {
    const highlighted: Record<string, string> = {};

    for (const [key, value] of Object.entries(fields)) {
      highlighted[key] = this.highlight(value, query, options);
    }

    return highlighted;
  }
}

export default new SearchHighlighter();

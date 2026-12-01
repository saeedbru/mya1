export interface HighlightOptions {
  preTag?: string;
  postTag?: string;
  maxLength?: number;
  highlightWholeWords?: boolean;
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
    if (!text || !query) return this.truncate(text, opts.maxLength || 200);

    const terms = query.split(/\s+/).filter(term => term.length > 0);
    let result = this.truncate(text, opts.maxLength || 200);

    terms.forEach(term => {
      const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(${escapedTerm})`, 'gi');
      result = result.replace(regex, `${opts.preTag}$1${opts.postTag}`);
    });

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
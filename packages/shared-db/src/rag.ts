import type { RagSearchHit } from '@virtual-office/shared-types';

export interface DocumentChunk {
  chunkIndex: number;
  heading: string | null;
  content: string;
  tokenEstimate: number;
}

export function chunkDocument(
  content: string,
  options: { maxChars?: number; overlapChars?: number } = {},
): DocumentChunk[] {
  const maxChars = options.maxChars ?? 750;
  const overlapChars = options.overlapChars ?? 120;
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const lines = normalized.split('\n');
  const sections: Array<{ heading: string | null; text: string }> = [];
  let currentHeading: string | null = null;
  let buffer: string[] = [];

  for (const line of lines) {
    const mdHeading = line.match(/^#{1,3}\s+(.+)$/);
    const pageHeading = line.match(/^---\s*(Page|Slide|Sheet)\s+(.+?)\s*---$/i);

    if (mdHeading || pageHeading) {
      if (buffer.length > 0) {
        const text = buffer.join('\n').trim();
        if (text) {
          sections.push({ heading: currentHeading, text });
        }
        buffer = [];
      }
      currentHeading = mdHeading
        ? (mdHeading[1] ?? '').trim()
        : `${pageHeading?.[1] ?? 'Section'} ${pageHeading?.[2] ?? ''}`.trim();
      continue;
    }

    buffer.push(line);
  }

  if (buffer.length > 0) {
    const text = buffer.join('\n').trim();
    if (text) {
      sections.push({ heading: currentHeading, text });
    }
  }

  if (sections.length === 0) {
    sections.push({ heading: null, text: normalized });
  }

  const chunks: DocumentChunk[] = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const paragraphs = section.text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let current = '';
    const flushChunk = (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      chunks.push({
        chunkIndex,
        heading: section.heading,
        content: trimmed,
        tokenEstimate: Math.ceil(trimmed.length / 4),
      });
      chunkIndex += 1;
    };

    for (const para of paragraphs) {
      if (para.length > maxChars) {
        if (current) {
          flushChunk(current);
          current = '';
        }
        let start = 0;
        while (start < para.length) {
          const end = Math.min(para.length, start + maxChars);
          flushChunk(para.slice(start, end));
          if (end >= para.length) {
            break;
          }
          start = Math.max(start + 1, end - overlapChars);
        }
        continue;
      }

      const candidate = current ? `${current}\n\n${para}` : para;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        flushChunk(current);
        const tail =
          overlapChars > 0 && current.length > overlapChars
            ? current.slice(-overlapChars)
            : '';
        current = tail ? `${tail}\n\n${para}` : para;
      }
    }

    if (current) {
      flushChunk(current);
    }
  }

  if (chunks.length === 0) {
    chunks.push({
      chunkIndex: 0,
      heading: null,
      content: normalized.slice(0, maxChars),
      tokenEstimate: Math.ceil(Math.min(normalized.length, maxChars) / 4),
    });
  }

  return chunks;
}

function fnv1a(input: string, seed = 2166136261): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function tokenizeForEmbedding(text: string): string[] {
  const expanded = text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_./:\\-]+/g, ' ')
    .toLowerCase();

  return expanded
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function embedTextLocal(text: string, dimensions = 256): number[] {
  const vec = new Float64Array(dimensions);
  const tokens = tokenizeForEmbedding(text);

  if (tokens.length === 0) {
    return Array.from(vec);
  }

  const addFeature = (feature: string, weight: number) => {
    const h1 = fnv1a(feature, 2166136261);
    const h2 = fnv1a(feature, 16777619);
    const idx = h1 % dimensions;
    const sign = (h2 & 1) === 0 ? 1 : -1;
    vec[idx] = (vec[idx] ?? 0) + sign * weight;
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i]!;
    addFeature(`w:${tok}`, 1.0);

    if (i + 1 < tokens.length) {
      addFeature(`b:${tok}_${tokens[i + 1]!}`, 0.85);
    }

    if (tok.length >= 4) {
      for (let c = 0; c <= tok.length - 3; c += 1) {
        addFeature(`c:${tok.slice(c, c + 3)}`, 0.35);
      }
    }
  }

  let normSq = 0;
  for (let i = 0; i < dimensions; i += 1) {
    const v = vec[i] ?? 0;
    normSq += v * v;
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < dimensions; i += 1) {
      vec[i] = (vec[i] ?? 0) / norm;
    }
  }

  return Array.from(vec);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i += 1) {
    dot += (a[i] ?? 0) * (b[i] ?? 0);
  }
  return Math.max(0, Math.min(1, dot));
}

export function buildFtsQuery(rawQuery: string): string | null {
  const tokens = tokenizeForEmbedding(rawQuery)
    .filter((t) => t.length >= 2)
    .slice(0, 12);

  if (tokens.length === 0) {
    return null;
  }

  const unique = Array.from(new Set(tokens));
  return unique.map((tok) => `"${tok}"*`).join(' OR ');
}

export function assembleRagContext(hits: RagSearchHit[]): string {
  if (hits.length === 0) {
    return 'No matching knowledge chunks found.';
  }

  return hits
    .map((hit, idx) => {
      const location = hit.heading ? ` — ${hit.heading}` : '';
      const pct = Math.round(hit.score * 100);
      return `[Source ${idx + 1}: ${hit.docTitle}${location} (${hit.sourceType.toUpperCase()}, ${pct}% match)]\n${hit.content}`;
    })
    .join('\n\n---\n\n');
}

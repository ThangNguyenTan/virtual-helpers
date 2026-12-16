import path from 'node:path';
import type { KnowledgeSourceType } from '@virtual-office/shared-types';
import { unzipSync } from 'fflate';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';

export interface ParsedDocument {
  title: string;
  sourceType: KnowledgeSourceType;
  summary: string;
  contentMd: string;
  tags: string[];
}

const CODE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.py',
  '.go',
  '.rs',
  '.sql',
  '.json',
  '.yaml',
  '.yml',
  '.toml',
  '.sh',
  '.ps1',
]);

function titleFromFileName(fileName: string): string {
  const stem = path.basename(fileName, path.extname(fileName));
  return (
    stem
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || fileName
  );
}

function summarizeText(text: string): string {
  const cleaned = text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^---\s*.+?\s*---$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return 'Uploaded document indexed for Hybrid RAG retrieval.';
  }
  return cleaned.length <= 180 ? cleaned : `${cleaned.slice(0, 177)}...`;
}

function decodeXmlEntities(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&nbsp;', ' ');
}

function parsePptxBuffer(buffer: Buffer): string {
  const entries = unzipSync(new Uint8Array(buffer));
  const slideKeys = Object.keys(entries)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  const decoder = new TextDecoder('utf-8');
  const slides: string[] = [];

  for (const key of slideKeys) {
    const num = key.match(/slide(\d+)\.xml/i)?.[1] ?? '?';
    const xml = decoder.decode(entries[key]);
    const texts: string[] = [];
    for (const match of xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)) {
      const run = decodeXmlEntities((match[1] ?? '').trim());
      if (run) {
        texts.push(run);
      }
    }
    if (texts.length > 0) {
      slides.push(`--- Slide ${num} ---\n${texts.join('\n')}`);
    }
  }

  return slides.join('\n\n');
}

function parseXlsxBuffer(buffer: Buffer): string {
  const entries = unzipSync(new Uint8Array(buffer));
  const decoder = new TextDecoder('utf-8');

  const sharedStrings: string[] = [];
  const sharedEntry = entries['xl/sharedStrings.xml'];
  if (sharedEntry) {
    const xml = decoder.decode(sharedEntry);
    for (const siMatch of xml.matchAll(/<si[^>]*>([\s\S]*?)<\/si>/g)) {
      const siBody = siMatch[1] ?? '';
      const parts: string[] = [];
      for (const tMatch of siBody.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)) {
        parts.push(decodeXmlEntities(tMatch[1] ?? ''));
      }
      sharedStrings.push(parts.join(''));
    }
  }

  const sheetKeys = Object.keys(entries)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(a.match(/sheet(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/sheet(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  const sheets: string[] = [];
  for (const key of sheetKeys) {
    const num = key.match(/sheet(\d+)\.xml/i)?.[1] ?? '?';
    const xml = decoder.decode(entries[key]);
    const rows: string[] = [];

    for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const rowXml = rowMatch[1] ?? '';
      const cells: string[] = [];
      for (const cellMatch of rowXml.matchAll(
        /<c\b([^>]*)>([\s\S]*?)<\/c>/g,
      )) {
        const attrs = cellMatch[1] ?? '';
        const body = cellMatch[2] ?? '';
        const typeMatch = attrs.match(/\bt="([^"]+)"/);
        const cellType = typeMatch?.[1] ?? '';

        if (cellType === 'inlineStr') {
          const inlineMatch = body.match(/<t[^>]*>([\s\S]*?)<\/t>/);
          cells.push(decodeXmlEntities((inlineMatch?.[1] ?? '').trim()));
          continue;
        }

        const valMatch = body.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        const rawVal = (valMatch?.[1] ?? '').trim();
        if (cellType === 's') {
          const idx = Number(rawVal);
          cells.push(sharedStrings[idx] ?? '');
        } else {
          cells.push(decodeXmlEntities(rawVal));
        }
      }

      const line = cells.filter(Boolean).join(' | ');
      if (line) {
        rows.push(line);
      }
    }

    if (rows.length > 0) {
      sheets.push(`--- Sheet ${num} ---\n${rows.join('\n')}`);
    }
  }

  return sheets.join('\n\n');
}

function stripHtml(html: string): string {
  return decodeXmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|section|article)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function parseUploadedDocument(params: {
  fileName: string;
  mimeType?: string;
  buffer: Buffer;
}): Promise<ParsedDocument> {
  const ext = path.extname(params.fileName).toLowerCase();
  const title = titleFromFileName(params.fileName);

  let sourceType: KnowledgeSourceType = 'text';
  let contentMd = '';

  if (ext === '.pdf' || params.mimeType === 'application/pdf') {
    sourceType = 'pdf';
    const result = await extractText(new Uint8Array(params.buffer), {
      mergePages: false,
    });
    const pages = Array.isArray(result.text)
      ? result.text
      : [String(result.text ?? '')];
    contentMd = pages
      .map((pageText, idx) => {
        const trimmed = pageText.trim();
        return trimmed ? `--- Page ${idx + 1} ---\n${trimmed}` : '';
      })
      .filter(Boolean)
      .join('\n\n');
  } else if (
    ext === '.docx' ||
    params.mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    sourceType = 'docx';
    const res = await mammoth.extractRawText({ buffer: params.buffer });
    contentMd = res.value.trim();
  } else if (
    ext === '.pptx' ||
    params.mimeType ===
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    sourceType = 'pptx';
    contentMd = parsePptxBuffer(params.buffer);
  } else if (
    ext === '.xlsx' ||
    params.mimeType ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    sourceType = 'xlsx';
    contentMd = parseXlsxBuffer(params.buffer);
  } else if (ext === '.html' || ext === '.htm') {
    sourceType = 'html';
    contentMd = stripHtml(params.buffer.toString('utf8'));
  } else if (ext === '.csv') {
    sourceType = 'csv';
    contentMd = params.buffer.toString('utf8').trim();
  } else if (ext === '.md' || ext === '.markdown') {
    sourceType = 'markdown';
    contentMd = params.buffer.toString('utf8').trim();
  } else if (CODE_EXTENSIONS.has(ext)) {
    sourceType = 'code';
    const lang = ext.slice(1);
    contentMd = `\`\`\`${lang}\n${params.buffer.toString('utf8').trim()}\n\`\`\``;
  } else {
    sourceType = 'text';
    contentMd = params.buffer.toString('utf8').trim();
  }

  if (!contentMd) {
    contentMd = `(No extractable text found in ${params.fileName})`;
  }

  return {
    title,
    sourceType,
    summary: summarizeText(contentMd),
    contentMd,
    tags: [sourceType, ...(ext ? [ext.slice(1)] : [])],
  };
}

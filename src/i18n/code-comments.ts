/**
 * Find the index of a `//` single-line comment outside string literals on a single TS/JS line.
 * Returns `-1` if no comment is present.
 */
export function findLineCommentIndex(line: string): number {
  let quote: '"' | "'" | '`' | null = null;
  let escaped = false;
  for (let i = 0; i < line.length - 1; i++) {
    const ch = line[i];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (ch === '/' && line[i + 1] === '/') {
      return i;
    }
  }
  return -1;
}

/**
 * Translate single-line `// ...` comments in TypeScript/JavaScript lesson code in-place,
 * preserving indentation, `@@`/`@?` practice markers, string literals, and exact line counts.
 */
export function translateCodeComments(source: string, comments?: Record<string, string> | null): string {
  if (!comments) return source;
  return source
    .split('\n')
    .map((raw) => {
      const marker = raw.startsWith('@@') || raw.startsWith('@?') ? raw.slice(0, 2) : '';
      const line = marker ? raw.slice(2) : raw;
      const idx = findLineCommentIndex(line);
      if (idx < 0) return raw;
      const body = line.slice(idx + 2);
      const leadSpace = body.match(/^\s*/)![0];
      const key = body.trim();
      const translated = comments[key];
      if (!translated) return raw;
      const safe = translated.replace(/[\r\n]+/g, ' ').trim();
      if (!safe) return raw;
      return marker + line.slice(0, idx + 2) + (leadSpace || ' ') + safe;
    })
    .join('\n');
}

export interface CodeStringMaps {
  strings?: Record<string, string> | null;
  templates?: Record<string, string> | null;
  regexes?: Record<string, string> | null;
}

const REGEX_PREFIX_KEYWORDS = new Set([
  'return', 'throw', 'case', 'in', 'of', 'typeof', 'void', 'delete', 'new', 'yield', 'await', 'else', 'do', 'instanceof',
]);

function unescapeJsString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\' || i + 1 >= raw.length) {
      out += ch;
      continue;
    }
    const next = raw[++i];
    switch (next) {
      case 'n': out += '\n'; break;
      case 'r': out += '\r'; break;
      case 't': out += '\t'; break;
      case 'b': out += '\b'; break;
      case 'f': out += '\f'; break;
      case 'v': out += '\v'; break;
      case '0': out += '\0'; break;
      case '\\': out += '\\'; break;
      case "'": out += "'"; break;
      case '"': out += '"'; break;
      case '`': out += '`'; break;
      case '$': out += '$'; break;
      case 'u': {
        if (raw[i + 1] === '{') {
          const close = raw.indexOf('}', i + 2);
          if (close > i + 2) {
            out += String.fromCodePoint(parseInt(raw.slice(i + 2, close), 16));
            i = close;
            break;
          }
        }
        const hex = raw.slice(i + 1, i + 5);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else {
          out += 'u';
        }
        break;
      }
      case 'x': {
        const hex = raw.slice(i + 1, i + 3);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 2;
        } else {
          out += 'x';
        }
        break;
      }
      case '\n': break;
      default: out += next; break;
    }
  }
  return out;
}

function escapeJsString(value: string, quote: '"' | "'"): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '\\') out += '\\\\';
    else if (ch === quote) out += '\\' + quote;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else out += ch;
  }
  return quote + out + quote;
}

function escapeTemplateChunk(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
}

function isIdentStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

interface ScanResult {
  code: string;
  usedStrings: Set<string>;
  usedTemplates: Set<string>;
  usedRegexes: Set<string>;
}

function scanAndReplace(source: string, maps: CodeStringMaps, collectOnly = false): ScanResult {
  const { strings, templates, regexes } = maps;
  const usedStrings = new Set<string>();
  const usedTemplates = new Set<string>();
  const usedRegexes = new Set<string>();

  function processRange(src: string, start: number, end: number): string {
    let out = '';
    let i = start;
    // Whether a `/` at the current position begins a regex literal (vs division)
    let regexAllowed = true;

    while (i < end) {
      const ch = src[i];
      const next = i + 1 < end ? src[i + 1] : '';

      // Whitespace
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        out += ch;
        i++;
        continue;
      }

      // Single-line comment
      if (ch === '/' && next === '/') {
        const nl = src.indexOf('\n', i + 2);
        const stop = nl < 0 || nl > end ? end : nl;
        out += src.slice(i, stop);
        i = stop;
        continue;
      }

      // Multi-line comment
      if (ch === '/' && next === '*') {
        const close = src.indexOf('*/', i + 2);
        const stop = close < 0 || close + 2 > end ? end : close + 2;
        out += src.slice(i, stop);
        i = stop;
        continue;
      }

      // Quoted string literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        while (j < end) {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === quote) break;
          j++;
        }
        const raw = src.slice(i + 1, j);
        const val = unescapeJsString(raw);
        const tr = strings?.[val];
        if (tr !== undefined) usedStrings.add(val);
        out += !collectOnly && tr !== undefined ? escapeJsString(tr, quote) : src.slice(i, Math.min(j + 1, end));
        i = Math.min(j + 1, end);
        regexAllowed = false;
        continue;
      }

      // Template literal
      if (ch === '`') {
        const parsed = parseTemplate(src, i, end);
        out += parsed.rendered;
        i = parsed.nextIndex;
        regexAllowed = false;
        continue;
      }

      // Regex literal
      if (ch === '/' && regexAllowed) {
        let j = i + 1;
        let inClass = false;
        while (j < end) {
          const c = src[j];
          if (c === '\\') { j += 2; continue; }
          if (c === '[') inClass = true;
          else if (c === ']') inClass = false;
          else if (c === '/' && !inClass) break;
          else if (c === '\n') break;
          j++;
        }
        if (j < end && src[j] === '/') {
          let k = j + 1;
          while (k < end && /[a-zA-Z]/.test(src[k])) k++;
          const lit = src.slice(i, k);
          const tr = regexes?.[lit];
          if (tr !== undefined) usedRegexes.add(lit);
          out += !collectOnly && tr !== undefined ? tr : lit;
          i = k;
          regexAllowed = false;
          continue;
        }
      }

      // Identifier or keyword
      if (isIdentStart(ch)) {
        let j = i + 1;
        while (j < end && isIdentPart(src[j])) j++;
        const word = src.slice(i, j);
        out += word;
        regexAllowed = REGEX_PREFIX_KEYWORDS.has(word);
        i = j;
        continue;
      }

      // Number
      if (ch >= '0' && ch <= '9') {
        let j = i + 1;
        while (j < end && /[0-9a-zA-Z_.]/.test(src[j])) j++;
        out += src.slice(i, j);
        regexAllowed = false;
        i = j;
        continue;
      }

      // Punctuators
      if (ch === ')' || ch === ']' || ch === '}') {
        out += ch;
        regexAllowed = false;
        i++;
        continue;
      }
      if ((ch === '+' && next === '+') || (ch === '-' && next === '-')) {
        out += ch + next;
        i += 2;
        continue;
      }
      out += ch;
      regexAllowed = true;
      i++;
    }
    return out;
  }

  function parseTemplate(src: string, start: number, end: number): { rendered: string; nextIndex: number } {
    const quasis: string[] = [];
    const rawQuasis: string[] = [];
    const exprs: string[] = [];
    let i = start + 1;
    let qStart = i;

    while (i < end) {
      const ch = src[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') {
        const rq = src.slice(qStart, i);
        rawQuasis.push(rq);
        quasis.push(unescapeJsString(rq));
        i++;
        break;
      }
      if (ch === '$' && i + 1 < end && src[i + 1] === '{') {
        const rq = src.slice(qStart, i);
        rawQuasis.push(rq);
        quasis.push(unescapeJsString(rq));
        i += 2;
        // Scan matching closing brace for expression
        const exprStart = i;
        let depth = 1;
        while (i < end && depth > 0) {
          const c = src[i];
          const n = i + 1 < end ? src[i + 1] : '';
          if (c === '/' && n === '/') {
            const nl = src.indexOf('\n', i + 2);
            i = nl < 0 || nl > end ? end : nl + 1;
            continue;
          }
          if (c === '/' && n === '*') {
            const cl = src.indexOf('*/', i + 2);
            i = cl < 0 || cl + 2 > end ? end : cl + 2;
            continue;
          }
          if (c === '"' || c === "'") {
            const q = c;
            i++;
            while (i < end) {
              if (src[i] === '\\') { i += 2; continue; }
              if (src[i] === q) { i++; break; }
              i++;
            }
            continue;
          }
          if (c === '`') {
            i = parseTemplate(src, i, end).nextIndex;
            continue;
          }
          if (c === '{') depth++;
          else if (c === '}') {
            depth--;
            if (depth === 0) break;
          }
          i++;
        }
        const exprEnd = i;
        exprs.push(processRange(src, exprStart, exprEnd));
        if (i < end && src[i] === '}') i++;
        qStart = i;
        continue;
      }
      i++;
    }

    if (exprs.length === 0) {
      const val = quasis[0] ?? '';
      const tr = strings?.[val];
      if (tr !== undefined) usedStrings.add(val);
      return {
        rendered: !collectOnly && tr !== undefined ? '`' + escapeTemplateChunk(tr) + '`' : '`' + (rawQuasis[0] ?? '') + '`',
        nextIndex: i,
      };
    }

    const key = quasis.map((q, idx) => (idx < exprs.length ? q + `{${idx}}` : q)).join('');
    const tr = templates?.[key];
    if (tr !== undefined) {
      usedTemplates.add(key);
      if (!collectOnly) {
        const rendered = '`' + escapeTemplateChunk(tr).replace(/\{(\d+)\}/g, (m, num) => {
          const idx = Number(num);
          return idx < exprs.length ? '${' + exprs[idx] + '}' : m;
        }) + '`';
        return { rendered, nextIndex: i };
      }
    }

    // Fallback: keep original raw quasis with translated inner expressions
    let rendered = '`';
    for (let k = 0; k < rawQuasis.length; k++) {
      rendered += rawQuasis[k];
      if (k < exprs.length) rendered += '${' + exprs[k] + '}';
    }
    rendered += '`';
    return { rendered, nextIndex: i };
  }

  return {
    code: processRange(source, 0, source.length),
    usedStrings,
    usedTemplates,
    usedRegexes,
  };
}

/**
 * Translate string literals, template literals, and regex literals in TS/JS lesson code or checks,
 * preserving indentation, `@@`/`@?` practice markers, comments, and exact line counts.
 */
export function translateCodeStrings(source: string, maps?: CodeStringMaps | null): string {
  if (!maps || (!maps.strings && !maps.templates && !maps.regexes)) return source;
  const lines = source.split('\n');
  const markers: string[] = [];
  let hasMarkers = false;
  const cleanLines = lines.map((raw) => {
    if (raw.startsWith('@@') || raw.startsWith('@?')) {
      hasMarkers = true;
      markers.push(raw.slice(0, 2));
      return raw.slice(2);
    }
    markers.push('');
    return raw;
  });
  const translated = scanAndReplace(cleanLines.join('\n'), maps, false).code;
  if (!hasMarkers) return translated;
  const outLines = translated.split('\n');
  if (outLines.length !== markers.length) return source;
  return outLines.map((l, idx) => markers[idx] + l).join('\n');
}

/** Pick only the string, template, and regex entries referenced by the given TS/JS sources. */
export function pickCodeStrings(sources: string[], maps?: CodeStringMaps | null): CodeStringMaps | null {
  if (!maps || (!maps.strings && !maps.templates && !maps.regexes)) return null;
  const strings: Record<string, string> = {};
  const templates: Record<string, string> = {};
  const regexes: Record<string, string> = {};
  for (const src of sources) {
    const clean = src.replace(/^@@|^@\?/gm, '');
    const res = scanAndReplace(clean, maps, true);
    for (const k of res.usedStrings) if (maps.strings && k in maps.strings) strings[k] = maps.strings[k];
    for (const k of res.usedTemplates) if (maps.templates && k in maps.templates) templates[k] = maps.templates[k];
    for (const k of res.usedRegexes) if (maps.regexes && k in maps.regexes) regexes[k] = maps.regexes[k];
  }
  const hasAny = Object.keys(strings).length > 0 || Object.keys(templates).length > 0 || Object.keys(regexes).length > 0;
  return hasAny
    ? {
        strings: Object.keys(strings).length ? strings : undefined,
        templates: Object.keys(templates).length ? templates : undefined,
        regexes: Object.keys(regexes).length ? regexes : undefined,
      }
    : null;
}

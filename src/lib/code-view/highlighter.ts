import { createHighlighterCoreSync, type HighlighterCore, type ThemeRegistrationRaw } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import langBash from 'shiki/langs/bash.mjs';
import langJson from 'shiki/langs/json.mjs';
import langMarkdown from 'shiki/langs/markdown.mjs';
import langTsx from 'shiki/langs/tsx.mjs';
import langTypescript from 'shiki/langs/typescript.mjs';

export type SupportedCodeLang = 'typescript' | 'tsx' | 'json' | 'bash' | 'markdown' | 'text';

export interface HighlightedToken {
  text: string;
  lightColor: string;
  darkColor: string;
  fontStyle?: number;
}

export interface HighlightedLine {
  lineNumber: number;
  text: string;
  tokens: HighlightedToken[];
}

const LIGHT_FG = '#111820';
const DARK_FG = '#ECF1F7';

const blueprintLightTheme: ThemeRegistrationRaw = {
  name: 'blueprint-light',
  type: 'light',
  settings: [
    { settings: { foreground: LIGHT_FG, background: '#F3F5F8' } },
    {
      scope: ['comment', 'punctuation.definition.comment', 'string.comment'],
      settings: { foreground: '#4F5E70' },
    },
    {
      scope: [
        'keyword',
        'storage',
        'storage.type',
        'storage.modifier',
        'keyword.operator.expression',
        'keyword.operator.new',
        'keyword.control',
      ],
      settings: { foreground: '#6C2DC7' },
    },
    {
      scope: ['entity.name.function', 'support.function', 'meta.function-call entity.name.function'],
      settings: { foreground: '#0B5CAD' },
    },
    {
      scope: ['string', 'string.quoted', 'string.template', 'punctuation.definition.string'],
      settings: { foreground: '#9A3412' },
    },
    {
      scope: [
        'entity.name.type',
        'support.type',
        'support.class',
        'entity.name.class',
        'entity.name.interface',
        'entity.other.inherited-class',
      ],
      settings: { foreground: '#086668' },
    },
    {
      scope: ['constant.numeric', 'constant.language', 'constant.other', 'support.constant'],
      settings: { foreground: '#07624E' },
    },
    {
      scope: ['support.type.property-name.json', 'entity.name.tag'],
      settings: { foreground: '#0B5CAD' },
    },
    {
      scope: ['variable.parameter', 'variable.other.property'],
      settings: { foreground: '#1F2D3D' },
    },
  ],
};

const blueprintDarkTheme: ThemeRegistrationRaw = {
  name: 'blueprint-dark',
  type: 'dark',
  settings: [
    { settings: { foreground: DARK_FG, background: '#0E141A' } },
    {
      scope: ['comment', 'punctuation.definition.comment', 'string.comment'],
      settings: { foreground: '#8596AB' },
    },
    {
      scope: [
        'keyword',
        'storage',
        'storage.type',
        'storage.modifier',
        'keyword.operator.expression',
        'keyword.operator.new',
        'keyword.control',
      ],
      settings: { foreground: '#C792EA' },
    },
    {
      scope: ['entity.name.function', 'support.function', 'meta.function-call entity.name.function'],
      settings: { foreground: '#82AAFF' },
    },
    {
      scope: ['string', 'string.quoted', 'string.template', 'punctuation.definition.string'],
      settings: { foreground: '#E9A97E' },
    },
    {
      scope: [
        'entity.name.type',
        'support.type',
        'support.class',
        'entity.name.class',
        'entity.name.interface',
        'entity.other.inherited-class',
      ],
      settings: { foreground: '#76DED9' },
    },
    {
      scope: ['constant.numeric', 'constant.language', 'constant.other', 'support.constant'],
      settings: { foreground: '#6EE0B8' },
    },
    {
      scope: ['support.type.property-name.json', 'entity.name.tag'],
      settings: { foreground: '#82AAFF' },
    },
    {
      scope: ['variable.parameter', 'variable.other.property'],
      settings: { foreground: '#D5E0EC' },
    },
  ],
};

let singleton: HighlighterCore | undefined;

/**
 * Returns the shared zero-WASM, zero-Worker Shiki highlighter singleton
 * powered by the JavaScript regex engine.
 */
export function getCodeHighlighter(): HighlighterCore {
  if (!singleton) {
    singleton = createHighlighterCoreSync({
      themes: [blueprintLightTheme, blueprintDarkTheme],
      langs: [langTypescript, langTsx, langJson, langBash, langMarkdown],
      engine: createJavaScriptRegexEngine(),
    });
  }
  return singleton;
}

export function detectCodeLanguage(filePath: string): SupportedCodeLang {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.tsx') || lower.endsWith('.jsx')) return 'tsx';
  if (lower.endsWith('.ts') || lower.endsWith('.mts') || lower.endsWith('.cts') || lower.endsWith('.js') || lower.endsWith('.mjs')) {
    return 'typescript';
  }
  if (lower.endsWith('.json') || lower.endsWith('.jsonc')) return 'json';
  if (lower.endsWith('.sh') || lower.endsWith('.bash') || lower.endsWith('.zsh')) return 'bash';
  if (lower.endsWith('.md') || lower.endsWith('.mdx')) return 'markdown';
  return 'text';
}

export function normalizeLineEndings(code: string): string {
  return code.replace(/\r\n?/g, '\n');
}

/**
 * Tokenizes an entire source string in one pass so multi-line comments,
 * template strings, and grammar state remain intact across every line.
 */
export function tokenizeSourceLines(code: string, lang: SupportedCodeLang = 'typescript'): HighlightedLine[] {
  const normalized = normalizeLineEndings(code);
  const rawLines = normalized.split('\n');

  if (lang === 'text') {
    return rawLines.map((text, index) => ({
      lineNumber: index + 1,
      text,
      tokens: text ? [{ text, lightColor: LIGHT_FG, darkColor: DARK_FG }] : [],
    }));
  }

  try {
    const highlighter = getCodeHighlighter();
    const { tokens } = highlighter.codeToTokens(normalized, {
      lang,
      themes: {
        light: 'blueprint-light',
        dark: 'blueprint-dark',
      },
    });

    return rawLines.map((text, index) => {
      const lineTokens = tokens[index] ?? [];
      const mapped: HighlightedToken[] = lineTokens.map(token => ({
        text: token.content,
        lightColor: token.htmlStyle?.color ?? LIGHT_FG,
        darkColor: token.htmlStyle?.['--shiki-dark'] ?? DARK_FG,
        ...(token.fontStyle ? { fontStyle: token.fontStyle } : {}),
      }));
      return {
        lineNumber: index + 1,
        text,
        tokens: mapped,
      };
    });
  } catch {
    return rawLines.map((text, index) => ({
      lineNumber: index + 1,
      text,
      tokens: text ? [{ text, lightColor: LIGHT_FG, darkColor: DARK_FG }] : [],
    }));
  }
}

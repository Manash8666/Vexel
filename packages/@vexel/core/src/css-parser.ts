/**
 * Isomorphic CSS declaration parser & serializer (no DOM dependency).
 */

export function parseCssDeclarations(cssText: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cssText.trim()) return result;

  const chunks: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let parenDepth = 0;

  for (let i = 0; i < cssText.length; i += 1) {
    const ch = cssText[i];

    if (quote) {
      current += ch;
      if (ch === quote && cssText[i - 1] !== '\\') {
        quote = null;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }

    if (ch === '(') {
      parenDepth += 1;
      current += ch;
      continue;
    }

    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
      continue;
    }

    if (ch === ';' && parenDepth === 0) {
      if (current.trim()) chunks.push(current.trim());
      current = '';
      continue;
    }

    current += ch;
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  for (const chunk of chunks) {
    const colonIdx = chunk.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = chunk.slice(0, colonIdx).trim();
    const val = chunk.slice(colonIdx + 1).trim();
    if (prop && val) {
      result[prop] = val;
    }
  }

  return result;
}

export function stringifyCssDeclarations(styles: Record<string, string | undefined>): string {
  return Object.entries(styles)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== '')
    .map(([prop, val]) => `${prop.trim()}: ${val.trim()}`)
    .join('; ');
}

export function styleDeclarationsToReactStyle(styles: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [prop, val] of Object.entries(styles)) {
    if (prop.startsWith('--')) {
      out[prop] = val;
      continue;
    }
    const camel = prop.replace(/-([a-z])/g, (_m, letter: string) => letter.toUpperCase());
    out[camel] = val;
  }
  return out;
}

export function parseCssRule(rule: string): { selector: string; declarations: Record<string, string> } | null {
  const openBrace = rule.indexOf('{');
  const closeBrace = rule.lastIndexOf('}');
  if (openBrace <= 0 || closeBrace <= openBrace) {
    return null;
  }
  const selector = rule.slice(0, openBrace).trim();
  const body = rule.slice(openBrace + 1, closeBrace);
  return {
    selector,
    declarations: parseCssDeclarations(body),
  };
}

export function mergeClassNames(...inputs: Array<string | false | null | undefined>): string {
  const tokens: string[] = [];
  const seen = new Set<string>();
  for (const input of inputs) {
    if (!input) continue;
    for (const part of input.split(/\s+/)) {
      const trimmed = part.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      tokens.push(trimmed);
    }
  }
  return tokens.join(' ');
}

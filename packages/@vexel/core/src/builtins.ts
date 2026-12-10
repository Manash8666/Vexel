export type BuiltinCategory = 'math' | 'string' | 'logic' | 'collection' | 'format';

export interface BuiltinDescriptor {
  name: string;
  category: BuiltinCategory;
  description: string;
  signature: string;
  fn: (...args: unknown[]) => unknown;
}

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  return fallback;
}

function toText(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export function isTruthy(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0 && !Number.isNaN(val);
  if (typeof val === 'string') return val.length > 0 && val !== 'false' && val !== '0';
  if (Array.isArray(val)) return val.length > 0;
  if (val && typeof val === 'object') return Object.keys(val).length > 0;
  return Boolean(val);
}

const DESCRIPTORS: BuiltinDescriptor[] = [
  {
    name: 'ADD',
    category: 'math',
    signature: 'ADD(a, b, ...)',
    description: 'Sum two or more numbers.',
    fn: (...args) => args.reduce<number>((sum, item) => sum + toNumber(item), 0),
  },
  {
    name: 'SUBTRACT',
    category: 'math',
    signature: 'SUBTRACT(a, b)',
    description: 'Subtract the second number from the first.',
    fn: (a, b) => toNumber(a) - toNumber(b),
  },
  {
    name: 'MULTIPLY',
    category: 'math',
    signature: 'MULTIPLY(a, b, ...)',
    description: 'Multiply two or more numbers.',
    fn: (...args) => (args.length === 0 ? 0 : args.reduce<number>((prod, item) => prod * toNumber(item, 1), 1)),
  },
  {
    name: 'DIVIDE',
    category: 'math',
    signature: 'DIVIDE(a, b)',
    description: 'Divide a by b (returns 0 when dividing by 0).',
    fn: (a, b) => {
      const divisor = toNumber(b);
      return divisor === 0 ? 0 : toNumber(a) / divisor;
    },
  },
  {
    name: 'MOD',
    category: 'math',
    signature: 'MOD(a, b)',
    description: 'Remainder after division.',
    fn: (a, b) => {
      const divisor = toNumber(b);
      return divisor === 0 ? 0 : toNumber(a) % divisor;
    },
  },
  {
    name: 'ROUND',
    category: 'math',
    signature: 'ROUND(value, decimals?)',
    description: 'Round a number to optional decimal places.',
    fn: (value, decimals) => {
      const factor = 10 ** Math.max(0, Math.floor(toNumber(decimals, 0)));
      return Math.round(toNumber(value) * factor) / factor;
    },
  },
  {
    name: 'FLOOR',
    category: 'math',
    signature: 'FLOOR(value)',
    description: 'Round down to the nearest integer.',
    fn: (value) => Math.floor(toNumber(value)),
  },
  {
    name: 'CEIL',
    category: 'math',
    signature: 'CEIL(value)',
    description: 'Round up to the nearest integer.',
    fn: (value) => Math.ceil(toNumber(value)),
  },
  {
    name: 'ABS',
    category: 'math',
    signature: 'ABS(value)',
    description: 'Absolute numeric value.',
    fn: (value) => Math.abs(toNumber(value)),
  },
  {
    name: 'MIN',
    category: 'math',
    signature: 'MIN(a, b, ...)',
    description: 'Smallest number among arguments.',
    fn: (...args) => (args.length === 0 ? 0 : Math.min(...args.map((v) => toNumber(v)))),
  },
  {
    name: 'MAX',
    category: 'math',
    signature: 'MAX(a, b, ...)',
    description: 'Largest number among arguments.',
    fn: (...args) => (args.length === 0 ? 0 : Math.max(...args.map((v) => toNumber(v)))),
  },
  {
    name: 'CLAMP',
    category: 'math',
    signature: 'CLAMP(value, min, max)',
    description: 'Clamp value cleanly inside [min, max].',
    fn: (value, min, max) => Math.min(toNumber(max), Math.max(toNumber(min), toNumber(value))),
  },
  {
    name: 'CONCAT',
    category: 'string',
    signature: 'CONCAT(a, b, ...)',
    description: 'Concatenate values into one string.',
    fn: (...args) => args.map(toText).join(''),
  },
  {
    name: 'UPPERCASE',
    category: 'string',
    signature: 'UPPERCASE(text)',
    description: 'Convert string to uppercase.',
    fn: (text) => toText(text).toUpperCase(),
  },
  {
    name: 'LOWERCASE',
    category: 'string',
    signature: 'LOWERCASE(text)',
    description: 'Convert string to lowercase.',
    fn: (text) => toText(text).toLowerCase(),
  },
  {
    name: 'TRIM',
    category: 'string',
    signature: 'TRIM(text)',
    description: 'Remove leading and trailing whitespace.',
    fn: (text) => toText(text).trim(),
  },
  {
    name: 'REPLACE',
    category: 'string',
    signature: 'REPLACE(text, search, replacement)',
    description: 'Replace all occurrences of search with replacement.',
    fn: (text, search, replacement) => toText(text).split(toText(search)).join(toText(replacement)),
  },
  {
    name: 'SPLIT',
    category: 'string',
    signature: 'SPLIT(text, separator)',
    description: 'Split a string into an array.',
    fn: (text, sep) => toText(text).split(toText(sep)),
  },
  {
    name: 'CONTAINS',
    category: 'string',
    signature: 'CONTAINS(target, search)',
    description: 'Check if a string or array contains search.',
    fn: (target, search) => {
      if (Array.isArray(target)) return target.includes(search);
      return toText(target).toLowerCase().includes(toText(search).toLowerCase());
    },
  },
  {
    name: 'STARTS_WITH',
    category: 'string',
    signature: 'STARTS_WITH(text, prefix)',
    description: 'Check if text starts with prefix.',
    fn: (text, prefix) => toText(text).startsWith(toText(prefix)),
  },
  {
    name: 'ENDS_WITH',
    category: 'string',
    signature: 'ENDS_WITH(text, suffix)',
    description: 'Check if text ends with suffix.',
    fn: (text, suffix) => toText(text).endsWith(toText(suffix)),
  },
  {
    name: 'SLUGIFY',
    category: 'string',
    signature: 'SLUGIFY(text)',
    description: 'Convert text to URL-safe slug.',
    fn: (text) =>
      toText(text)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
  },
  {
    name: 'LENGTH',
    category: 'collection',
    signature: 'LENGTH(value)',
    description: 'Length of string, array, or object key count.',
    fn: (val) => {
      if (typeof val === 'string' || Array.isArray(val)) return val.length;
      if (val && typeof val === 'object') return Object.keys(val).length;
      return 0;
    },
  },
  {
    name: 'EQUALS',
    category: 'logic',
    signature: 'EQUALS(a, b)',
    description: 'Strict equality comparison.',
    fn: (a, b) => a === b,
  },
  {
    name: 'NOT_EQUALS',
    category: 'logic',
    signature: 'NOT_EQUALS(a, b)',
    description: 'Strict inequality comparison.',
    fn: (a, b) => a !== b,
  },
  {
    name: 'AND',
    category: 'logic',
    signature: 'AND(a, b, ...)',
    description: 'True when all inputs are truthy.',
    fn: (...args) => args.every(isTruthy),
  },
  {
    name: 'OR',
    category: 'logic',
    signature: 'OR(a, b, ...)',
    description: 'True when any input is truthy.',
    fn: (...args) => args.some(isTruthy),
  },
  {
    name: 'NOT',
    category: 'logic',
    signature: 'NOT(value)',
    description: 'Logical negation.',
    fn: (value) => !isTruthy(value),
  },
  {
    name: 'GT',
    category: 'logic',
    signature: 'GT(a, b)',
    description: 'True if a > b.',
    fn: (a, b) => toNumber(a) > toNumber(b),
  },
  {
    name: 'GTE',
    category: 'logic',
    signature: 'GTE(a, b)',
    description: 'True if a >= b.',
    fn: (a, b) => toNumber(a) >= toNumber(b),
  },
  {
    name: 'LT',
    category: 'logic',
    signature: 'LT(a, b)',
    description: 'True if a < b.',
    fn: (a, b) => toNumber(a) < toNumber(b),
  },
  {
    name: 'LTE',
    category: 'logic',
    signature: 'LTE(a, b)',
    description: 'True if a <= b.',
    fn: (a, b) => toNumber(a) <= toNumber(b),
  },
  {
    name: 'IF',
    category: 'logic',
    signature: 'IF(condition, truthyValue, falsyValue)',
    description: 'Return truthyValue if condition is truthy, otherwise falsyValue.',
    fn: (condition, truthyValue, falsyValue) => (isTruthy(condition) ? truthyValue : falsyValue),
  },
  {
    name: 'COALESCE',
    category: 'logic',
    signature: 'COALESCE(a, b, ...)',
    description: 'First non-null, non-undefined, non-empty string value.',
    fn: (...args) => args.find((item) => item !== null && item !== undefined && item !== ''),
  },
  {
    name: 'IS_EMPTY',
    category: 'logic',
    signature: 'IS_EMPTY(value)',
    description: 'True for null, undefined, empty strings, empty arrays, or empty objects.',
    fn: (val) => {
      if (val === null || val === undefined || val === '') return true;
      if (Array.isArray(val)) return val.length === 0;
      if (typeof val === 'object') return Object.keys(val).length === 0;
      return false;
    },
  },
  {
    name: 'JOIN',
    category: 'collection',
    signature: 'JOIN(list, separator?)',
    description: 'Join array items into a string.',
    fn: (list, separator = ', ') => (Array.isArray(list) ? list.map(toText).join(toText(separator)) : ''),
  },
  {
    name: 'FIRST',
    category: 'collection',
    signature: 'FIRST(list)',
    description: 'First element in an array.',
    fn: (list) => (Array.isArray(list) ? list[0] : undefined),
  },
  {
    name: 'LAST',
    category: 'collection',
    signature: 'LAST(list)',
    description: 'Last element in an array.',
    fn: (list) => (Array.isArray(list) && list.length > 0 ? list[list.length - 1] : undefined),
  },
  {
    name: 'AT',
    category: 'collection',
    signature: 'AT(list, index)',
    description: 'Element at index (supports negative indices).',
    fn: (list, index) => (Array.isArray(list) ? list.at(Math.trunc(toNumber(index))) : undefined),
  },
  {
    name: 'SLICE',
    category: 'collection',
    signature: 'SLICE(listOrString, start, end?)',
    description: 'Slice an array or string.',
    fn: (target, start, end) => {
      const s = Math.trunc(toNumber(start, 0));
      const e = end === undefined ? undefined : Math.trunc(toNumber(end));
      if (Array.isArray(target) || typeof target === 'string') {
        return target.slice(s, e);
      }
      return target;
    },
  },
  {
    name: 'GET',
    category: 'collection',
    signature: 'GET(object, path)',
    description: 'Safely read nested dot-separated property from an object.',
    fn: (obj, path) => {
      if (!obj || typeof obj !== 'object') return undefined;
      const parts = toText(path).split('.').filter(Boolean);
      let cursor: unknown = obj;
      for (const part of parts) {
        if (cursor === null || cursor === undefined || typeof cursor !== 'object') {
          return undefined;
        }
        cursor = (cursor as Record<string, unknown>)[part];
      }
      return cursor;
    },
  },
  {
    name: 'FORMAT_NUMBER',
    category: 'format',
    signature: 'FORMAT_NUMBER(value, locale?)',
    description: 'Format number using Intl.NumberFormat.',
    fn: (value, locale) => {
      const loc = typeof locale === 'string' && locale ? locale : 'en-US';
      return new Intl.NumberFormat(loc).format(toNumber(value));
    },
  },
  {
    name: 'FORMAT_CURRENCY',
    category: 'format',
    signature: 'FORMAT_CURRENCY(amount, currency?, locale?)',
    description: 'Format currency value.',
    fn: (amount, currency, locale) => {
      const cur = typeof currency === 'string' && currency ? currency : 'USD';
      const loc = typeof locale === 'string' && locale ? locale : 'en-US';
      return new Intl.NumberFormat(loc, { style: 'currency', currency: cur }).format(toNumber(amount));
    },
  },
];

export const BUILTIN_DESCRIPTORS: readonly BuiltinDescriptor[] = DESCRIPTORS;

export const BUILTIN_FUNCTIONS: Record<string, (...args: unknown[]) => unknown> = Object.fromEntries(
  DESCRIPTORS.map((item) => [item.name, item.fn]),
);

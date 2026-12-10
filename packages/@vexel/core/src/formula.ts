import { BUILTIN_FUNCTIONS, isTruthy } from './builtins';

export type FormulaPrimitive = string | number | boolean | null;

export interface FormulaArgument {
  name?: string;
  formula: Formula;
}

export interface ValueOperation {
  type: 'value';
  value: FormulaPrimitive | Record<string, unknown> | unknown[];
}

export interface PathOperation {
  type: 'path';
  path: string[];
  root?: 'variables' | 'item' | 'url' | 'auth' | 'event' | 'env';
}

export interface FunctionOperation {
  type: 'function';
  name: string;
  arguments: FormulaArgument[];
}

export interface LogicOperation {
  type: 'and' | 'or';
  arguments: Array<{ formula: Formula }>;
}

export interface SwitchOperation {
  type: 'switch';
  cases: Array<{
    condition: Formula;
    formula: Formula;
  }>;
  default: Formula;
}

export interface ObjectOperation {
  type: 'object';
  arguments: Array<{
    name: string;
    formula: Formula;
  }>;
}

export interface ArrayOperation {
  type: 'array';
  arguments: Array<{
    formula: Formula;
  }>;
}

export interface ApplyOperation {
  type: 'apply';
  name: string;
  arguments: FormulaArgument[];
}

export type Formula =
  | ValueOperation
  | PathOperation
  | FunctionOperation
  | LogicOperation
  | SwitchOperation
  | ObjectOperation
  | ArrayOperation
  | ApplyOperation;

export interface CustomFormulaDefinition {
  name: string;
  arguments: string[];
  formula: Formula;
}

export interface FormulaContext {
  variables?: Record<string, unknown>;
  item?: unknown;
  index?: number;
  url?: {
    path?: string;
    query?: Record<string, string>;
    params?: Record<string, string>;
  };
  auth?: {
    authenticated: boolean;
    user?: Record<string, unknown> | null;
  };
  event?: unknown;
  env?: Record<string, string | undefined>;
  formulas?: Record<string, CustomFormulaDefinition>;
  builtins?: Record<string, (...args: unknown[]) => unknown>;
  depth?: number;
}

const MAX_FORMULA_DEPTH = 32;

function resolvePathSegments(rootValue: unknown, segments: string[]): unknown {
  let cursor: unknown = rootValue;
  for (const key of segments) {
    if (cursor === null || cursor === undefined) {
      return undefined;
    }
    if (Array.isArray(cursor)) {
      const idx = Number(key);
      cursor = Number.isInteger(idx) ? cursor[idx] : undefined;
      continue;
    }
    if (typeof cursor === 'object') {
      cursor = (cursor as Record<string, unknown>)[key];
      continue;
    }
    return undefined;
  }
  return cursor;
}

function evaluatePath(op: PathOperation, ctx: FormulaContext): unknown {
  const [first, ...rest] = op.path;
  if (op.root) {
    const rootMap: Record<NonNullable<PathOperation['root']>, unknown> = {
      variables: ctx.variables ?? {},
      item: ctx.item,
      url: ctx.url ?? {},
      auth: ctx.auth ?? { authenticated: false, user: null },
      event: ctx.event,
      env: ctx.env ?? {},
    };
    return resolvePathSegments(rootMap[op.root], op.path);
  }

  switch (first) {
    case 'variables':
    case 'Variables':
      return resolvePathSegments(ctx.variables ?? {}, rest);
    case 'item':
    case 'ListItem':
      return rest.length === 0 ? ctx.item : resolvePathSegments(ctx.item, rest);
    case 'index':
      return ctx.index;
    case 'url':
    case 'URL parameters':
      return resolvePathSegments(ctx.url ?? {}, rest);
    case 'auth':
      return resolvePathSegments(ctx.auth ?? { authenticated: false, user: null }, rest);
    case 'event':
    case 'Event':
      return rest.length === 0 ? ctx.event : resolvePathSegments(ctx.event, rest);
    default: {
      // Allow direct lookup on variables first, then fallback to item fields.
      const fromVariables = resolvePathSegments(ctx.variables ?? {}, op.path);
      if (fromVariables !== undefined) {
        return fromVariables;
      }
      return resolvePathSegments(ctx.item, op.path);
    }
  }
}

/**
 * Evaluate a typed Formula AST node against reactive Studio/runtime context.
 */
export function evaluateFormula(formula: Formula | undefined, ctx: FormulaContext = {}): unknown {
  if (!formula) {
    return undefined;
  }

  const depth = ctx.depth ?? 0;
  if (depth > MAX_FORMULA_DEPTH) {
    throw new Error('Maximum formula evaluation depth exceeded');
  }

  const nextCtx: FormulaContext = { ...ctx, depth: depth + 1 };

  switch (formula.type) {
    case 'value':
      return formula.value;

    case 'path':
      return evaluatePath(formula, nextCtx);

    case 'and': {
      for (const arg of formula.arguments) {
        if (!isTruthy(evaluateFormula(arg.formula, nextCtx))) {
          return false;
        }
      }
      return true;
    }

    case 'or': {
      for (const arg of formula.arguments) {
        if (isTruthy(evaluateFormula(arg.formula, nextCtx))) {
          return true;
        }
      }
      return false;
    }

    case 'switch': {
      for (const branch of formula.cases) {
        if (isTruthy(evaluateFormula(branch.condition, nextCtx))) {
          return evaluateFormula(branch.formula, nextCtx);
        }
      }
      return evaluateFormula(formula.default, nextCtx);
    }

    case 'array':
      return formula.arguments.map((arg) => evaluateFormula(arg.formula, nextCtx));

    case 'object': {
      const result: Record<string, unknown> = {};
      for (const entry of formula.arguments) {
        result[entry.name] = evaluateFormula(entry.formula, nextCtx);
      }
      return result;
    }

    case 'function': {
      const normalized = formula.name.trim().toUpperCase();
      const fn =
        ctx.builtins?.[formula.name] ??
        ctx.builtins?.[normalized] ??
        BUILTIN_FUNCTIONS[formula.name] ??
        BUILTIN_FUNCTIONS[normalized];

      if (!fn) {
        throw new Error(`Unknown VEXEL formula function: ${formula.name}`);
      }

      const evaluatedArgs = formula.arguments.map((arg) => evaluateFormula(arg.formula, nextCtx));
      return fn(...evaluatedArgs);
    }

    case 'apply': {
      const custom = ctx.formulas?.[formula.name];
      if (!custom) {
        throw new Error(`Unknown project formula: ${formula.name}`);
      }

      const scopedArgs: Record<string, unknown> = {};
      formula.arguments.forEach((arg, idx) => {
        const paramName = arg.name ?? custom.arguments[idx] ?? `arg${idx}`;
        scopedArgs[paramName] = evaluateFormula(arg.formula, nextCtx);
      });

      return evaluateFormula(custom.formula, {
        ...nextCtx,
        variables: {
          ...(nextCtx.variables ?? {}),
          ...scopedArgs,
        },
      });
    }
  }
}

export function evaluateBooleanFormula(formula: Formula | undefined, ctx: FormulaContext = {}): boolean {
  if (!formula) {
    return true;
  }
  return isTruthy(evaluateFormula(formula, ctx));
}

type TokenKind = 'number' | 'string' | 'boolean' | 'null' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma' | 'dot';

interface Token {
  kind: TokenKind;
  value: string;
}

function tokenizeExpression(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let buf = '';
      while (i < input.length && input[i] !== quote) {
        if (input[i] === '\\' && i + 1 < input.length) {
          i += 1;
        }
        buf += input[i];
        i += 1;
      }
      i += 1;
      tokens.push({ kind: 'string', value: buf });
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(input[i + 1] ?? '') && (tokens.length === 0 || tokens[tokens.length - 1].kind === 'op' || tokens[tokens.length - 1].kind === 'lparen' || tokens[tokens.length - 1].kind === 'comma'))) {
      let num = ch;
      i += 1;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        num += input[i];
        i += 1;
      }
      tokens.push({ kind: 'number', value: num });
      continue;
    }

    const twoChar = input.slice(i, i + 2);
    const threeChar = input.slice(i, i + 3);
    if (threeChar === '===' || threeChar === '!==') {
      tokens.push({ kind: 'op', value: threeChar.slice(0, 2) });
      i += 3;
      continue;
    }
    if (['==', '!=', '>=', '<=', '&&', '||'].includes(twoChar)) {
      tokens.push({ kind: 'op', value: twoChar });
      i += 2;
      continue;
    }
    if (['+', '-', '*', '/', '%', '>', '<', '!'].includes(ch)) {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen', value: '(' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen', value: ')' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ kind: 'comma', value: ',' });
      i += 1;
      continue;
    }
    if (ch === '.') {
      tokens.push({ kind: 'dot', value: '.' });
      i += 1;
      continue;
    }
    if (/[a-zA-Z_$]/.test(ch)) {
      let ident = ch;
      i += 1;
      while (i < input.length && /[a-zA-Z0-9_$]/.test(input[i])) {
        ident += input[i];
        i += 1;
      }
      if (ident === 'true' || ident === 'false') {
        tokens.push({ kind: 'boolean', value: ident });
      } else if (ident === 'null') {
        tokens.push({ kind: 'null', value: ident });
      } else {
        tokens.push({ kind: 'ident', value: ident });
      }
      continue;
    }

    throw new Error(`Unexpected token in VEXEL expression at position ${i}: "${ch}"`);
  }

  return tokens;
}

class ExpressionParser {
  private pos = 0;
  private readonly tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    const tok = this.tokens[this.pos];
    this.pos += 1;
    return tok;
  }

  parse(): Formula {
    if (this.tokens.length === 0) {
      return { type: 'value', value: '' };
    }
    return this.parseOr();
  }

  private parseOr(): Formula {
    let left = this.parseAnd();
    while (this.peek()?.kind === 'op' && this.peek()?.value === '||') {
      this.consume();
      const right = this.parseAnd();
      left = { type: 'or', arguments: [{ formula: left }, { formula: right }] };
    }
    return left;
  }

  private parseAnd(): Formula {
    let left = this.parseEquality();
    while (this.peek()?.kind === 'op' && this.peek()?.value === '&&') {
      this.consume();
      const right = this.parseEquality();
      left = { type: 'and', arguments: [{ formula: left }, { formula: right }] };
    }
    return left;
  }

  private parseEquality(): Formula {
    let left = this.parseComparison();
    while (this.peek()?.kind === 'op' && (this.peek()?.value === '==' || this.peek()?.value === '!=')) {
      const op = this.consume().value;
      const right = this.parseComparison();
      left = {
        type: 'function',
        name: op === '==' ? 'EQUALS' : 'NOT_EQUALS',
        arguments: [{ formula: left }, { formula: right }],
      };
    }
    return left;
  }

  private parseComparison(): Formula {
    let left = this.parseAdditive();
    while (this.peek()?.kind === 'op' && ['>', '>=', '<', '<='].includes(this.peek()?.value ?? '')) {
      const op = this.consume().value;
      const right = this.parseAdditive();
      const map: Record<string, string> = { '>': 'GT', '>=': 'GTE', '<': 'LT', '<=': 'LTE' };
      left = {
        type: 'function',
        name: map[op],
        arguments: [{ formula: left }, { formula: right }],
      };
    }
    return left;
  }

  private parseAdditive(): Formula {
    let left = this.parseMultiplicative();
    while (this.peek()?.kind === 'op' && (this.peek()?.value === '+' || this.peek()?.value === '-')) {
      const op = this.consume().value;
      const right = this.parseMultiplicative();
      left = {
        type: 'function',
        name: op === '+' ? 'ADD' : 'SUBTRACT',
        arguments: [{ formula: left }, { formula: right }],
      };
    }
    return left;
  }

  private parseMultiplicative(): Formula {
    let left = this.parseUnary();
    while (this.peek()?.kind === 'op' && ['*', '/', '%'].includes(this.peek()?.value ?? '')) {
      const op = this.consume().value;
      const right = this.parseUnary();
      const fnName = op === '*' ? 'MULTIPLY' : op === '/' ? 'DIVIDE' : 'MOD';
      left = {
        type: 'function',
        name: fnName,
        arguments: [{ formula: left }, { formula: right }],
      };
    }
    return left;
  }

  private parseUnary(): Formula {
    if (this.peek()?.kind === 'op' && this.peek()?.value === '!') {
      this.consume();
      return {
        type: 'function',
        name: 'NOT',
        arguments: [{ formula: this.parseUnary() }],
      };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Formula {
    const tok = this.peek();
    if (!tok) {
      throw new Error('Unexpected end of expression');
    }

    if (tok.kind === 'number') {
      this.consume();
      return { type: 'value', value: Number(tok.value) };
    }
    if (tok.kind === 'string') {
      this.consume();
      return { type: 'value', value: tok.value };
    }
    if (tok.kind === 'boolean') {
      this.consume();
      return { type: 'value', value: tok.value === 'true' };
    }
    if (tok.kind === 'null') {
      this.consume();
      return { type: 'value', value: null };
    }
    if (tok.kind === 'lparen') {
      this.consume();
      const inner = this.parseOr();
      if (this.peek()?.kind === 'rparen') {
        this.consume();
      }
      return inner;
    }
    if (tok.kind === 'ident') {
      this.consume();
      if (this.peek()?.kind === 'lparen') {
        this.consume();
        const args: FormulaArgument[] = [];
        while (this.peek() && this.peek()?.kind !== 'rparen') {
          args.push({ formula: this.parseOr() });
          if (this.peek()?.kind === 'comma') {
            this.consume();
          } else {
            break;
          }
        }
        if (this.peek()?.kind === 'rparen') {
          this.consume();
        }
        const upper = tok.value.toUpperCase();
        const isBuiltin = upper in BUILTIN_FUNCTIONS || tok.value in BUILTIN_FUNCTIONS;
        return {
          type: isBuiltin ? 'function' : 'apply',
          name: isBuiltin ? upper : tok.value,
          arguments: args,
        };
      }

      const pathSegments = [tok.value];
      while (this.peek()?.kind === 'dot') {
        this.consume();
        const next = this.peek();
        if (!next) break;
        this.consume();
        pathSegments.push(next.value);
      }
      return { type: 'path', path: pathSegments };
    }

    throw new Error(`Unexpected token "${tok.value}"`);
  }
}

/**
 * Compile a human-authored expression (e.g. `variables.count > 0 && auth.authenticated`) into a Formula AST.
 */
export function parseExpressionToFormula(expression: string): Formula {
  const tokens = tokenizeExpression(expression.trim());
  return new ExpressionParser(tokens).parse();
}

/**
 * Interpolate `{{ ... }}` template expressions safely without eval.
 */
export function parseTemplateFormula(template: string, ctx: FormulaContext = {}): string {
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, rawExpr: string) => {
    try {
      const ast = parseExpressionToFormula(rawExpr);
      const val = evaluateFormula(ast, ctx);
      if (val === undefined || val === null) return '';
      return typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean'
        ? String(val)
        : JSON.stringify(val);
    } catch {
      return '';
    }
  });
}

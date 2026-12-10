import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  batch,
  createComputed,
  createEffect,
  createSignal,
  evaluateBooleanFormula,
  evaluateFormula,
  executeActions,
  parseCssDeclarations,
  parseCssRule,
  parseExpressionToFormula,
  parseTemplateFormula,
  stringifyCssDeclarations,
  styleDeclarationsToReactStyle,
} from './index';

describe('@vexel/core signals', () => {
  it('propagates updates cleanly through computed signals and effects', () => {
    const price = createSignal(25);
    const qty = createSignal(2);
    const total = createComputed(() => price.get() * qty.get());

    const observed: number[] = [];
    const dispose = createEffect(() => {
      observed.push(total.get());
    });

    assert.equal(total.get(), 50);
    batch(() => {
      price.set(40);
      qty.set(3);
    });
    assert.equal(total.get(), 120);
    assert.deepEqual(observed[0], 50);
    assert.equal(observed[observed.length - 1], 120);
    dispose();
  });
});

describe('@vexel/core formula evaluator', () => {
  it('evaluates nested AST and parses expressions without eval', () => {
    const ast = parseExpressionToFormula('variables.seats * 20 >= 100 && auth.authenticated');
    assert.equal(
      evaluateBooleanFormula(ast, {
        variables: { seats: 5 },
        auth: { authenticated: true },
      }),
      true,
    );
    assert.equal(
      evaluateBooleanFormula(ast, {
        variables: { seats: 4 },
        auth: { authenticated: true },
      }),
      false,
    );
  });

  it('evaluates custom project apply formulas and templates', () => {
    const val = evaluateFormula(
      {
        type: 'apply',
        name: 'discountedTotal',
        arguments: [{ name: 'amount', formula: { type: 'value', value: 200 } }],
      },
      {
        formulas: {
          discountedTotal: {
            name: 'discountedTotal',
            arguments: ['amount'],
            formula: {
              type: 'function',
              name: 'MULTIPLY',
              arguments: [
                { formula: { type: 'path', path: ['amount'] } },
                { formula: { type: 'value', value: 0.85 } },
              ],
            },
          },
        },
      },
    );
    assert.equal(val, 170);

    const rendered = parseTemplateFormula('Hello {{ UPPERCASE(variables.name) }} ({{ ADD(1, 2) }})', {
      variables: { name: 'vexel' },
    });
    assert.equal(rendered, 'Hello VEXEL (3)');
  });
});

describe('@vexel/core actions & CSS parser', () => {
  it('executes switch + set-variable actions sequentially', async () => {
    const store: Record<string, unknown> = { count: 1 };
    const result = await executeActions(
      [
        {
          type: 'switch',
          cases: [
            {
              condition: parseExpressionToFormula('variables.count == 1'),
              actions: [
                {
                  type: 'set-variable',
                  name: 'tier',
                  formula: { type: 'value', value: 'studio' },
                },
              ],
            },
          ],
        },
      ],
      {
        formulaContext: { variables: store },
        setVariable: (name, value) => {
          store[name] = value;
        },
      },
    );
    assert.equal(result.completed, true);
    assert.equal(store.tier, 'studio');
  });

  it('parses CSS declarations with url(...) and converts to React styles', () => {
    const parsed = parseCssDeclarations('background-image: url("https://cdn.vexel.dev/a;b.png"); border-radius: 12px; --accent: #38bdf8');
    assert.equal(parsed['background-image'], 'url("https://cdn.vexel.dev/a;b.png")');
    assert.equal(parsed['border-radius'], '12px');
    assert.equal(parsed['--accent'], '#38bdf8');

    const reactStyle = styleDeclarationsToReactStyle(parsed);
    assert.equal(reactStyle.borderRadius, '12px');
    assert.equal(reactStyle['--accent'], '#38bdf8');

    const rule = parseCssRule('.hero { padding: 24px; gap: 16px; }');
    assert.equal(rule?.selector, '.hero');
    assert.equal(rule?.declarations.padding, '24px');
    assert.equal(stringifyCssDeclarations({ padding: '24px', margin: undefined }), 'padding: 24px');
  });
});

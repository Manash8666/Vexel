import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { auditPageAccessibilityAndSeo } from '@vexel/editor';
import { layersToReactComponent } from './react-export';
import {
  applyClientFieldUpdateToLayer,
  evaluateVexelTemplate,
  layerToClientEditableNode,
  layersToAuditNodes,
} from './studio-adapters';
import type { Layer } from '@/types';

const SAMPLE_LAYERS: Layer[] = [
  {
    id: 'hero-sec',
    name: 'section',
    classes: 'bg-zinc-950 py-20 px-6',
    children: [
      {
        id: 'hero-h1',
        name: 'heading',
        classes: 'text-4xl font-semibold text-white',
        settings: { tag: 'h1' },
        variables: {
          text: { type: 'dynamic_text', data: { content: 'Build Faster' } },
        },
      },
      {
        id: 'hero-img',
        name: 'image',
        classes: 'rounded-xl',
        variables: {
          image: {
            src: { type: 'asset', data: { asset_id: 'asset-hero' } },
            alt: { type: 'dynamic_text', data: { content: 'VEXEL Workspace' } },
          },
        },
      },
    ],
  },
];

describe('VEXEL Phase 3 React export & studio adapters', () => {
  it('exports valid React + Tailwind TSX markup with resolved image URLs', () => {
    const jsx = layersToReactComponent(SAMPLE_LAYERS, { 'asset-hero': '/media/hero.webp' }, 'HeroSection');
    assert.ok(jsx.includes('export function HeroSection(): ReactElement'));
    assert.ok(jsx.includes('className="bg-zinc-950 py-20 px-6"'));
    assert.ok(jsx.includes('<h1 className="text-4xl font-semibold text-white">Build Faster</h1>'));
    assert.ok(jsx.includes('src="/media/hero.webp"'));
    assert.ok(jsx.includes('alt="VEXEL Workspace"'));
  });

  it('audits WCAG & SEO heading hierarchy and catches missing alt / missing h1 / skips', () => {
    const cleanAudit = auditPageAccessibilityAndSeo(
      layersToAuditNodes([
        {
          id: 'main-wrap',
          name: 'div',
          classes: '',
          settings: { tag: 'main' },
          children: SAMPLE_LAYERS,
        },
      ]),
    );
    assert.equal(cleanAudit.errorCount, 0);
    assert.equal(cleanAudit.score, 100);

    const brokenAudit = auditPageAccessibilityAndSeo(
      layersToAuditNodes([
        {
          id: 'bad-h3',
          name: 'heading',
          classes: '',
          settings: { tag: 'h3' },
          variables: { text: { type: 'dynamic_text', data: { content: 'Subheading' } } },
        },
        {
          id: 'bad-img',
          name: 'image',
          classes: '',
        },
      ]),
    );
    assert.ok(brokenAudit.issues.some((i) => i.ruleId === 'seo-missing-h1'));
    assert.ok(brokenAudit.issues.some((i) => i.ruleId === 'wcag-missing-alt'));
  });

  it('adapts layers to schema-locked Client Mode and applies updates cleanly', () => {
    const heading = SAMPLE_LAYERS[0].children![0];
    const node = layerToClientEditableNode(heading);
    assert.ok(node);
    assert.equal(node.values.text, 'Build Faster');
    const patch = applyClientFieldUpdateToLayer(heading, 'text', 'Ship Today');
    assert.equal(
      patch.variables?.text?.type === 'dynamic_text' ? patch.variables.text.data.content : '',
      'Ship Today',
    );
  });

  it('evaluates @vexel/core reactive template expressions without eval', () => {
    const result = evaluateVexelTemplate('Welcome {{ UPPERCASE(variables.plan) }} · {{ ADD(2, 3) }}', {
      plan: 'studio',
    });
    assert.equal(result, 'Welcome STUDIO · 5');
  });
});

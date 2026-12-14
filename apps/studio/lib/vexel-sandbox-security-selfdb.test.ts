import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { scanLayersForSecurity, sanitizeHtmlPayload } from '@vexel/editor';
import { createSandboxInitialData, SANDBOX_PAGE_HOME_ID } from './sandbox-data';
import { buildAutoSanitizeLayerPatch, layersToSecurityNodes } from './studio-adapters';
import { inspectRequestForZeroDayVectors } from './zero-day-shield';
import { checkSelfDbHealth, SelfDbClient } from './selfdb-client';
import type { Layer } from '@/types';

describe('VEXEL Sandbox Mode, Zero-Day Shield & SelfDB Adapter', () => {
  it('builds valid initial Sandbox pages, drafts, locales, and clean security posture', () => {
    const data = createSandboxInitialData();
    assert.equal(data.pages.length, 2);
    assert.equal(data.pages[0].id, SANDBOX_PAGE_HOME_ID);
    assert.equal(data.drafts.length, 2);
    assert.equal(data.locales.find((l) => l.is_default)?.code, 'en');

    const homeLayers = data.drafts[0].layers;
    const report = scanLayersForSecurity(layersToSecurityNodes(homeLayers));
    assert.equal(report.criticalCount, 0);
    assert.equal(report.score, 100);
  });

  it('detects XSS embeds, prototype pollution attrs, and tabnabbing, and builds auto-sanitize patches', () => {
    const vulnerableLayers: Layer[] = [
      {
        id: 'embed-xss',
        name: 'htmlEmbed',
        classes: '',
        settings: {
          htmlEmbed: {
            code: '<div>Hello</div><script>alert(1)</script><img src="x" onerror="steal()" />',
          },
          customAttributes: JSON.parse('{"onclick":"alert(1)","__proto__":"pollute"}') as Record<string, string>,
        },
      },
      {
        id: 'ext-link',
        name: 'button',
        classes: '',
        settings: { tag: 'a' },
        variables: {
          link: {
            type: 'url',
            url: { type: 'dynamic_text', data: { content: 'https://example.com' } },
            target: '_blank',
          },
        },
      },
    ];

    const report = scanLayersForSecurity(layersToSecurityNodes(vulnerableLayers));
    assert.ok(report.criticalCount >= 2);
    assert.ok(report.issues.some((i) => i.ruleId === 'sec-script-injection'));
    assert.ok(report.issues.some((i) => i.ruleId === 'sec-inline-event-handler'));
    assert.ok(report.issues.some((i) => i.ruleId === 'sec-prototype-pollution'));
    assert.ok(report.issues.some((i) => i.ruleId === 'sec-tabnabbing'));

    const scriptFinding = report.issues.find((i) => i.ruleId === 'sec-script-injection');
    assert.ok(scriptFinding);
    const patch = buildAutoSanitizeLayerPatch(vulnerableLayers[0], scriptFinding);
    assert.ok(patch?.settings?.htmlEmbed?.code);
    assert.equal(patch.settings.htmlEmbed.code.includes('<script'), false);
    assert.equal(sanitizeHtmlPayload('<a href="javascript:alert(1)">bad</a>'), '<a href="#">bad</a>');

    const tabFinding = report.issues.find((i) => i.ruleId === 'sec-tabnabbing');
    assert.ok(tabFinding);
    const linkPatch = buildAutoSanitizeLayerPatch(vulnerableLayers[1], tabFinding);
    assert.equal(linkPatch?.variables?.link?.rel, 'noopener noreferrer');
  });

  it('blocks zero-day WAF probes while permitting normal studio sandbox requests', () => {
    const safeReq = new NextRequest('https://vexel-peach.vercel.app/vexel?sandbox=1');
    assert.equal(inspectRequestForZeroDayVectors(safeReq).blocked, false);

    const ssrfReq = new NextRequest('https://vexel-peach.vercel.app/?target=http://169.254.169.254/latest/meta-data/');
    assert.equal(inspectRequestForZeroDayVectors(ssrfReq).ruleId, 'waf-ssrf-probe');

    const traversalReq = new NextRequest('https://vexel-peach.vercel.app/api/%252e%252e/etc/passwd');
    assert.equal(inspectRequestForZeroDayVectors(traversalReq).ruleId, 'waf-path-traversal');

    const traversalQueryReq = new NextRequest('https://vexel-peach.vercel.app/?file=../../etc/passwd');
    assert.equal(inspectRequestForZeroDayVectors(traversalQueryReq).ruleId, 'waf-path-traversal');

    const protoReq = new NextRequest('https://vexel-peach.vercel.app/?__proto__=admin');
    assert.equal(inspectRequestForZeroDayVectors(protoReq).ruleId, 'waf-prototype-pollution');

    const sqliReq = new NextRequest('https://vexel-peach.vercel.app/?q=1%20UNION%20SELECT%20password%20FROM%20users');
    assert.equal(inspectRequestForZeroDayVectors(sqliReq).ruleId, 'waf-sqli-probe');
  });

  it('formats SelfDB health checks and authenticated REST table queries accurately', async () => {
    const calls: Array<{ url: string; headers: Headers }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), headers: new Headers(init?.headers) });
      return new Response(JSON.stringify({ status: 'ok', service: 'selfdb' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const health = await checkSelfDbHealth(
      { url: 'http://localhost:8000/', apiKey: 'selfdb_test_key' },
      mockFetch,
    );
    assert.equal(health.ok, true);
    assert.equal(calls[0].url, 'http://localhost:8000/health');
    assert.equal(calls[0].headers.get('X-API-Key'), 'selfdb_test_key');

    const client = new SelfDbClient({ url: 'http://localhost:8000', apiKey: 'selfdb_test_key' }, mockFetch);
    await client.queryTableData('pages', { limit: 10 }, 'jwt-token-123');
    assert.equal(calls[1].url, 'http://localhost:8000/api/v1/tables/pages/data?limit=10');
    assert.equal(calls[1].headers.get('Authorization'), 'Bearer jwt-token-123');
    assert.equal(calls[1].headers.get('X-API-Key'), 'selfdb_test_key');
  });
});

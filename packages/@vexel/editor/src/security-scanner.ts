export type SecuritySeverity = 'critical' | 'high' | 'medium';

export interface SecurityLayerNode {
  id: string;
  name?: string;
  tag: string;
  text?: string;
  html?: string;
  href?: string;
  target?: string;
  rel?: string;
  src?: string;
  action?: string;
  customAttributes?: Record<string, string>;
  hidden?: boolean;
  children?: SecurityLayerNode[];
}

export interface SecurityFinding {
  id: string;
  nodeId: string;
  ruleId:
    | 'sec-script-injection'
    | 'sec-inline-event-handler'
    | 'sec-prototype-pollution'
    | 'sec-dom-sink'
    | 'sec-untrusted-embed'
    | 'sec-tabnabbing'
    | 'sec-insecure-form-action';
  cweRef: string;
  severity: SecuritySeverity;
  title: string;
  detail: string;
  remediation: string;
  autoFixable: boolean;
}

export interface SecurityScanReport {
  score: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  scannedNodes: number;
  issues: SecurityFinding[];
}

const SCRIPT_TAG_RE = /<script\b[^>]*>[\s\S]*?<\/script>|<script\b[^>]*>/i;
const INLINE_HANDLER_ATTR_RE = /^on[a-z]+$/i;
const INLINE_HANDLER_HTML_RE = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i;
const DANGEROUS_URI_RE = /^\s*(javascript|vbscript|data:text\/html):/i;
const PROTOTYPE_POLLUTION_RE = /(__proto__|constructor\s*\.\s*prototype|constructor\s*\[\s*['"]prototype['"]\s*\])/i;
const DANGEROUS_SINK_RE = /\b(eval|Function|document\.write)\s*\(|\.(innerHTML|outerHTML)\s*=/i;
const INSECURE_HTTP_RE = /^http:\/\/(?!localhost\b|127\.0\.0\.1\b)/i;

/**
 * Strip common zero-day XSS and injection payloads from raw HTML embed fragments.
 */
export function sanitizeHtmlPayload(rawHtml: string): string {
  return rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(javascript|vbscript|data:text\/html):[^"']*\2/gi, '$1="#"');
}

/**
 * Scan VEXEL Studio layer trees for zero-day web attack surfaces, DOM XSS sinks,
 * prototype pollution gadgets, tabnabbing, and unhardened embeds.
 */
export function scanLayersForSecurity(roots: SecurityLayerNode[]): SecurityScanReport {
  const issues: SecurityFinding[] = [];
  let scannedNodes = 0;

  const walk = (nodes: SecurityLayerNode[]): void => {
    for (const node of nodes) {
      scannedNodes += 1;
      const label = node.name || node.tag;
      const attrs = node.customAttributes ?? {};
      const html = node.html ?? '';

      if (html && (SCRIPT_TAG_RE.test(html) || /javascript:/i.test(html))) {
        issues.push({
          id: `${node.id}-script-embed`,
          nodeId: node.id,
          ruleId: 'sec-script-injection',
          cweRef: 'CWE-79',
          severity: 'critical',
          title: 'Executable script or javascript: URI in embed',
          detail: `${label} contains an inline <script> block or executable URI scheme.`,
          remediation: 'Remove raw <script> blocks or auto-sanitize to prevent stored XSS.',
          autoFixable: true,
        });
      }

      if (html && INLINE_HANDLER_HTML_RE.test(html)) {
        issues.push({
          id: `${node.id}-html-on-handler`,
          nodeId: node.id,
          ruleId: 'sec-inline-event-handler',
          cweRef: 'CWE-79',
          severity: 'critical',
          title: 'Inline DOM event handler in HTML fragment',
          detail: `${label} embeds inline on* attribute code that bypasses CSP script isolation.`,
          remediation: 'Auto-sanitize HTML or replace inline handlers with VEXEL interactions.',
          autoFixable: true,
        });
      }

      for (const [attrName, attrValue] of Object.entries(attrs)) {
        if (INLINE_HANDLER_ATTR_RE.test(attrName)) {
          issues.push({
            id: `${node.id}-attr-${attrName}`,
            nodeId: node.id,
            ruleId: 'sec-inline-event-handler',
            cweRef: 'CWE-79',
            severity: 'critical',
            title: `Dangerous inline event attribute "${attrName}"`,
            detail: `${label} attaches custom attribute ${attrName}, creating an XSS injection surface.`,
            remediation: `Strip ${attrName} via Auto-Sanitize and attach events through Interactions.`,
            autoFixable: true,
          });
        }

        if (PROTOTYPE_POLLUTION_RE.test(attrName) || PROTOTYPE_POLLUTION_RE.test(attrValue)) {
          issues.push({
            id: `${node.id}-proto-${attrName}`,
            nodeId: node.id,
            ruleId: 'sec-prototype-pollution',
            cweRef: 'CWE-1321',
            severity: 'high',
            title: 'Prototype pollution key/gadget pattern',
            detail: `${label} references __proto__ or constructor.prototype inside "${attrName}".`,
            remediation: 'Remove prototype-chain property keys from custom attributes.',
            autoFixable: true,
          });
        }
      }

      if ((node.href && DANGEROUS_URI_RE.test(node.href)) || (node.src && DANGEROUS_URI_RE.test(node.src))) {
        issues.push({
          id: `${node.id}-dangerous-uri`,
          nodeId: node.id,
          ruleId: 'sec-script-injection',
          cweRef: 'CWE-79',
          severity: 'critical',
          title: 'Unsafe executable URI scheme in link or media source',
          detail: `${label} points to a javascript:, vbscript:, or data:text/html URL.`,
          remediation: 'Replace with an https:// or relative path target.',
          autoFixable: true,
        });
      }

      if (html && DANGEROUS_SINK_RE.test(html)) {
        issues.push({
          id: `${node.id}-dom-sink`,
          nodeId: node.id,
          ruleId: 'sec-dom-sink',
          cweRef: 'CWE-95',
          severity: 'high',
          title: 'Dynamic code evaluation or DOM sink detected',
          detail: `${label} contains eval(), new Function(), document.write(), or innerHTML mutation.`,
          remediation: 'Replace dynamic sinks with declarative VEXEL bindings or formula expressions.',
          autoFixable: false,
        });
      }

      if (html && PROTOTYPE_POLLUTION_RE.test(html)) {
        issues.push({
          id: `${node.id}-embed-proto`,
          nodeId: node.id,
          ruleId: 'sec-prototype-pollution',
          cweRef: 'CWE-1321',
          severity: 'high',
          title: 'Prototype pollution reference in custom embed',
          detail: `${label} contains __proto__ or constructor.prototype expressions.`,
          remediation: 'Use Map/Object.create(null) or remove prototype chain mutations.',
          autoFixable: false,
        });
      }

      if (node.tag.toLowerCase() === 'iframe') {
        const hasSandbox = typeof attrs.sandbox === 'string';
        if (!hasSandbox || (node.src && INSECURE_HTTP_RE.test(node.src))) {
          issues.push({
            id: `${node.id}-iframe-hardening`,
            nodeId: node.id,
            ruleId: 'sec-untrusted-embed',
            cweRef: 'CWE-1021',
            severity: 'medium',
            title: !hasSandbox ? 'Iframe missing sandbox restriction' : 'Iframe loads insecure http:// source',
            detail: `${label} ${!hasSandbox ? 'lacks a sandbox attribute' : 'uses cleartext HTTP'}.`,
            remediation: 'Add sandbox="allow-scripts allow-same-origin" and enforce HTTPS.',
            autoFixable: !hasSandbox,
          });
        }
      }

      if (node.tag.toLowerCase() === 'a' && node.target === '_blank') {
        const relTokens = (node.rel ?? '').toLowerCase().split(/\s+/).filter(Boolean);
        if (!relTokens.includes('noopener') || !relTokens.includes('noreferrer')) {
          issues.push({
            id: `${node.id}-tabnabbing`,
            nodeId: node.id,
            ruleId: 'sec-tabnabbing',
            cweRef: 'CWE-1022',
            severity: 'medium',
            title: 'External target="_blank" link missing rel="noopener noreferrer"',
            detail: `${label} opens a new tab without isolating window.opener.`,
            remediation: 'Apply rel="noopener noreferrer" via Auto-Sanitize.',
            autoFixable: true,
          });
        }
      }

      if (node.action && INSECURE_HTTP_RE.test(node.action)) {
        issues.push({
          id: `${node.id}-http-form`,
          nodeId: node.id,
          ruleId: 'sec-insecure-form-action',
          cweRef: 'CWE-319',
          severity: 'medium',
          title: 'Form submits over unencrypted HTTP',
          detail: `${label} posts data to ${node.action}.`,
          remediation: 'Switch the form endpoint to HTTPS.',
          autoFixable: false,
        });
      }

      if (node.children && node.children.length > 0) {
        walk(node.children);
      }
    }
  };

  walk(roots);

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const highCount = issues.filter((i) => i.severity === 'high').length;
  const mediumCount = issues.filter((i) => i.severity === 'medium').length;
  const score = Math.max(0, Math.min(100, 100 - criticalCount * 24 - highCount * 14 - mediumCount * 6));

  return {
    score,
    criticalCount,
    highCount,
    mediumCount,
    scannedNodes,
    issues,
  };
}

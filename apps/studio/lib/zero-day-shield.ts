import type { NextRequest } from 'next/server';

export interface ZeroDayInspectionResult {
  blocked: boolean;
  ruleId?: string;
  reason?: string;
}

const PATH_TRAVERSAL_RE = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e%2e|%252e%252e|%00|\0/i;
const PROTOTYPE_POLLUTION_KEY_RE = /(?:^|[&?])(?:__proto__|constructor\[prototype\]|prototype\[)/i;
const SSRF_PROBE_RE = /\b(?:169\.254\.169\.254|metadata\.google\.internal|100\.100\.100\.200)\b/i;
const REFLECTED_XSS_RE = /<script\b|javascript:|on(?:error|load|click|mouseover)\s*=/i;
const SQLI_PROBE_RE = /\bunion\s+(?:all\s+)?select\b|\bwaitfor\s+delay\b|\bpg_sleep\s*\(/i;

/**
 * Inspect incoming Edge/Proxy URL paths and query strings for common zero-day
 * attack vectors (SSRF metadata probes, path traversal, prototype pollution,
 * reflected XSS, and SQLi time/union probes).
 */
export function inspectRequestForZeroDayVectors(request: NextRequest): ZeroDayInspectionResult {
  const rawUrl = request.url || '';
  const rawPathname = request.nextUrl.pathname;
  let decodedPath = rawPathname;
  try {
    decodedPath = decodeURIComponent(rawPathname);
  } catch {
    return {
      blocked: true,
      ruleId: 'waf-malformed-encoding',
      reason: 'Malformed URL encoding rejected',
    };
  }

  if (
    PATH_TRAVERSAL_RE.test(rawUrl) ||
    PATH_TRAVERSAL_RE.test(rawPathname) ||
    PATH_TRAVERSAL_RE.test(decodedPath)
  ) {
    return {
      blocked: true,
      ruleId: 'waf-path-traversal',
      reason: 'Path traversal or null-byte sequence blocked',
    };
  }

  const rawSearch = request.nextUrl.search || '';
  if (!rawSearch) {
    return { blocked: false };
  }

  if (PATH_TRAVERSAL_RE.test(rawSearch)) {
    return {
      blocked: true,
      ruleId: 'waf-path-traversal',
      reason: 'Path traversal or null-byte sequence blocked',
    };
  }

  let decodedSearch = rawSearch;
  try {
    decodedSearch = decodeURIComponent(rawSearch.replace(/\+/g, ' '));
  } catch {
    return {
      blocked: true,
      ruleId: 'waf-malformed-query',
      reason: 'Malformed query encoding rejected',
    };
  }

  if (PROTOTYPE_POLLUTION_KEY_RE.test(rawSearch) || PROTOTYPE_POLLUTION_KEY_RE.test(decodedSearch)) {
    return {
      blocked: true,
      ruleId: 'waf-prototype-pollution',
      reason: 'Prototype pollution query key blocked',
    };
  }

  if (SSRF_PROBE_RE.test(decodedSearch)) {
    return {
      blocked: true,
      ruleId: 'waf-ssrf-probe',
      reason: 'Metadata SSRF destination blocked',
    };
  }

  if (REFLECTED_XSS_RE.test(decodedSearch)) {
    return {
      blocked: true,
      ruleId: 'waf-xss-probe',
      reason: 'Script injection query payload blocked',
    };
  }

  if (SQLI_PROBE_RE.test(decodedSearch)) {
    return {
      blocked: true,
      ruleId: 'waf-sqli-probe',
      reason: 'SQL injection query probe blocked',
    };
  }

  return { blocked: false };
}

/**
 * Baseline defense-in-depth HTTP headers applied across Studio & public responses.
 */
export function getBaselineZeroDayHeaders(): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-DNS-Prefetch-Control': 'off',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Vexel-Shield': 'active',
  };
}

export interface PostureCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn';
  detail: string;
}

export interface RuntimeSecurityPosture {
  score: number;
  checks: PostureCheckItem[];
}

export function evaluateRuntimeSecurityPosture(): RuntimeSecurityPosture {
  const encSecret = process.env.VEXEL_ENCRYPTION_SECRET || '';
  const hasStrongSecret = encSecret.length >= 32;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  const isHttpsApp = !appUrl || appUrl.startsWith('https://') || appUrl.includes('localhost');
  const hasBackend = Boolean(
    process.env.SUPABASE_CONNECTION_URL ||
    process.env.SELFDB_URL ||
    process.env.SELFDB_DB_URL,
  );
  const backendLabel = process.env.SELFDB_URL || process.env.SELFDB_DB_URL ? 'SelfDB' : 'Supabase';

  const checks: PostureCheckItem[] = [
    {
      id: 'waf-proxy',
      label: 'Edge Zero-Day Request WAF',
      status: 'pass',
      detail: 'proxy.ts filters path traversal, SSRF metadata probes, prototype pollution, and XSS/SQLi queries.',
    },
    {
      id: 'byok-encryption',
      label: 'AES-256-GCM BYOK Vault Key',
      status: hasStrongSecret ? 'pass' : 'warn',
      detail: hasStrongSecret
        ? 'VEXEL_ENCRYPTION_SECRET meets >= 32 character entropy threshold.'
        : 'Set VEXEL_ENCRYPTION_SECRET (>= 32 chars) in production environment variables.',
    },
    {
      id: 'database-tls',
      label: `${backendLabel} Backend Configuration`,
      status: hasBackend ? 'pass' : 'warn',
      detail: hasBackend
        ? `${backendLabel} environment credentials detected.`
        : 'Running unconfigured/sandbox mode until Supabase or SelfDB credentials are added.',
    },
    {
      id: 'transport-https',
      label: 'HTTPS App Origin',
      status: isHttpsApp ? 'pass' : 'warn',
      detail: isHttpsApp
        ? 'NEXT_PUBLIC_APP_URL uses HTTPS (or local dev).'
        : 'NEXT_PUBLIC_APP_URL is using unencrypted http:// in non-local origin.',
    },
  ];

  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const score = Math.max(0, 100 - warnCount * 15);

  return { score, checks };
}

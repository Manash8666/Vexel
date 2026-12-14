import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { applySecurityHeaders } from '@/lib/security-headers-server';
import { getSupabaseConfig } from '@/lib/supabase-server';
import { prefetchVexelPublishedAt } from '@/lib/vexel-html-comment';
import {
  getBaselineZeroDayHeaders,
  inspectRequestForZeroDayVectors,
} from '@/lib/zero-day-shield';

/**
 * Public API routes that skip authentication.
 */
const PUBLIC_API_PREFIXES = [
  '/vexel/api/setup/',    // Setup wizard — needed before any user exists
  '/vexel/api/supabase/', // Supabase config — needed for browser client init
  '/vexel/api/auth/',     // Auth callbacks and session checks
  '/vexel/api/v1/',       // Public API — has own API key auth
];

/**
 * Patterns for collection item endpoints that must be accessible on published pages
 * (load-more pagination, filter). Matched via regex since the collection ID is dynamic.
 */
const PUBLIC_COLLECTION_ITEM_SUFFIXES = ['/items/filter', '/items/load-more'];

const PUBLIC_API_EXACT = [
  '/vexel/api/revalidate', // Cache revalidation — has own secret token auth
  '/vexel/api/security/audit', // Runtime security posture summary (non-secret booleans)
  '/vexel/api/oauth/register', // RFC 7591 Dynamic Client Registration — anonymous
  '/vexel/api/oauth/token',    // OAuth token exchange — auth is via PKCE/refresh
];

function applyBaselineHeaders(response: NextResponse): NextResponse {
  const baseline = getBaselineZeroDayHeaders();
  for (const [key, value] of Object.entries(baseline)) {
    if (!response.headers.has(key)) {
      response.headers.set(key, value);
    }
  }
  return response;
}

/** Attach x-pathname on the request (readable via headers()) and the response. */
function withPathname(response: NextResponse, request: NextRequest, pathname: string): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  const next = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.cookies.getAll().forEach((cookie) => {
    next.cookies.set(cookie.name, cookie.value);
  });
  response.headers.forEach((value, key) => {
    next.headers.set(key, value);
  });
  next.headers.set('x-pathname', pathname);
  return next;
}

function isPublicApiRoute(pathname: string, method: string, searchParams: URLSearchParams): boolean {
  if (pathname === '/vexel/api/form-submissions' && method === 'POST') {
    return true;
  }

  if (method === 'GET' && pathname === '/vexel/api/error-page'
      && searchParams.get('published') === 'true') {
    return true;
  }

  if (PUBLIC_API_EXACT.includes(pathname)) return true;

  if (PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;

  if (method === 'POST' && pathname.startsWith('/vexel/api/collections/') &&
      PUBLIC_COLLECTION_ITEM_SUFFIXES.some(suffix => pathname.endsWith(suffix))) {
    return true;
  }

  return false;
}

async function verifyProjectPasswordCookie(
  projectId: string,
  cookieValue: string
): Promise<boolean> {
  const secret =
    process.env.PAGE_AUTH_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret) {
    return false;
  }

  const parts = cookieValue.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [expiresAtStr, signatureHex] = parts;
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const payload = `${projectId}:${expiresAtStr}`;
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return expectedHex === signatureHex;
}

function isStudioHost(hostname: string): boolean {
  const cleanHost = hostname.split(':')[0].toLowerCase();
  if (!cleanHost) return true;
  if (
    cleanHost === 'vexel.app' ||
    cleanHost === 'www.vexel.app' ||
    cleanHost === 'localhost' ||
    cleanHost === '127.0.0.1' ||
    cleanHost === '0.0.0.0' ||
    cleanHost.endsWith('.vercel.app')
  ) {
    return true;
  }
  const appHost = process.env.NEXT_PUBLIC_APP_URL
    ? (() => {
      try {
        return new URL(process.env.NEXT_PUBLIC_APP_URL).hostname.toLowerCase();
      } catch {
        return null;
      }
    })()
    : null;
  return Boolean(appHost && cleanHost === appHost);
}

/**
 * Multi-tenant edge domain routing for `{slug}.vexel.app` and custom domains.
 * Returns a NextResponse rewrite/error when handling an external published site host,
 * or null to continue with normal Studio routing.
 */
async function handleMultiTenantDomainRouting(request: NextRequest): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;
  const hostname = request.headers.get('host') || '';

  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/static') ||
    pathname.startsWith('/a/') ||
    pathname.startsWith('/vexel') ||
    pathname.includes('.')
  ) {
    return null;
  }

  if (isStudioHost(hostname)) {
    return null;
  }

  const cleanHost = hostname.split(':')[0].toLowerCase();
  let projectSlug: string | null = null;
  let customDomain: string | null = null;

  if (cleanHost.endsWith('.vexel.app')) {
    const parts = cleanHost.split('.');
    if (parts.length >= 3 && parts[0]) {
      projectSlug = parts[0];
    }
  } else {
    customDomain = cleanHost;
  }

  if (!projectSlug && !customDomain) {
    return null;
  }

  const config = await getSupabaseConfig();
  if (!config) {
    return null;
  }

  try {
    const supabase = createClient(config.projectUrl, config.anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let query = supabase
      .from('published_projects')
      .select('id, slug, visibility, workspace_id')
      .eq('is_published', true);

    if (projectSlug) {
      query = query.eq('publish_domain', `${projectSlug}.vexel.app`);
    } else if (customDomain) {
      query = query
        .eq('custom_domain', customDomain)
        .eq('custom_domain_verified', true);
    }

    const { data: project, error } = await query.single();

    if (error || !project) {
      return new NextResponse(
        `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Site Not Found | VEXEL</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#09090b;color:#f4f4f5;display:flex;align-items:center;justify-content:center;min-height:100vh}
    .box{text-align:center;max-width:440px;padding:2rem}
    h1{font-size:2.5rem;margin:0 0 .5rem;font-weight:700}
    p{color:#a1a1aa;margin:0 0 1.5rem}
    a{color:#60a5fa;text-decoration:none}
  </style>
</head>
<body>
  <div class="box">
    <h1>404</h1>
    <p>This site is not published yet or the domain is not verified.</p>
    <a href="https://vexel.app">Built with VEXEL →</a>
  </div>
</body>
</html>`,
        { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    if (project.visibility === 'password_protected') {
      const passwordCookie = request.cookies.get(`vexel_project_${project.id}_auth`);
      const isValidCookie = passwordCookie
        ? await verifyProjectPasswordCookie(project.id, passwordCookie.value)
        : false;

      if (!isValidCookie) {
        const url = request.nextUrl.clone();
        url.pathname = '/protected';
        url.searchParams.set('project', project.id);
        url.searchParams.set('return', pathname);
        return NextResponse.rewrite(url);
      }
    }

    const url = request.nextUrl.clone();
    const suffix = pathname === '/' ? '' : pathname;
    url.pathname = `/published/${project.id}${suffix}`;

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-vexel-project-id', project.id);
    requestHeaders.set('x-vexel-workspace-id', project.workspace_id);
    requestHeaders.set('x-vexel-original-host', cleanHost);
    requestHeaders.set('x-vexel-original-path', pathname);

    const rewriteResponse = NextResponse.rewrite(url, {
      request: { headers: requestHeaders },
    });
    rewriteResponse.headers.set('x-vexel-project-id', project.id);
    rewriteResponse.headers.set('x-vexel-workspace-id', project.workspace_id);
    rewriteResponse.headers.set('x-vexel-original-host', cleanHost);
    rewriteResponse.headers.set('x-vexel-original-path', pathname);
    await applySecurityHeaders(rewriteResponse);
    await prefetchVexelPublishedAt();
    return rewriteResponse;
  } catch (error) {
    console.error('[VEXEL Proxy] Multi-tenant domain error:', error);
    return new NextResponse('Temporarily Unavailable', {
      status: 503,
      headers: { 'Retry-After': '60' },
    });
  }
}

/**
 * Verify Supabase session for protected API routes.
 * Returns a 401 response if not authenticated, or null to continue.
 */
async function verifyApiAuth(request: NextRequest): Promise<NextResponse | null> {
  if (isPublicApiRoute(request.nextUrl.pathname, request.method, request.nextUrl.searchParams)) {
    return null;
  }

  const config = await getSupabaseConfig();

  if (!config) {
    return NextResponse.json(
      { error: 'Supabase is not configured' },
      { status: 503 }
    );
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(config.projectUrl, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Not authenticated' },
      { status: 401 }
    );
  }

  const authResponse = NextResponse.next({ request });
  response.cookies.getAll().forEach((cookie) => {
    authResponse.cookies.set(cookie.name, cookie.value);
  });

  return authResponse;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 0. Edge Zero-Day Request WAF: block traversal, SSRF probes, prototype pollution, XSS/SQLi probes
  const wafResult = inspectRequestForZeroDayVectors(request);
  if (wafResult.blocked) {
    const blockedHeaders = {
      ...getBaselineZeroDayHeaders(),
      'X-Vexel-Shield': 'blocked',
      'X-Vexel-Shield-Rule': wafResult.ruleId ?? 'waf-blocked',
    };
    return NextResponse.json(
      {
        error: wafResult.reason ?? 'Request rejected by VEXEL Zero-Day Shield',
        ruleId: wafResult.ruleId ?? 'waf-blocked',
      },
      { status: 403, headers: blockedHeaders },
    );
  }

  // 1. Multi-tenant custom domain / subdomain resolution
  const tenantResponse = await handleMultiTenantDomainRouting(request);
  if (tenantResponse) {
    return applyBaselineHeaders(tenantResponse);
  }

  // 2. MCP endpoints use their own token-based authentication
  if (pathname === '/vexel/mcp' || pathname.startsWith('/vexel/mcp/')) {
    return applyBaselineHeaders(withPathname(NextResponse.next(), request, pathname));
  }

  // Debug escape hatch: skip auth on preview routes when explicitly enabled.
  const skipPreviewAuth = process.env.DISABLE_PREVIEW_AUTH === 'true'
    && pathname.startsWith('/vexel/preview');

  // 3. Protect builder API, preview, template, and authenticated billing routes
  const requiresAuth =
    pathname.startsWith('/vexel/api') ||
    pathname.startsWith('/vexel/preview') ||
    pathname.startsWith('/api/templates') ||
    pathname === '/api/billing/checkout' ||
    pathname === '/api/billing/portal';

  if (!skipPreviewAuth && requiresAuth) {
    const authResponse = await verifyApiAuth(request);
    if (authResponse) {
      if (!authResponse.ok) {
        if (pathname.startsWith('/vexel/preview')) {
          return NextResponse.redirect(new URL('/vexel', request.url));
        }
        return authResponse;
      }
      return withPathname(authResponse, request, pathname);
    }
  }

  const isPublicPage = !pathname.startsWith('/vexel')
    && !pathname.startsWith('/workspace')
    && !pathname.startsWith('/_next')
    && !pathname.startsWith('/api')
    && !pathname.startsWith('/dynamic');
  const hasPaginationParams = Array.from(request.nextUrl.searchParams.keys())
    .some((key) => key.startsWith('p_'));

  if (isPublicPage && hasPaginationParams) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = pathname === '/' ? '/dynamic' : `/dynamic${pathname}`;

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-pathname', pathname);
    const rewriteResponse = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
    rewriteResponse.headers.set('x-pathname', pathname);
    await applySecurityHeaders(rewriteResponse);
    await prefetchVexelPublishedAt();
    return rewriteResponse;
  }

  const response = withPathname(NextResponse.next(), request, pathname);

  if (isPublicPage) {
    await applySecurityHeaders(response);
    await prefetchVexelPublishedAt();
  } else {
    applyBaselineHeaders(response);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};

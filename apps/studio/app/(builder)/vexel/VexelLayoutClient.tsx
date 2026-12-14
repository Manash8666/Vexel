'use client';

import { Suspense, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import VexelBuilder from './components/VexelBuilderMain';
import { useEditorUrl } from '@/hooks/use-editor-url';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  startLockExpirationCheck,
  stopLockExpirationCheck,
  startNotificationCleanup,
  stopNotificationCleanup,
} from '@/stores/useCollaborationPresenceStore';

/**
 * VEXEL Editor Layout (Client Component)
 *
 * This layout wraps all /vexel routes and renders VexelBuilder once.
 * By keeping VexelBuilder at the layout level, it persists across route changes,
 * preventing remounts and avoiding duplicate API calls on navigation.
 *
 * Routes:
 * - /vexel - Base editor
 * - /vexel/pages/[id] - Page editing
 * - /vexel/layers/[id] - Layer editing
 * - /vexel/collections/[id] - Collection management
 * - /vexel/components/[id] - Component editing
 * - /vexel/settings - Settings pages
 * - /vexel/localization - Localization pages
 * - /vexel/profile - Profile pages
 *
 * Excluded routes:
 * - /vexel/preview - Preview routes are excluded and render independently
 *
 * VexelBuilder uses useEditorUrl() to detect route changes and update
 * the UI accordingly without remounting.
 */

// Inner component that uses useSearchParams (via useEditorUrl)
function VexelLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { routeType } = useEditorUrl();
  const { initialize, enterSandboxSession } = useAuthStore();

  // Initialize auth only within /vexel routes (bypass Supabase when running Sandbox Mode)
  useEffect(() => {
    const isSandbox =
      typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('sandbox') === '1' ||
        window.sessionStorage.getItem('vexel_sandbox_mode') === '1');
    if (isSandbox) {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('vexel_sandbox_mode', '1');
      }
      enterSandboxSession();
      return;
    }
    initialize();
  }, [initialize, enterSandboxSession]);

  // Reap expired collaboration locks and stale notifications for the lifetime
  // of the editor session. Both stores are global, so a single mount here
  // covers every builder route.
  useEffect(() => {
    startLockExpirationCheck();
    startNotificationCleanup();
    return () => {
      stopLockExpirationCheck();
      stopNotificationCleanup();
    };
  }, []);

  // Exclude standalone routes from VexelBuilder
  // These routes should render independently without the editor UI
  const prefixRoutes = ['/vexel/preview', '/vexel/devtools/', '/vexel/oauth/'];
  const exactRoutes = ['/vexel/welcome', '/vexel/accept-invite'];

  if (
    prefixRoutes.some(route => pathname?.startsWith(route))
    || exactRoutes.includes(pathname || '')
  ) {
    return <>{children}</>;
  }

  // For settings, localization, profile, forms, and integrations routes, pass children to VexelBuilder so it can render them
  if (routeType === 'settings' || routeType === 'localization' || routeType === 'profile' || routeType === 'forms' || routeType === 'integrations') {
    return <VexelBuilder>{children}</VexelBuilder>;
  }

  // VexelBuilder handles all rendering based on URL
  // Children are ignored - routes are just for URL structure
  return <VexelBuilder />;
}

// Client layout wrapped in Suspense to handle useSearchParams
// Required by Next.js 14+ to prevent static rendering bailout
export default function VexelLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <VexelLayoutInner>{children}</VexelLayoutInner>
    </Suspense>
  );
}

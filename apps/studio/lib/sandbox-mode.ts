import { SANDBOX_STORAGE_KEY } from './sandbox-data';

/**
 * Returns true when running VEXEL Studio in browser-only Sandbox Mode
 * (via ?sandbox=1 or sessionStorage flag). Used to keep background realtime
 * subscriptions and DB-backed endpoints dormant without console noise.
 */
export function isSandboxRuntime(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return (
    new URLSearchParams(window.location.search).get('sandbox') === '1' ||
    window.sessionStorage.getItem(SANDBOX_STORAGE_KEY) === '1'
  );
}

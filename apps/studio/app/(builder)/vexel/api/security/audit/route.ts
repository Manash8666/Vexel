import { noCache } from '@/lib/api-response';
import { evaluateRuntimeSecurityPosture } from '@/lib/zero-day-shield';

export const dynamic = 'force-dynamic';

/**
 * GET /vexel/api/security/audit
 * Return live runtime Zero-Day defense posture checks.
 */
export async function GET() {
  const posture = evaluateRuntimeSecurityPosture();
  return noCache(posture);
}

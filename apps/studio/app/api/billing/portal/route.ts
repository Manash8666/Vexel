/**
 * Billing Portal Route
 * Redirects to Stripe customer portal for subscription management
 */

import { NextRequest, NextResponse } from 'next/server';
import { createBillingPortalUrl } from '@/lib/billing-server';
import { getAuthUser } from '@/lib/supabase-auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface PortalRequest {
  workspaceId: string;
  returnUrl: string;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body: PortalRequest = await request.json();
    const { workspaceId, returnUrl } = body;

    if (!workspaceId || !returnUrl) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', auth.user.id)
      .single();

    if (!membership || !['owner', 'admin'].includes(membership.role as string)) {
      return NextResponse.json({ error: 'Insufficient workspace permissions' }, { status: 403 });
    }

    const url = await createBillingPortalUrl({ workspaceId, returnUrl });
    return NextResponse.json({ url });
  } catch (error) {
    console.error('[Billing Portal] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Portal session creation failed' },
      { status: 500 }
    );
  }
}

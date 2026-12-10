/**
 * Billing Checkout Route
 * Creates checkout sessions for Stripe or Razorpay
 */

import { NextRequest, NextResponse } from 'next/server';
import { type PlanType } from '@vexel/billing';
import { createBillingCheckoutSession } from '@/lib/billing-server';
import { getAuthUser } from '@/lib/supabase-auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface CheckoutRequest {
  workspaceId: string;
  plan: PlanType;
  provider: 'stripe' | 'razorpay';
  successUrl: string;
  cancelUrl: string;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body: CheckoutRequest = await request.json();
    const { workspaceId, plan, provider, successUrl, cancelUrl } = body;

    if (!workspaceId || !plan || !provider) {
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

    const result = await createBillingCheckoutSession({
      workspaceId,
      plan,
      provider,
      successUrl,
      cancelUrl,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('[Billing Checkout] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Checkout failed' },
      { status: 500 }
    );
  }
}

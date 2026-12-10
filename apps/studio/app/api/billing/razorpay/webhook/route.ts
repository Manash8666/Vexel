/**
 * Razorpay Webhook Route
 * Handles subscription events from Razorpay
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  verifyRazorpayWebhook,
  handleRazorpayWebhook,
  extractSubscriptionData,
  type RazorpayWebhookEvent,
} from '@vexel/billing';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const signature = request.headers.get('x-razorpay-signature');
    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    const body = await request.text();
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      console.error('[Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET not configured');
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
    }

    const isValid = verifyRazorpayWebhook(body, signature, secret);
    if (!isValid) {
      console.error('[Razorpay Webhook] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const event: RazorpayWebhookEvent = JSON.parse(body);
    const supabase = await getSupabaseAdmin();

    if (!supabase) {
      console.error('[Razorpay Webhook] Supabase not configured');
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    await handleRazorpayWebhook(event, {
      onSubscriptionCharged: async (event) => {
        const data = extractSubscriptionData(event);
        if (!data) return;

        console.log(`[Razorpay] Subscription charged: ${data.subscriptionId}`);

        const { error } = await supabase
          .from('workspaces')
          .update({
            plan: getPlanFromRazorpayPlanId(data.planId),
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_subscription_id', data.subscriptionId);

        if (error) {
          console.error('[Razorpay] Failed to update workspace:', error);
        }
      },

      onSubscriptionCancelled: async (event) => {
        const data = extractSubscriptionData(event);
        if (!data) return;

        console.log(`[Razorpay] Subscription cancelled: ${data.subscriptionId}`);

        const { error } = await supabase
          .from('workspaces')
          .update({
            plan: 'free',
            razorpay_subscription_id: null,
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_subscription_id', data.subscriptionId);

        if (error) {
          console.error('[Razorpay] Failed to update workspace:', error);
        }
      },

      onSubscriptionCompleted: async (event) => {
        const data = extractSubscriptionData(event);
        if (!data) return;

        console.log(`[Razorpay] Subscription completed: ${data.subscriptionId}`);
      },

      onSubscriptionHalted: async (event) => {
        const data = extractSubscriptionData(event);
        if (!data) return;

        console.log(`[Razorpay] Subscription halted: ${data.subscriptionId}`);

        const { error } = await supabase
          .from('workspaces')
          .update({
            plan: 'free',
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_subscription_id', data.subscriptionId);

        if (error) {
          console.error('[Razorpay] Failed to update workspace:', error);
        }
      },
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Razorpay Webhook] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Webhook processing failed' },
      { status: 500 }
    );
  }
}

function getPlanFromRazorpayPlanId(planId: string): 'free' | 'pro' | 'agency' {
  if (planId === process.env.RAZORPAY_PRO_PLAN_ID) return 'pro';
  if (planId === process.env.RAZORPAY_AGENCY_PLAN_ID) return 'agency';
  return 'free';
}

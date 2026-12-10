/**
 * Stripe Webhook Route
 * Handles subscription events from Stripe
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  createStripeClient,
  verifyStripeWebhook,
  handleStripeWebhook,
  extractSubscriptionFromEvent,
  extractCustomerIdFromEvent,
} from '@vexel/billing';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type Stripe from 'stripe';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const signature = request.headers.get('stripe-signature');
    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    const body = await request.text();
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

    if (!secret || !stripeSecretKey) {
      console.error('[Stripe Webhook] Environment variables not configured');
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
    }

    const stripe = createStripeClient({
      secretKey: stripeSecretKey,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    });

    let event: Stripe.Event;
    try {
      event = verifyStripeWebhook(body, signature, secret, stripe);
    } catch (err) {
      console.error('[Stripe Webhook] Signature verification failed:', err);
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      console.error('[Stripe Webhook] Supabase not configured');
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    await handleStripeWebhook(event, {
      onCheckoutSessionCompleted: async (event) => {
        const session = event.data.object as Stripe.Checkout.Session;
        console.log(`[Stripe] Checkout session completed: ${session.id}`);

        if (session.subscription && session.customer) {
          const { error } = await supabase
            .from('workspaces')
            .update({
              stripe_customer_id: session.customer as string,
              stripe_subscription_id: session.subscription as string,
              updated_at: new Date().toISOString(),
            })
            .eq('id', session.metadata?.workspaceId);

          if (error) {
            console.error('[Stripe] Failed to update workspace:', error);
          }
        }
      },

      onCustomerSubscriptionUpdated: async (event) => {
        const subscription = extractSubscriptionFromEvent(event);
        if (!subscription) return;

        console.log(`[Stripe] Subscription updated: ${subscription.id}`);

        const plan = getPlanFromStripePriceId(subscription.items.data[0]?.price.id || '');

        const { error } = await supabase
          .from('workspaces')
          .update({
            plan,
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id);

        if (error) {
          console.error('[Stripe] Failed to update workspace:', error);
        }
      },

      onCustomerSubscriptionDeleted: async (event) => {
        const subscription = extractSubscriptionFromEvent(event);
        if (!subscription) return;

        console.log(`[Stripe] Subscription deleted: ${subscription.id}`);

        const { error } = await supabase
          .from('workspaces')
          .update({
            plan: 'free',
            stripe_subscription_id: null,
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id);

        if (error) {
          console.error('[Stripe] Failed to update workspace:', error);
        }
      },

      onInvoicePaymentSucceeded: async (event) => {
        const invoice = event.data.object as Stripe.Invoice;
        console.log(`[Stripe] Invoice payment succeeded: ${invoice.id}`);
      },

      onInvoicePaymentFailed: async (event) => {
        const invoice = event.data.object as Stripe.Invoice;
        console.log(`[Stripe] Invoice payment failed: ${invoice.id}`);
      },
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Stripe Webhook] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Webhook processing failed' },
      { status: 500 }
    );
  }
}

function getPlanFromStripePriceId(priceId: string): 'free' | 'pro' | 'agency' {
  if (priceId === process.env.STRIPE_PRO_PRICE_ID) return 'pro';
  if (priceId === process.env.STRIPE_AGENCY_PRICE_ID) return 'agency';
  return 'free';
}

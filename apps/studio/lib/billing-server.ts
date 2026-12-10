/**
 * Shared Server Billing Helpers
 *
 * Used by both /api/billing/* routes and Workspace Server Actions
 * so checkout and portal flows share one strictly typed code path.
 */

import 'server-only';

import {
  createRazorpayClient,
  createRazorpayCustomer,
  createRazorpaySubscription,
  createStripeCheckoutSession,
  createStripeClient,
  createStripeCustomer,
  createStripePortalSession,
  getPlanIdForRazorpay,
  getPriceIdForStripe,
  type PlanType,
} from '@vexel/billing';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export async function createBillingCheckoutSession(options: {
  workspaceId: string;
  plan: PlanType;
  provider: 'stripe' | 'razorpay';
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url?: string; sessionId?: string; subscriptionId?: string }> {
  const { workspaceId, plan, provider, successUrl, cancelUrl } = options;

  if (plan === 'free') {
    throw new Error('Cannot checkout for free plan');
  }

  const supabase = await getSupabaseAdmin();
  if (!supabase) {
    throw new Error('Database not configured');
  }

  const { data: workspace, error: workspaceError } = await supabase
    .from('workspaces')
    .select('id, name, billing_email, stripe_customer_id, razorpay_customer_id')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error('Workspace not found');
  }

  if (provider === 'stripe') {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY || '';

    if (!stripeSecretKey) {
      throw new Error('Stripe not configured');
    }

    createStripeClient({ secretKey: stripeSecretKey, publishableKey: stripePublishableKey });

    const priceId = getPriceIdForStripe(plan);
    if (!priceId) {
      throw new Error('Invalid plan for Stripe');
    }

    let customerId = workspace.stripe_customer_id as string | null;
    if (!customerId) {
      const customer = await createStripeCustomer(
        (workspace.billing_email as string | null) || '',
        workspace.name as string,
        { workspaceId: workspace.id as string }
      );
      customerId = customer.id;

      await supabase
        .from('workspaces')
        .update({ stripe_customer_id: customerId })
        .eq('id', workspaceId);
    }

    const session = await createStripeCheckoutSession(
      customerId,
      priceId,
      successUrl,
      cancelUrl,
      { workspaceId }
    );

    return { url: session.url ?? undefined, sessionId: session.id };
  }

  const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
  const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!razorpayKeyId || !razorpayKeySecret) {
    throw new Error('Razorpay not configured');
  }

  createRazorpayClient({ keyId: razorpayKeyId, keySecret: razorpayKeySecret });

  const planId = getPlanIdForRazorpay(plan);
  if (!planId) {
    throw new Error('Invalid plan for Razorpay');
  }

  let customerId = workspace.razorpay_customer_id as string | null;
  if (!customerId) {
    const customer = await createRazorpayCustomer(
      (workspace.billing_email as string | null) || '',
      workspace.name as string
    );
    customerId = customer.id;

    await supabase
      .from('workspaces')
      .update({ razorpay_customer_id: customerId })
      .eq('id', workspaceId);
  }

  const subscription = await createRazorpaySubscription(customerId, planId);

  await supabase
    .from('workspaces')
    .update({ razorpay_subscription_id: subscription.id })
    .eq('id', workspaceId);

  return { subscriptionId: subscription.id };
}

export async function createBillingPortalUrl(options: {
  workspaceId: string;
  returnUrl: string;
}): Promise<string> {
  const { workspaceId, returnUrl } = options;

  const supabase = await getSupabaseAdmin();
  if (!supabase) {
    throw new Error('Database not configured');
  }

  const { data: workspace, error: workspaceError } = await supabase
    .from('workspaces')
    .select('id, stripe_customer_id')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error('Workspace not found');
  }

  const customerId = workspace.stripe_customer_id as string | null;
  if (!customerId) {
    throw new Error('No Stripe customer found for this workspace');
  }

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY || '';

  if (!stripeSecretKey) {
    throw new Error('Stripe not configured');
  }

  createStripeClient({ secretKey: stripeSecretKey, publishableKey: stripePublishableKey });
  const session = await createStripePortalSession(customerId, returnUrl);
  return session.url;
}

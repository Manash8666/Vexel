/**
 * Billing Server Actions
 * Create Stripe/Razorpay checkouts and portal sessions directly with auth checks.
 */

'use server';

import { headers } from 'next/headers';
import { type PlanType } from '@vexel/billing';
import { createBillingCheckoutSession, createBillingPortalUrl } from '@/lib/billing-server';
import { resolveAuthorizedWorkspace } from './workspace-actions';

async function resolveAppOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  }
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3002';
  const proto = h.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export async function createCheckout(
  workspaceId: string,
  plan: PlanType,
  provider: 'stripe' | 'razorpay'
): Promise<{ success: boolean; url?: string; subscriptionId?: string; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Only workspace owners and admins can manage billing' };
    }

    const origin = await resolveAppOrigin();
    const result = await createBillingCheckoutSession({
      workspaceId: ctx.workspaceId,
      plan,
      provider,
      successUrl: `${origin}/workspace/settings/billing?workspaceId=${ctx.workspaceId}&success=true`,
      cancelUrl: `${origin}/workspace/settings/billing?workspaceId=${ctx.workspaceId}&canceled=true`,
    });

    return {
      success: true,
      url: result.url,
      subscriptionId: result.subscriptionId,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create checkout',
    };
  }
}

export async function createPortalSession(
  workspaceId: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Only workspace owners and admins can manage billing' };
    }

    const origin = await resolveAppOrigin();
    const url = await createBillingPortalUrl({
      workspaceId: ctx.workspaceId,
      returnUrl: `${origin}/workspace/settings/billing?workspaceId=${ctx.workspaceId}`,
    });

    return { success: true, url };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create portal session',
    };
  }
}

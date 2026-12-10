/**
 * Stripe Client
 * SDK wrapper for Stripe subscription management (global payments)
 */

import Stripe from 'stripe';
import type { PlanType } from '../plans';

export interface StripeConfig {
  secretKey: string;
  publishableKey: string;
  apiVersion?: string;
}

let stripeInstance: Stripe | null = null;

export function createStripeClient(config: StripeConfig): Stripe {
  if (!stripeInstance) {
    stripeInstance = new Stripe(config.secretKey, {
      apiVersion: '2025-08-27.basil',
      typescript: true,
    });
  }
  return stripeInstance;
}

export function getStripeClient(): Stripe {
  if (!stripeInstance) {
    throw new Error('Stripe client not initialized. Call createStripeClient first.');
  }
  return stripeInstance;
}

export async function createStripeCustomer(
  email: string,
  name: string,
  metadata?: Record<string, string>
): Promise<Stripe.Customer> {
  const client = getStripeClient();
  return client.customers.create({
    email,
    name,
    metadata,
  });
}

export async function createStripeCheckoutSession(
  customerId: string,
  priceId: string,
  successUrl: string,
  cancelUrl: string,
  metadata?: Record<string, string>
): Promise<Stripe.Checkout.Session> {
  const client = getStripeClient();
  return client.checkout.sessions.create({
    customer: customerId,
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    mode: 'subscription',
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
  });
}

export async function createStripePortalSession(
  customerId: string,
  returnUrl: string
): Promise<Stripe.BillingPortal.Session> {
  const client = getStripeClient();
  return client.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });
}

export async function cancelStripeSubscription(
  subscriptionId: string,
  cancelAtPeriodEnd: boolean = true
): Promise<Stripe.Subscription> {
  const client = getStripeClient();
  if (cancelAtPeriodEnd) {
    return client.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });
  } else {
    return client.subscriptions.cancel(subscriptionId);
  }
}

export async function fetchStripeSubscription(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  const client = getStripeClient();
  return client.subscriptions.retrieve(subscriptionId);
}

export async function updateStripeSubscription(
  subscriptionId: string,
  priceId: string
): Promise<Stripe.Subscription> {
  const client = getStripeClient();
  const subscription = await client.subscriptions.retrieve(subscriptionId);

  return client.subscriptions.update(subscriptionId, {
    items: [
      {
        id: subscription.items.data[0].id,
        price: priceId,
      },
    ],
    proration_behavior: 'create_prorations',
  });
}

export function getPriceIdForStripe(plan: PlanType): string {
  const priceIds: Record<PlanType, string> = {
    free: '',
    pro: process.env.STRIPE_PRO_PRICE_ID || 'price_pro',
    agency: process.env.STRIPE_AGENCY_PRICE_ID || 'price_agency',
  };
  return priceIds[plan];
}

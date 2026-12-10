/**
 * Stripe Webhook Handlers
 * Processes subscription events from Stripe
 */

import Stripe from 'stripe';

export function verifyStripeWebhook(
  payload: string | Buffer,
  signature: string,
  secret: string,
  stripe: Stripe
): Stripe.Event {
  return stripe.webhooks.constructEvent(payload, signature, secret);
}

export type StripeWebhookHandler = (event: Stripe.Event) => Promise<void>;

export interface StripeWebhookHandlers {
  onCheckoutSessionCompleted?: StripeWebhookHandler;
  onCustomerSubscriptionCreated?: StripeWebhookHandler;
  onCustomerSubscriptionUpdated?: StripeWebhookHandler;
  onCustomerSubscriptionDeleted?: StripeWebhookHandler;
  onInvoicePaymentSucceeded?: StripeWebhookHandler;
  onInvoicePaymentFailed?: StripeWebhookHandler;
}

export async function handleStripeWebhook(
  event: Stripe.Event,
  handlers: StripeWebhookHandlers
): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed':
      if (handlers.onCheckoutSessionCompleted) {
        await handlers.onCheckoutSessionCompleted(event);
      }
      break;

    case 'customer.subscription.created':
      if (handlers.onCustomerSubscriptionCreated) {
        await handlers.onCustomerSubscriptionCreated(event);
      }
      break;

    case 'customer.subscription.updated':
      if (handlers.onCustomerSubscriptionUpdated) {
        await handlers.onCustomerSubscriptionUpdated(event);
      }
      break;

    case 'customer.subscription.deleted':
      if (handlers.onCustomerSubscriptionDeleted) {
        await handlers.onCustomerSubscriptionDeleted(event);
      }
      break;

    case 'invoice.payment_succeeded':
      if (handlers.onInvoicePaymentSucceeded) {
        await handlers.onInvoicePaymentSucceeded(event);
      }
      break;

    case 'invoice.payment_failed':
      if (handlers.onInvoicePaymentFailed) {
        await handlers.onInvoicePaymentFailed(event);
      }
      break;

    default:
      console.warn(`[Stripe] Unhandled webhook event: ${event.type}`);
  }
}

export function extractSubscriptionFromEvent(event: Stripe.Event): Stripe.Subscription | null {
  if (event.type.startsWith('customer.subscription.')) {
    return event.data.object as Stripe.Subscription;
  }
  return null;
}

export function extractCustomerIdFromEvent(event: Stripe.Event): string | null {
  const obj = event.data.object as { customer?: string | Stripe.Customer | Stripe.DeletedCustomer | null };
  if (!obj.customer) return null;
  return typeof obj.customer === 'string' ? obj.customer : obj.customer.id;
}

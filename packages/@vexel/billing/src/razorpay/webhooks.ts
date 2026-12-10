/**
 * Razorpay Webhook Handlers
 * Processes subscription events from Razorpay
 */

import crypto from 'crypto';

export interface RazorpayWebhookEvent {
  event: string;
  payload: {
    subscription?: {
      entity: {
        id: string;
        status: string;
        customer_id: string;
        plan_id: string;
        current_start: number;
        current_end: number;
      };
    };
    payment?: {
      entity: {
        id: string;
        amount: number;
        status: string;
        subscription_id: string;
      };
    };
  };
}

export function verifyRazorpayWebhook(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  return expectedSignature === signature;
}

export type RazorpayWebhookHandler = (event: RazorpayWebhookEvent) => Promise<void>;

export interface RazorpayWebhookHandlers {
  onSubscriptionCharged?: RazorpayWebhookHandler;
  onSubscriptionCancelled?: RazorpayWebhookHandler;
  onSubscriptionCompleted?: RazorpayWebhookHandler;
  onSubscriptionHalted?: RazorpayWebhookHandler;
  onSubscriptionPaused?: RazorpayWebhookHandler;
  onSubscriptionResumed?: RazorpayWebhookHandler;
}

export async function handleRazorpayWebhook(
  event: RazorpayWebhookEvent,
  handlers: RazorpayWebhookHandlers
): Promise<void> {
  switch (event.event) {
    case 'subscription.charged':
      if (handlers.onSubscriptionCharged) {
        await handlers.onSubscriptionCharged(event);
      }
      break;

    case 'subscription.cancelled':
      if (handlers.onSubscriptionCancelled) {
        await handlers.onSubscriptionCancelled(event);
      }
      break;

    case 'subscription.completed':
      if (handlers.onSubscriptionCompleted) {
        await handlers.onSubscriptionCompleted(event);
      }
      break;

    case 'subscription.halted':
      if (handlers.onSubscriptionHalted) {
        await handlers.onSubscriptionHalted(event);
      }
      break;

    case 'subscription.paused':
      if (handlers.onSubscriptionPaused) {
        await handlers.onSubscriptionPaused(event);
      }
      break;

    case 'subscription.resumed':
      if (handlers.onSubscriptionResumed) {
        await handlers.onSubscriptionResumed(event);
      }
      break;

    default:
      console.warn(`[Razorpay] Unhandled webhook event: ${event.event}`);
  }
}

export function extractSubscriptionData(event: RazorpayWebhookEvent): {
  subscriptionId: string;
  customerId: string;
  planId: string;
  status: string;
} | null {
  const subscription = event.payload.subscription?.entity;
  if (!subscription) return null;

  return {
    subscriptionId: subscription.id,
    customerId: subscription.customer_id,
    planId: subscription.plan_id,
    status: subscription.status,
  };
}

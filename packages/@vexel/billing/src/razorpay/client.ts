/**
 * Razorpay Client
 * SDK wrapper for Razorpay subscription management (India/UPI)
 */

import Razorpay from 'razorpay';
import type { PlanType } from '../plans';

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
}

export interface RazorpaySubscription {
  id: string;
  customerId: string;
  planId: string;
  status: 'created' | 'authenticated' | 'active' | 'paused' | 'halted' | 'cancelled' | 'completed' | 'expired';
  currentStart: number;
  currentEnd: number;
  endedAt: number | null;
  quantity: number;
  chargeAt: number;
}

export interface RazorpayCustomer {
  id: string;
  email: string;
  name: string;
  contact: string;
}

let razorpayInstance: Razorpay | null = null;

export function createRazorpayClient(config: RazorpayConfig): Razorpay {
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: config.keyId,
      key_secret: config.keySecret,
    });
  }
  return razorpayInstance;
}

export function getRazorpayClient(): Razorpay {
  if (!razorpayInstance) {
    throw new Error('Razorpay client not initialized. Call createRazorpayClient first.');
  }
  return razorpayInstance;
}

export async function createRazorpayCustomer(
  email: string,
  name: string,
  contact?: string
): Promise<RazorpayCustomer> {
  const client = getRazorpayClient();
  const customer = await client.customers.create({
    email,
    name,
    contact: contact || '',
  });

  return {
    id: customer.id,
    email: customer.email ?? email,
    name: customer.name ?? name,
    contact: customer.contact !== undefined ? String(customer.contact) : (contact ?? ''),
  };
}

export async function createRazorpaySubscription(
  customerId: string,
  planId: string,
  quantity: number = 1
): Promise<RazorpaySubscription> {
  const client = getRazorpayClient();
  const subscription = await client.subscriptions.create({
    plan_id: planId,
    quantity,
    total_count: 12, // 12 months
    notes: {
      customer_id: customerId,
    },
  });

  return {
    id: subscription.id,
    customerId: subscription.customer_id ?? customerId,
    planId: subscription.plan_id,
    status: subscription.status as RazorpaySubscription['status'],
    currentStart: subscription.current_start ?? 0,
    currentEnd: subscription.current_end ?? 0,
    endedAt: subscription.ended_at ?? null,
    quantity: subscription.quantity ?? quantity,
    chargeAt: subscription.charge_at ?? 0,
  };
}

export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd: boolean = true
): Promise<RazorpaySubscription> {
  const client = getRazorpayClient();
  const subscription = await client.subscriptions.cancel(subscriptionId, cancelAtCycleEnd);

  return {
    id: subscription.id,
    customerId: subscription.customer_id ?? '',
    planId: subscription.plan_id,
    status: subscription.status as RazorpaySubscription['status'],
    currentStart: subscription.current_start ?? 0,
    currentEnd: subscription.current_end ?? 0,
    endedAt: subscription.ended_at ?? null,
    quantity: subscription.quantity ?? 1,
    chargeAt: subscription.charge_at ?? 0,
  };
}

export async function fetchRazorpaySubscription(
  subscriptionId: string
): Promise<RazorpaySubscription> {
  const client = getRazorpayClient();
  const subscription = await client.subscriptions.fetch(subscriptionId);

  return {
    id: subscription.id,
    customerId: subscription.customer_id ?? '',
    planId: subscription.plan_id,
    status: subscription.status as RazorpaySubscription['status'],
    currentStart: subscription.current_start ?? 0,
    currentEnd: subscription.current_end ?? 0,
    endedAt: subscription.ended_at ?? null,
    quantity: subscription.quantity ?? 1,
    chargeAt: subscription.charge_at ?? 0,
  };
}

export function getPlanIdForRazorpay(plan: PlanType): string {
  const planIds: Record<PlanType, string> = {
    free: '',
    pro: process.env.RAZORPAY_PRO_PLAN_ID || 'plan_pro',
    agency: process.env.RAZORPAY_AGENCY_PLAN_ID || 'plan_agency',
  };
  return planIds[plan];
}

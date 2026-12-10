import { useSyncExternalStore } from 'react';

export type SignalListener<T> = (value: T) => void;
export type Unsubscribe = () => void;

interface ComputationTracker {
  onDependencyRead: (signal: Subscribable) => void;
}

interface Subscribable {
  subscribeInternal: (listener: () => void) => Unsubscribe;
}

const trackerStack: ComputationTracker[] = [];
let batchDepth = 0;
const pendingNotifications = new Set<() => void>();

function scheduleNotification(fn: () => void): void {
  if (batchDepth > 0) {
    pendingNotifications.add(fn);
    return;
  }
  fn();
}

/**
 * Group multiple signal updates into a single notification flush.
 */
export function batch(fn: () => void): void {
  batchDepth += 1;
  try {
    fn();
  } finally {
    batchDepth -= 1;
    if (batchDepth === 0 && pendingNotifications.size > 0) {
      const listeners = Array.from(pendingNotifications);
      pendingNotifications.clear();
      for (const listener of listeners) {
        listener();
      }
    }
  }
}

export class Signal<T> implements Subscribable {
  private currentValue: T;
  private readonly typedListeners = new Set<SignalListener<T>>();
  private readonly rawListeners = new Set<() => void>();
  private destroyed = false;

  constructor(initialValue: T) {
    this.currentValue = initialValue;
  }

  get(): T {
    const active = trackerStack[trackerStack.length - 1];
    if (active) {
      active.onDependencyRead(this);
    }
    return this.currentValue;
  }

  peek(): T {
    return this.currentValue;
  }

  set(nextValue: T): void {
    if (this.destroyed || Object.is(this.currentValue, nextValue)) {
      return;
    }
    this.currentValue = nextValue;
    this.notify();
  }

  update(updater: (previous: T) => T): void {
    this.set(updater(this.currentValue));
  }

  subscribe(listener: SignalListener<T>, options?: { immediate?: boolean }): Unsubscribe {
    if (this.destroyed) {
      return () => undefined;
    }
    this.typedListeners.add(listener);
    if (options?.immediate) {
      listener(this.currentValue);
    }
    return () => {
      this.typedListeners.delete(listener);
    };
  }

  subscribeInternal(listener: () => void): Unsubscribe {
    if (this.destroyed) {
      return () => undefined;
    }
    this.rawListeners.add(listener);
    return () => {
      this.rawListeners.delete(listener);
    };
  }

  destroy(): void {
    this.destroyed = true;
    this.typedListeners.clear();
    this.rawListeners.clear();
  }

  protected notify(): void {
    const typed = Array.from(this.typedListeners);
    const raw = Array.from(this.rawListeners);
    const snapshot = this.currentValue;

    for (const listener of raw) {
      scheduleNotification(listener);
    }
    for (const listener of typed) {
      scheduleNotification(() => listener(snapshot));
    }
  }
}

export function createSignal<T>(initialValue: T): Signal<T> {
  return new Signal<T>(initialValue);
}

/**
 * Derived read-only signal that tracks signal reads automatically.
 */
export function createComputed<T>(derive: () => T): Signal<T> {
  let depUnsubscribers: Unsubscribe[] = [];
  let initialized = false;
  let dirty = true;
  let evaluating = false;

  const derived = new Signal<T>(undefined as T);

  const clearDependencies = (): void => {
    for (const unsub of depUnsubscribers) {
      unsub();
    }
    depUnsubscribers = [];
  };

  const evaluate = (): T => {
    if (evaluating) {
      throw new Error('Cyclic dependency detected in VEXEL computed signal');
    }
    evaluating = true;
    clearDependencies();

    const seenDeps = new Set<Subscribable>();
    const tracker: ComputationTracker = {
      onDependencyRead: (dep) => {
        if (!seenDeps.has(dep)) {
          seenDeps.add(dep);
          depUnsubscribers.push(
            dep.subscribeInternal(() => {
              dirty = true;
              const nextVal = evaluate();
              derived.set(nextVal);
            }),
          );
        }
      },
    };

    trackerStack.push(tracker);
    try {
      const value = derive();
      dirty = false;
      initialized = true;
      return value;
    } finally {
      trackerStack.pop();
      evaluating = false;
    }
  };

  const initial = evaluate();
  derived.set(initial);

  const originalGet = derived.get.bind(derived);
  derived.get = (): T => {
    if (!initialized || dirty) {
      const value = evaluate();
      derived.set(value);
    }
    return originalGet();
  };

  const originalDestroy = derived.destroy.bind(derived);
  derived.destroy = (): void => {
    clearDependencies();
    originalDestroy();
  };

  return derived;
}

/**
 * Run a side effect immediately and re-run whenever any tracked signal changes.
 */
export function createEffect(effect: () => void | (() => void)): Unsubscribe {
  let depUnsubscribers: Unsubscribe[] = [];
  let cleanup: void | (() => void);
  let disposed = false;

  const clearDeps = (): void => {
    for (const unsub of depUnsubscribers) {
      unsub();
    }
    depUnsubscribers = [];
  };

  const run = (): void => {
    if (disposed) return;
    if (typeof cleanup === 'function') {
      cleanup();
      cleanup = undefined;
    }
    clearDeps();

    const seenDeps = new Set<Subscribable>();
    const tracker: ComputationTracker = {
      onDependencyRead: (dep) => {
        if (!seenDeps.has(dep)) {
          seenDeps.add(dep);
          depUnsubscribers.push(dep.subscribeInternal(run));
        }
      },
    };

    trackerStack.push(tracker);
    try {
      cleanup = effect();
    } finally {
      trackerStack.pop();
    }
  };

  run();

  return () => {
    disposed = true;
    clearDeps();
    if (typeof cleanup === 'function') {
      cleanup();
    }
  };
}

/**
 * Subscribe a React component to a VEXEL Signal without tearing.
 */
export function useSignal<T>(signal: Signal<T>): T {
  return useSyncExternalStore(
    (onStoreChange) => signal.subscribeInternal(onStoreChange),
    () => signal.peek(),
    () => signal.peek(),
  );
}

/**
 * Named variable store backed by individual signals for fine-grained canvas updates.
 */
export class ReactiveVariableStore {
  private readonly signals = new Map<string, Signal<unknown>>();

  constructor(initialValues: Record<string, unknown> = {}) {
    for (const [key, value] of Object.entries(initialValues)) {
      this.signals.set(key, createSignal<unknown>(value));
    }
  }

  getSignal(key: string): Signal<unknown> {
    let existing = this.signals.get(key);
    if (!existing) {
      existing = createSignal<unknown>(undefined);
      this.signals.set(key, existing);
    }
    return existing;
  }

  get(key: string): unknown {
    return this.getSignal(key).get();
  }

  set(key: string, value: unknown): void {
    this.getSignal(key).set(value);
  }

  snapshot(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, sig] of this.signals.entries()) {
      out[key] = sig.peek();
    }
    return out;
  }

  destroy(): void {
    for (const sig of this.signals.values()) {
      sig.destroy();
    }
    this.signals.clear();
  }
}

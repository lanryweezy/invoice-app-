let paystackPromise: Promise<boolean> | null = null;

/**
 * Lazily loads Paystack Inline JS only when a payment flow is initiated,
 * preventing render-blocking script overhead on initial page load.
 */
export function loadPaystack(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).PaystackPop) return Promise.resolve(true);

  if (!paystackPromise) {
    paystackPromise = new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>('script[src*="js.paystack.co/v1/inline.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(!!(window as any).PaystackPop), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://js.paystack.co/v1/inline.js';
      script.async = true;
      script.onload = () => resolve(!!(window as any).PaystackPop);
      script.onerror = () => {
        paystackPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }

  return paystackPromise;
}

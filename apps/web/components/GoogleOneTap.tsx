import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: Record<string, unknown>) => void;
          prompt: (cb?: (notification: { isDismissedMoment?: () => boolean; getDismissedReason?: () => string }) => void) => void;
          cancel: () => void;
        };
      };
    };
  }
}

const DISMISS_KEY = 'invoiceapp_onetap_dismissed_at';
const COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

let gsiScriptPromise: Promise<boolean> | null = null;

function loadGsiScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.id) return Promise.resolve(true);

  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>('script[src*="accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(!!window.google?.accounts?.id), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(!!window.google?.accounts?.id);
      script.onerror = () => {
        gsiScriptPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }

  return gsiScriptPromise;
}

/**
 * Surfaces the floating Google One Tap ("Continue as ... with Google") prompt
 * for signed-out visitors when VITE_GOOGLE_CLIENT_ID is configured.
 */
export const GoogleOneTap: React.FC = () => {
  const { user, loading, loginWithGoogleIdToken } = useAuth();

  useEffect(() => {
    if (loading || user || !GOOGLE_CLIENT_ID) {
      window.google?.accounts?.id?.cancel();
      return;
    }

    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < COOLDOWN_MS) {
        return;
      }
    } catch {
      // Ignore storage errors
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const loaded = await loadGsiScript();
      if (cancelled || !loaded || !window.google?.accounts?.id) return;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signin',
        use_fedcm_for_prompt: true,
        callback: async (response: { credential?: string }) => {
          if (!response?.credential) return;
          try {
            await loginWithGoogleIdToken(response.credential);
            toast.success('Signed in with Google');
          } catch {
            toast.error('Google One Tap sign-in failed. Please try Sign In.');
          }
        },
      });

      window.google.accounts.id.prompt((notification) => {
        if (notification?.isDismissedMoment?.()) {
          const reason = notification.getDismissedReason?.();
          if (reason === 'credential_returned') return;
          try {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
          } catch {
            // Ignore
          }
        }
      });
    }, 2000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.google?.accounts?.id?.cancel();
    };
  }, [user, loading, loginWithGoogleIdToken]);

  return null;
};

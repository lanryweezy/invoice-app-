export interface LastAuthHint {
  provider: 'google' | 'password';
  email: string;
  displayName?: string;
  lastSignedInAt: number;
}

const STORAGE_KEY = 'invoiceapp_last_auth_v1';

export function saveLastAuthHint(hint: LastAuthHint): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hint));
  } catch {
    // Ignore storage errors (e.g., private browsing)
  }
}

export function getLastAuthHint(): LastAuthHint | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastAuthHint>;
    if (!parsed || !parsed.email || (parsed.provider !== 'google' && parsed.provider !== 'password')) {
      return null;
    }
    return {
      provider: parsed.provider,
      email: parsed.email,
      displayName: parsed.displayName,
      lastSignedInAt: Number(parsed.lastSignedInAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearLastAuthHint(): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

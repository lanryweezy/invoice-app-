/**
 * Extension Point: PaymentMethodStrategy
 *
 * Contract:
 * - Implementors provide a `PaymentMethodStrategy` with an ID (value), name,
 *   icon/code, description, and an optional `isQuickMethod` flag.
 * - The registry provides methods to get all gateways or just the quick methods.
 */
export interface PaymentMethodStrategy {
  value: string;
  name: string;
  icon: string;
  desc: string;
  isQuickMethod?: boolean;
}

const paymentMethodStrategies = new Map<string, PaymentMethodStrategy>();

export function registerPaymentMethod(strategy: PaymentMethodStrategy): void {
  paymentMethodStrategies.set(strategy.value, strategy);
}

export function getAllPaymentMethods(): PaymentMethodStrategy[] {
  return Array.from(paymentMethodStrategies.values());
}

export function getQuickPaymentMethods(): PaymentMethodStrategy[] {
  return Array.from(paymentMethodStrategies.values()).filter(m => m.isQuickMethod);
}

// Register default quick methods (popular in Nigeria)
registerPaymentMethod({ value: 'Bank Transfer', name: 'Bank Transfer (NIP)', icon: 'NIP', desc: 'Direct bank transfer', isQuickMethod: true });
registerPaymentMethod({ value: 'Moniepoint', name: 'Moniepoint', icon: 'MNP', desc: 'Moniepoint transfer / POS', isQuickMethod: true });
registerPaymentMethod({ value: 'Paystack', name: 'Paystack', icon: 'PST', desc: 'Card / USSD / Bank', isQuickMethod: true });
registerPaymentMethod({ value: 'OPay', name: 'OPay', icon: 'OPY', desc: 'OPay transfer / wallet', isQuickMethod: true });
registerPaymentMethod({ value: 'Flutterwave', name: 'Flutterwave', icon: 'FLW', desc: 'Card / Bank / Mobile', isQuickMethod: true });
registerPaymentMethod({ value: 'Cash', name: 'Cash', icon: 'CSH', desc: 'Physical cash', isQuickMethod: true });

// Register additional methods
registerPaymentMethod({ value: 'PalmPay', name: 'PalmPay', icon: 'PLM', desc: 'PalmPay wallet / transfer' });
registerPaymentMethod({ value: 'Remita', name: 'Remita', icon: 'RMT', desc: 'TSA / Corporate' });
registerPaymentMethod({ value: 'Monnify', name: 'Monnify', icon: 'MNF', desc: 'Bank / Card' });
registerPaymentMethod({ value: 'Kora', name: 'Kora', icon: 'KOR', desc: 'Bank transfer' });
registerPaymentMethod({ value: 'Squad', name: 'Squad', icon: 'SQD', desc: 'Instant pay' });
registerPaymentMethod({ value: 'Interswitch', name: 'Interswitch', icon: 'ISW', desc: 'Card / Bank' });
registerPaymentMethod({ value: 'Fincra', name: 'Fincra', icon: 'FNC', desc: 'Business pay' });
registerPaymentMethod({ value: 'Other', name: 'Other', icon: 'OTH', desc: 'Other method' });

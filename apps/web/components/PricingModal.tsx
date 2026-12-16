import React, { useState, useEffect } from 'react';
import { getErrorMessage } from '../utils/error';
import type { SubscriptionPlan } from '../context/AuthContext';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: (planType: 'monthly' | 'yearly', tier?: 'starter' | 'pro') => Promise<boolean>;
  onLogin: () => void;
  user: any;
  currentPlan?: SubscriptionPlan;
  title?: string;
  message?: string;
}

export const PricingModal: React.FC<PricingModalProps> = ({
  isOpen,
  onClose,
  onUpgrade,
  onLogin,
  user,
  currentPlan = 'free',
  title = 'Choose Your Plan',
  message = 'Start free, save your work in the cloud from NGN 990/mo, or go Pro for NRS compliance and automations.',
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [loadingTier, setLoadingTier] = useState<'starter' | 'pro' | null>(null);
  const [error, setError] = useState('');
  const [upgradedTier, setUpgradedTier] = useState<'starter' | 'pro' | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setError('');
      setUpgradedTier(null);
      setLoadingTier(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loadingTier) onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose, loadingTier]);

  if (!isOpen) return null;

  const handleUpgrade = async (tier: 'starter' | 'pro') => {
    if (!user) {
      onLogin();
      return;
    }

    setLoadingTier(tier);
    setError('');
    try {
      const result = await onUpgrade(billingCycle, tier);
      if (result) {
        setUpgradedTier(tier);
      }
    } catch (e) {
      console.error('Upgrade error:', e);
      const msg = getErrorMessage(e);
      if (msg.toLowerCase().includes('paystack')) {
        setError('Payment system failed to load. Please refresh and try again.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoadingTier(null);
    }
  };

  const starterPrice = billingCycle === 'yearly' ? 9900 : 990;
  const proPrice = billingCycle === 'yearly' ? 48000 : 5000;

  if (upgradedTier) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-success-title"
      >
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden text-center p-8">
          <div className="w-14 h-14 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 id="pricing-success-title" className="text-xl font-bold text-slate-900 mb-2">
            Welcome to {upgradedTier === 'starter' ? 'Starter' : 'Pro'}
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            {upgradedTier === 'starter'
              ? 'Cloud save, unlimited clients, receipts, and watermark-free PDFs are now unlocked.'
              : 'All Pro features including NRS MBS clearance, recurring invoices, accounting, SMTP, and webhooks are now unlocked.'}
          </p>
          <button
            onClick={onClose}
            className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-colors text-sm"
          >
            Continue to InvoiceApp
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pricing-modal-title"
      onClick={() => !loadingTier && onClose()}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden my-4 border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex flex-col items-center text-center relative">
          <button
            type="button"
            onClick={onClose}
            disabled={!!loadingTier}
            aria-label="Close pricing modal"
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <h2 id="pricing-modal-title" className="text-xl font-bold text-slate-900 mb-1">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl mb-4">{message}</p>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-semibold ${billingCycle === 'monthly' ? 'text-slate-900' : 'text-slate-400'}`}>
              Monthly
            </span>
            <button
              type="button"
              onClick={() => setBillingCycle((prev) => (prev === 'monthly' ? 'yearly' : 'monthly'))}
              className="relative inline-flex h-6 w-11 items-center rounded-full bg-teal-600 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
              role="switch"
              aria-checked={billingCycle === 'yearly'}
              aria-label="Toggle yearly billing"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  billingCycle === 'yearly' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className={`text-xs font-semibold flex items-center gap-1.5 ${billingCycle === 'yearly' ? 'text-slate-900' : 'text-slate-400'}`}>
              Yearly
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Save up to 20%
              </span>
            </span>
          </div>

          {error && (
            <div role="alert" className="mt-3 w-full max-w-md p-2.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}
        </div>

        {/* 3 Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {/* Free */}
          <div className="p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Free</h3>
              <p className="text-xs text-slate-500 mb-4">Quick one-off PDF invoices</p>
              <div className="mb-5">
                <span className="text-2xl font-extrabold text-slate-900">NGN 0</span>
                <span className="text-xs text-slate-500"> / forever</span>
              </div>
              <ul className="space-y-2 mb-6">
                <Feature text="Unlimited A4 PDF downloads" included />
                <Feature text="7.5% VAT & WHT math" included />
                <Feature text="1-click WhatsApp summary" included />
                <Feature text="Up to 2 saved clients" included />
                <Feature text="Cloud save & multi-device sync" />
                <Feature text="Remove InvoiceApp watermark" />
              </ul>
            </div>
            {!user ? (
              <button
                type="button"
                onClick={onLogin}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors"
              >
                Create Free Account
              </button>
            ) : (
              <div className="text-center text-xs font-semibold text-slate-400 py-2">
                {currentPlan === 'free' ? 'Current Plan' : 'Included'}
              </div>
            )}
          </div>

          {/* Starter (NGN 990) */}
          <div className="p-5 flex flex-col justify-between bg-teal-50/40 relative">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-base font-bold text-teal-800">Starter</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-teal-600 text-white px-2 py-0.5 rounded-full">
                  Best Value
                </span>
              </div>
              <p className="text-xs text-slate-600 mb-4">Save invoices &amp; look pro</p>
              <div className="mb-5">
                <span className="text-2xl font-extrabold text-slate-900">
                  NGN {starterPrice.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500">
                  /{billingCycle === 'yearly' ? 'yr' : 'mo'}
                </span>
              </div>
              <ul className="space-y-2 mb-6">
                <Feature text="Cloud save & sync across devices" included bold />
                <Feature text="Unlimited invoices history" included bold />
                <Feature text="Unlimited clients & profiles" included bold />
                <Feature text="Remove PDF watermark" included bold />
                <Feature text="Automated payment receipts" included bold />
                <Feature text="Live Client Portal + Paystack" included />
              </ul>
            </div>
            <button
              type="button"
              onClick={() => handleUpgrade('starter')}
              disabled={!!loadingTier || currentPlan === 'starter' || currentPlan === 'pro'}
              className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loadingTier === 'starter'
                ? 'Opening Paystack...'
                : currentPlan === 'starter'
                ? 'Current Plan'
                : currentPlan === 'pro'
                ? 'Included in Pro'
                : `Upgrade to Starter — NGN ${starterPrice.toLocaleString()}`}
            </button>
          </div>

          {/* Pro (NGN 5,000) */}
          <div className="p-5 flex flex-col justify-between bg-slate-900 text-white">
            <div>
              <h3 className="text-base font-bold text-white">Pro</h3>
              <p className="text-xs text-slate-400 mb-4">For SMEs, agencies &amp; NRS</p>
              <div className="mb-5">
                <span className="text-2xl font-extrabold text-white">
                  NGN {proPrice.toLocaleString()}
                </span>
                <span className="text-xs text-slate-400">
                  /{billingCycle === 'yearly' ? 'yr' : 'mo'}
                </span>
              </div>
              <ul className="space-y-2 mb-6">
                <Feature text="Everything in Starter" included bold dark />
                <Feature text="Live NRS MBS clearance & QR" included bold dark />
                <Feature text="Recurring invoices" included dark />
                <Feature text="Accounting & expense dashboard" included dark />
                <Feature text="Custom Email (SMTP)" included dark />
                <Feature text="Webhooks, Zapier, Slack & CSV" included dark />
              </ul>
            </div>
            <button
              type="button"
              onClick={() => handleUpgrade('pro')}
              disabled={!!loadingTier || currentPlan === 'pro'}
              className="w-full py-2.5 px-4 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loadingTier === 'pro'
                ? 'Opening Paystack...'
                : currentPlan === 'pro'
                ? 'Current Plan'
                : `Upgrade to Pro — NGN ${proPrice.toLocaleString()}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const Feature: React.FC<{ text: string; included?: boolean; bold?: boolean; dark?: boolean }> = ({
  text,
  included = false,
  bold = false,
  dark = false,
}) => (
  <li className="flex items-start gap-2 text-xs">
    <span
      className={`mt-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
        included
          ? dark
            ? 'bg-teal-500/20 text-teal-400'
            : 'bg-teal-100 text-teal-700'
          : 'bg-slate-100 text-slate-400'
      }`}
    >
      {included ? (
        <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
        </svg>
      )}
    </span>
    <span
      className={
        included
          ? dark
            ? bold
              ? 'text-white font-semibold'
              : 'text-slate-200'
            : bold
            ? 'text-slate-900 font-semibold'
            : 'text-slate-700'
          : 'text-slate-400 line-through'
      }
    >
      {text}
    </span>
  </li>
);

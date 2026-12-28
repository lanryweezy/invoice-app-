import { describe, it, expect } from 'vitest';
import { amountToWords } from './amountInWords';

describe('amountToWords', () => {
  it('formats Nigerian Naira whole amounts cleanly', () => {
    expect(amountToWords(0, 'NGN')).toBe('Zero Naira Only');
    expect(amountToWords(1, 'NGN')).toBe('One Naira Only');
    expect(amountToWords(150000, 'NGN')).toBe('One Hundred and Fifty Thousand Naira Only');
    expect(amountToWords(2450750, 'NGN')).toBe('Two Million, Four Hundred and Fifty Thousand, Seven Hundred and Fifty Naira Only');
  });

  it('formats Naira with Kobo fractions', () => {
    expect(amountToWords(250000.5, 'NGN')).toBe('Two Hundred and Fifty Thousand Naira, Fifty Kobo Only');
    expect(amountToWords(10.01, 'NGN')).toBe('Ten Naira, One Kobo Only');
  });

  it('supports USD, EUR, and GBP singular/plural units', () => {
    expect(amountToWords(1, 'USD')).toBe('One Dollar Only');
    expect(amountToWords(125.05, 'USD')).toBe('One Hundred and Twenty-Five Dollars, Five Cents Only');
    expect(amountToWords(99.01, 'GBP')).toBe('Ninety-Nine Pounds, One Penny Only');
    expect(amountToWords(99.25, 'GBP')).toBe('Ninety-Nine Pounds, Twenty-Five Pence Only');
    expect(amountToWords(42, 'EUR')).toBe('Forty-Two Euros Only');
  });

  it('handles negative or NaN inputs gracefully', () => {
    expect(amountToWords(-500, 'NGN')).toBe('Zero Naira Only');
    expect(amountToWords(Number.NaN, 'NGN')).toBe('Zero Naira Only');
  });
});

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const SCALES = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];

function convertHundreds(n: number): string {
  const parts: string[] = [];
  const hundred = Math.floor(n / 100);
  const rem = n % 100;

  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
  }
  if (rem > 0) {
    if (hundred > 0) parts.push('and');
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const ten = Math.floor(rem / 10);
      const one = rem % 10;
      parts.push(one > 0 ? `${TENS[ten]}-${ONES[one]}` : TENS[ten]);
    }
  }
  return parts.join(' ');
}

function integerToWords(n: number): string {
  if (n === 0) return 'Zero';
  const groups: string[] = [];
  let remaining = Math.floor(n);
  let scaleIdx = 0;

  while (remaining > 0 && scaleIdx < SCALES.length) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const words = convertHundreds(chunk);
      const scale = SCALES[scaleIdx];
      groups.unshift(scale ? `${words} ${scale}` : words);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIdx += 1;
  }

  return groups.join(', ');
}

const CURRENCY_UNITS: Record<string, { majorSingular: string; majorPlural: string; minorSingular: string; minorPlural: string }> = {
  NGN: { majorSingular: 'Naira', majorPlural: 'Naira', minorSingular: 'Kobo', minorPlural: 'Kobo' },
  USD: { majorSingular: 'Dollar', majorPlural: 'Dollars', minorSingular: 'Cent', minorPlural: 'Cents' },
  EUR: { majorSingular: 'Euro', majorPlural: 'Euros', minorSingular: 'Cent', minorPlural: 'Cents' },
  GBP: { majorSingular: 'Pound', majorPlural: 'Pounds', minorSingular: 'Penny', minorPlural: 'Pence' },
};

/**
 * Converts a numeric invoice or receipt amount into formal legal wording
 * expected by Nigerian corporate procurement teams, banks, and MDAs.
 */
export function amountToWords(amount: number, currency: string = 'NGN'): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const roundedCents = Math.round(safe * 100);
  const whole = Math.floor(roundedCents / 100);
  const fraction = roundedCents % 100;

  const units = CURRENCY_UNITS[currency.toUpperCase()] || {
    majorSingular: currency.toUpperCase(),
    majorPlural: currency.toUpperCase(),
    minorSingular: 'Cent',
    minorPlural: 'Cents',
  };

  const majorWord = `${integerToWords(whole)} ${whole === 1 ? units.majorSingular : units.majorPlural}`;

  if (fraction === 0) {
    return `${majorWord} Only`;
  }

  const minorWord = `${integerToWords(fraction)} ${fraction === 1 ? units.minorSingular : units.minorPlural}`;
  return `${majorWord}, ${minorWord} Only`;
}

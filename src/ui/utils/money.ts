/** "$29.99" → 2999. Integer cents avoid float rounding in sums. (Shop prices are below $1,000: no separators.) */
export function toCents(text: string): number {
  const match = text.match(/\$(\d+)(?:\.(\d{1,2}))?/);
  if (!match) throw new Error(`No dollar amount in "${text}"`);
  const [, dollars, fraction = '0'] = match;
  return Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
}

/** 2999 → "$29.99" */
export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

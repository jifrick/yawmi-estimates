export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'CAD', 'AUD'];

export function money(cents, currency = 'INR') {
  const code = CURRENCIES.includes(currency) ? currency : 'INR';
  return new Intl.NumberFormat('en', { style: 'currency', currency: code }).format(cents / 100);
}

export function calculate(items, discountPercent = 0, taxPercent = 0) {
  const discount = Number(discountPercent);
  const tax = Number(taxPercent);
  if (![discount, tax].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) throw new Error('Discount and tax must be between 0% and 100%.');
  const lines = items.map(item => {
    const quantity = Number(item.quantity);
    const rate = Number(item.rate);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000 || !Number.isFinite(rate) || rate < 0 || rate > 100000000) throw new Error('Check the quantity and rate of every item.');
    const rateCents = Math.round((rate + Number.EPSILON) * 100);
    return { ...item, quantity, rateCents, amountCents: Math.round(quantity * rateCents) };
  });
  const subtotalCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  const discountCents = Math.round(subtotalCents * Math.round(discount * 100) / 10000);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = Math.round(taxableCents * Math.round(tax * 100) / 10000);
  return { lines, subtotalCents, discountCents, taxCents, totalCents: taxableCents + taxCents };
}


import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, money } from './calc.mjs';

test('discount is applied before tax and line amounts keep cents', () => {
  const result = calculate([{ description: 'Design', quantity: 2, rate: 125.25 }, { description: 'Support', quantity: 1.5, rate: 100 }], 10, 18);
  assert.deepEqual([result.subtotalCents, result.discountCents, result.taxCents, result.totalCents], [40050, 4005, 6488, 42533]);
});

test('zero value line and full discount are valid', () => {
  const result = calculate([{ quantity: 1, rate: 0 }, { quantity: 1, rate: 150 }], 100, 18);
  assert.equal(result.totalCents, 0);
});

test('invalid prices and percentages cannot produce a quote', () => {
  assert.throws(() => calculate([{ quantity: 1, rate: -2 }]), /quantity and rate/);
  assert.throws(() => calculate([{ quantity: 1, rate: 2 }], 101), /Discount and tax/);
  assert.throws(() => calculate([{ quantity: 0, rate: 2 }]), /quantity and rate/);
});

test('currency formatting supports INR and USD', () => {
  assert.match(money(12550, 'INR'), /125\.50/);
  assert.match(money(12550, 'USD'), /125\.50/);
});


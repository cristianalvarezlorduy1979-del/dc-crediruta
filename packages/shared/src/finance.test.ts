import assert from 'node:assert';
import { simulateLoan, calculateLateFee } from './finance';

// Test 1: Interés simple diario (20 cuotas, 20%)
const simple = simulateLoan({
  principal: 1000,
  interestRate: 20,
  interestType: 'SIMPLE',
  frequency: 'DAILY',
  termCount: 20,
  startDate: '2026-01-01',
  skipSundays: true,
});
assert.strictEqual(simple.totalInterest, 200);
assert.strictEqual(simple.totalAmount, 1200);
assert.strictEqual(simple.installmentAmount, 60);
assert.strictEqual(simple.installments.length, 20);
assert.strictEqual(simple.installments[19].remainingBalance, 0);

// Test 2: Sistema Francés mensual (12 cuotas, 5% mensual)
const french = simulateLoan({
  principal: 10000,
  interestRate: 5,
  interestType: 'FRANCES',
  frequency: 'MONTHLY',
  termCount: 12,
  startDate: '2026-01-01',
  skipSundays: false,
});
assert.strictEqual(french.installments.length, 12);
assert.strictEqual(french.installments[11].remainingBalance, 0);
assert.ok(french.totalInterest > 3000 && french.totalInterest < 4000);

// Test 3: Mora por porcentaje diario con días de gracia
const late = calculateLateFee({
  dueDate: '2026-01-10',
  referenceDate: '2026-01-15',
  pendingAmount: 100,
  lateFeeType: 'PERCENT_DAILY',
  lateFeeValue: 1,
  graceDays: 1,
});
assert.strictEqual(late.daysLate, 5);
assert.strictEqual(late.effectiveDaysLate, 4);
assert.strictEqual(late.lateFee, 4);

console.log('Todos los tests del motor financiero pasaron correctamente.');

import assert from 'node:assert/strict';
import test from 'node:test';
import { PaymentValidationError, priceToCents, validatePaymentRequest } from '../src/service/paymentValidation';

test('converts real decimal prices to integer cents', () => {
  assert.equal(priceToCents(12.9), 1290);
  assert.equal(priceToCents(0.01), 1);
});

test('rejects invalid monetary precision and values', () => {
  assert.throws(() => priceToCents(12.901), PaymentValidationError);
  assert.throws(() => priceToCents(Number.NaN), PaymentValidationError);
  assert.throws(() => priceToCents(Number.POSITIVE_INFINITY), PaymentValidationError);
  assert.throws(() => priceToCents(-1), PaymentValidationError);
  assert.equal(priceToCents(21_474_836.47), 2_147_483_647);
  assert.throws(() => priceToCents(21_474_836.48), PaymentValidationError);
});

test('validates the payment request and sums cents without float arithmetic', () => {
  const request = validatePaymentRequest({
    items: [
      { description: 'Produto A', quantity: 2, unit_price: 12.9 },
      { description: 'Produto B', quantity: 3, unit_price: 0.01 },
    ],
    customer: { name: ' Cliente ', email: 'CLIENTE@EXEMPLO.COM' },
    return_url: 'https://example.com/paid',
  });

  assert.equal(request.totalCents, 2583);
  assert.equal(request.customer.name, 'Cliente');
  assert.equal(request.customer.email, 'cliente@exemplo.com');
  assert.equal(request.externalReference, undefined);
});

test('rejects invalid quantities, email, and return URLs', () => {
  const base = {
    items: [{ description: 'Produto', quantity: 1, unit_price: 12.9 }],
    customer: { name: 'Cliente', email: 'cliente@example.com' },
  };

  assert.throws(
    () => validatePaymentRequest({ ...base, items: [{ ...base.items[0], quantity: 0 }] }),
    PaymentValidationError
  );
  assert.throws(
    () => validatePaymentRequest({ ...base, customer: { ...base.customer, email: 'inválido' } }),
    PaymentValidationError
  );
  assert.throws(
    () => validatePaymentRequest({ ...base, return_url: 'javascript:alert(1)' }),
    PaymentValidationError
  );
});

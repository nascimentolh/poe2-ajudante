const assert = require('assert');
const { fmtPrice } = require('./precos');

const rates = { exalted: 1787, chaos: 4.72 };
assert.strictEqual(fmtPrice(2.5, rates), '2,5 div (≈ 4.468 ex)');
assert.strictEqual(fmtPrice(1 / 1787, rates), '1 ex');
assert.strictEqual(fmtPrice(12548, rates), '12.548 div');

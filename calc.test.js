const test = require('node:test');
const assert = require('node:assert/strict');
const { monthlyTax, calculate, annualTax } = require('./calc.js');

const cases = [
  // monthly gross, current tax, Budget 2027 proposed tax
  [150000, 0, 0],
  [250000, 8000, 6250],
  [500000, 86000, 70250]
];

for (const [gross, now, proposed] of cases) {
  test(`${gross} → tax ${now} now / ${proposed} proposed`, () => {
    assert.equal(monthlyTax(gross, 'current'), now);
    assert.equal(monthlyTax(gross, 'proposed'), proposed);
  });
}

test('take-home = gross − EPF 8% − tax', () => {
  const r = calculate(250000);
  assert.equal(r.epf, 20000);
  assert.equal(r.current.takeHome, 250000 - 20000 - 8000);
  assert.equal(r.proposed.takeHome, 250000 - 20000 - 6250);
  assert.equal(r.saveMonthly, 1750);
  assert.equal(r.saveYearly, 21000);
});

test('employer EPF 12% and ETF 3% are info only', () => {
  const r = calculate(100000);
  assert.equal(r.employerEpf, 12000);
  assert.equal(r.etf, 3000);
  assert.equal(r.current.takeHome, 92000);
});

test('band rows add up to the total and to the income', () => {
  const a = annualTax(6000000, 'proposed');
  const sumTax = a.rows.reduce((s, r) => s + r.tax, 0);
  const sumAmt = a.rows.reduce((s, r) => s + r.amount, 0);
  assert.equal(sumTax, a.total);
  assert.equal(sumAmt, 6000000);
});

test('zero, negative and junk input give zero', () => {
  for (const v of [0, -5000, 'abc', undefined]) {
    const r = calculate(v);
    assert.equal(r.current.monthlyTax, 0);
    assert.equal(r.proposed.takeHome, 0);
  }
});

test('noEpf: EPF, employer EPF and ETF are all zero', () => {
  const r = calculate(250000, { noEpf: true });
  assert.equal(r.noEpf, true);
  assert.equal(r.epf, 0);
  assert.equal(r.employerEpf, 0);
  assert.equal(r.etf, 0);
});

test('noEpf: take-home = gross − tax, tax unchanged', () => {
  const r = calculate(250000, { noEpf: true });
  assert.equal(r.current.monthlyTax, 8000);
  assert.equal(r.proposed.monthlyTax, 6250);
  assert.equal(r.current.takeHome, 250000 - 8000);
  assert.equal(r.proposed.takeHome, 250000 - 6250);
  assert.equal(r.saveMonthly, 1750);
  assert.equal(r.saveYearly, 21000);
});

test('noEpf is off by default and for falsy options', () => {
  for (const opts of [undefined, {}, { noEpf: false }, null]) {
    const r = calculate(100000, opts);
    assert.equal(r.noEpf, false);
    assert.equal(r.epf, 8000);
    assert.equal(r.employerEpf, 12000);
    assert.equal(r.etf, 3000);
  }
});

test('noEpf with zero or junk input still gives zero', () => {
  for (const v of [0, -5000, 'abc']) {
    const r = calculate(v, { noEpf: true });
    assert.equal(r.epf, 0);
    assert.equal(r.current.takeHome, 0);
  }
});

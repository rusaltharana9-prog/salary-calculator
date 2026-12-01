/* Sri Lankan salary take-home calculator: pure tax logic.
   Works in the browser (window.LKTax) and in Node (require('./calc.js')).
   Rates are whole percents so that band maths stays exact in floating point. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LKTax = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const REGIMES = {
    // APIT / personal income tax from 1 April 2025
    current: {
      relief: 1800000,
      bands: [[1000000, 6], [500000, 18], [500000, 24], [500000, 30], [Infinity, 36]]
    },
    // Budget 2027 proposal (not law until enacted)
    proposed: {
      relief: 1950000,
      bands: [[850000, 6], [600000, 12], [600000, 18], [600000, 24], [600000, 30], [Infinity, 36]]
    }
  };

  const EPF_EMPLOYEE = 8, EPF_EMPLOYER = 12, ETF = 3;

  const round2 = n => Math.round(n * 100) / 100;

  /** Annual tax on an annual gross income, with a band-by-band breakdown. */
  function annualTax(annualIncome, regime) {
    const r = typeof regime === 'string' ? REGIMES[regime] : regime;
    if (!r) throw new Error('Unknown regime: ' + regime);
    const income = Math.max(0, Number(annualIncome) || 0);
    const rows = [];
    const relief = Math.min(income, r.relief);
    rows.push({ kind: 'relief', size: r.relief, rate: 0, amount: relief, tax: 0 });
    let left = income - relief, total = 0;
    r.bands.forEach(([size, rate], i) => {
      const amount = Math.min(left, size);
      const tax = (amount * rate) / 100;
      left -= amount;
      total += tax;
      rows.push({ kind: size === Infinity ? 'balance' : 'next', size, rate, amount, tax, index: i });
    });
    return { total: round2(total), rows };
  }

  /** Monthly tax for a monthly gross salary (annualise × 12, apply bands, ÷ 12). */
  function monthlyTax(monthlyGross, regime) {
    return round2(annualTax(monthlyGross * 12, regime).total / 12);
  }

  /** Everything the page shows for one monthly gross salary.
      opts.noEpf: government / pensionable employee with no EPF or ETF at all. */
  function calculate(monthlyGross, opts) {
    const gross = Math.max(0, Number(monthlyGross) || 0);
    const noEpf = !!(opts && opts.noEpf);
    const pct = rate => (noEpf ? 0 : round2((gross * rate) / 100));
    const epf = pct(EPF_EMPLOYEE);
    const side = key => {
      const a = annualTax(gross * 12, key);
      const tax = round2(a.total / 12);
      return {
        monthlyTax: tax,
        annualTax: a.total,
        takeHome: round2(gross - epf - tax),
        effectiveRate: gross ? tax / gross : 0,
        rows: a.rows
      };
    };
    const current = side('current'), proposed = side('proposed');
    const saveMonthly = round2(current.monthlyTax - proposed.monthlyTax);
    return {
      gross,
      noEpf,
      epf,
      employerEpf: pct(EPF_EMPLOYER),
      etf: pct(ETF),
      current,
      proposed,
      saveMonthly,
      saveYearly: round2(current.annualTax - proposed.annualTax)
    };
  }

  return { REGIMES, annualTax, monthlyTax, calculate };
});

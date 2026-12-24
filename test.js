// Run with: node test.js
const assert = require('node:assert');
const { compound, retirement } = require('./calc.js');
const near = (a, b, tolerance = 0.01) => assert(Math.abs(a - b) < tolerance, `${a} is not close to ${b}`);

// Compound interest: closed-form results
near(compound({ initial: 1000, monthly: 0, rate: 0.05, perYear: 1, months: 120 }).at(-1).balance, 1000 * 1.05 ** 10);
near(compound({ initial: 0, monthly: 100, rate: 0.06, perYear: 12, months: 12 }).at(-1).balance, 100 * (1.005 ** 12 - 1) / 0.005);
near(compound({ initial: 500, monthly: 10, rate: 0, perYear: 12, months: 7 }).at(-1).balance, 570);

// Retirement
const plan = { age: 35, retireAge: 65, endAge: 95, savings: 50000, monthly: 500, spending: 60000, income: 20000, incomeAge: 67, rateBefore: 0.07, rateAfter: 0.05, inflation: 0.03 };
const r = retirement(plan);
assert(r.runsOut > 360);
// Saving the suggested amount hits the target and lasts exactly to endAge.
const funded = retirement({ ...plan, monthly: r.monthlyNeeded });
near(funded.projected, r.target);
near(funded.rows.at(-1).balance, 0);
assert.equal(funded.runsOut, -1);
// No real growth: 30 years of $60k, less $20k for the 28 years from age 67.
near(retirement({ ...plan, rateBefore: 0.03, rateAfter: 0.03 }).target, 60000 * 30 - 20000 * 28);

console.log('All checks passed');

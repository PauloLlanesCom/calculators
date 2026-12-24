// Run with: node test.js
const assert = require('node:assert');
const { compound, coastFire, retirement } = require('./calc.js');
const near = (a, b, tolerance = 0.01) => assert(Math.abs(a - b) < tolerance, `${a} is not close to ${b}`);

// Compound interest: closed-form results
near(compound({ initial: 1000, monthly: 0, rate: 0.05, perYear: 1, months: 120 }).at(-1).balance, 1000 * 1.05 ** 10);
near(compound({ initial: 0, monthly: 100, rate: 0.06, perYear: 12, months: 12 }).at(-1).balance, 100 * (1.005 ** 12 - 1) / 0.005);
near(compound({ initial: 500, monthly: 10, rate: 0, perYear: 12, months: 7 }).at(-1).balance, 570);

// CoastFIRE
const coast = { age: 35, retireAge: 65, savings: 100000, monthly: 2000, spending: 40000, rate: 0.07, inflation: 0.03, withdrawal: 0.04 };
const c = coastFire(coast);
near(c.target, 1e6);
near(c.rows[0].needed, 1e6 / (1.07 / 1.03) ** 30);
// Stopping at the coast point reaches the target; stopping a month earlier does not.
const stopAt = m => c.rows[m].balance * (1.07 / 1.03) ** ((360 - m) / 12);
assert(c.reached > 0 && stopAt(c.reached) >= c.target && stopAt(c.reached - 1) < c.target);
near(c.ifStopped, stopAt(0));
assert.equal(coastFire({ ...coast, savings: 1e6 }).reached, 0);
const short = coastFire({ ...coast, savings: 0, monthly: 10 });
assert.equal(short.reached, -1);
near(coastFire({ ...coast, savings: 0, monthly: short.monthlyNeeded }).rows.at(-1).balance, c.target);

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

// Pure math, shared by the pages and test.js. Rates are annual fractions (0.07 = 7%).
const monthlyRate = annual => (1 + annual) ** (1 / 12) - 1;
const realRate = (annual, inflation) => (1 + annual) / (1 + inflation) - 1;

// Month-end contribution needed to grow `savings` into `target` over n months at monthly rate i.
function monthlyNeeded(target, savings, i, n) {
  const growth = (1 + i) ** n;
  const annuity = Math.abs(i) < 1e-12 ? n : (growth - 1) / i;
  return Math.max(0, (target - savings * growth) / annuity);
}

// perYear: how many times a year interest compounds. Contributions are made at month end.
function compound({ initial, monthly, rate, perYear, months }) {
  const i = (1 + rate / perYear) ** (perYear / 12) - 1;
  const rows = [{ balance: initial, contributed: initial }];
  for (let m = 1; m <= months; m++) {
    const p = rows[m - 1];
    rows.push({ balance: p.balance * (1 + i) + monthly, contributed: p.contributed + monthly });
  }
  return rows;
}

// Everything in today's dollars. reached = first month the savings can grow to the target alone, or -1.
function coastFire({ age, retireAge, savings, monthly, spending, rate, inflation, withdrawal }) {
  const n = (retireAge - age) * 12;
  const i = monthlyRate(realRate(rate, inflation));
  const target = spending / withdrawal;
  const rows = [];
  for (let m = 0, balance = savings; m <= n; m++) {
    rows.push({ balance, needed: target / (1 + i) ** (n - m) });
    balance = balance * (1 + i) + monthly;
  }
  return {
    target, rows,
    reached: rows.findIndex(r => r.balance >= r.needed - 0.005),
    ifStopped: savings * (1 + i) ** n,
    monthlyNeeded: monthlyNeeded(target, savings, i, n),
  };
}

// Everything in today's dollars. Withdrawals are made at the start of each month.
function retirement({ age, retireAge, endAge, savings, monthly, spending, income, incomeAge, rateBefore, rateAfter, inflation }) {
  const start = (retireAge - age) * 12;
  const end = (endAge - age) * 12;
  const before = monthlyRate(realRate(rateBefore, inflation));
  const after = monthlyRate(realRate(rateAfter, inflation));
  const withdrawal = m => Math.max(0, spending - (m >= (incomeAge - age) * 12 ? income : 0)) / 12;

  // Work backwards from $0 at endAge to find what is needed at each month of retirement.
  const needed = Array(end + 1).fill(null);
  needed[end] = 0;
  for (let m = end - 1; m >= start; m--) needed[m] = needed[m + 1] / (1 + after) + withdrawal(m);

  const rows = [];
  let runsOut = -1;
  for (let m = 0, balance = savings; m <= end; m++) {
    rows.push({ balance, needed: needed[m] });
    if (m < start) balance = balance * (1 + before) + monthly;
    else {
      if (m < end && runsOut < 0 && balance < withdrawal(m) - 0.005) runsOut = m;
      balance = Math.max(0, balance - withdrawal(m)) * (1 + after);
    }
  }
  return {
    rows, runsOut,
    target: needed[start],
    projected: rows[start].balance,
    monthlyNeeded: monthlyNeeded(needed[start], savings, before, start),
  };
}

if (typeof module !== 'undefined') module.exports = { compound, coastFire, retirement };

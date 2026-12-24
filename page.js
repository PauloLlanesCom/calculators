// Shared page behaviour: read the form, show the results, draw the chart.
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usdShort = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const COLORS = ['#2a68b8', '#c2571a'];

function duration(months) {
  const part = (n, unit) => n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '';
  return [part(Math.floor(months / 12), 'year'), part(months % 12, 'month')].filter(Boolean).join(' ') || '0 months';
}

function el(tag, text = '', attrs = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
}

function svg(tag, attrs, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  node.textContent = text;
  return node;
}

// calculate(values) returns { headline, results: [[label, value]], chart }.
// check(values) returns [fieldName, message] when fields conflict.
function setup(calculate, check = () => null) {
  const form = document.querySelector('form');
  const output = document.getElementById('output');
  const headline = document.getElementById('headline');
  const details = document.getElementById('details');
  const fields = [...form.elements].filter(f => f.name);
  let chart;

  // Keep what the user typed while they move between pages. Lasts until the tab is closed.
  // Browsers can block storage; the calculator still works without it.
  function save() {
    try {
      sessionStorage.setItem(location.pathname, JSON.stringify(Object.fromEntries(fields.map(f => [f.name, f.value]))));
    } catch {}
  }
  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(location.pathname)) ?? {};
      fields.forEach(f => { if (f.name in saved) f.value = saved[f.name]; });
    } catch {}
  }

  function update() {
    fields.forEach(f => f.setCustomValidity(''));
    const values = Object.fromEntries(fields.map(f => [f.name, f.type === 'number' ? f.valueAsNumber : f.value]));
    if (form.checkValidity()) {
      const conflict = check(values);
      if (conflict) fields.find(f => f.name === conflict[0]).setCustomValidity(conflict[1]);
    }
    const bad = fields.find(f => !f.validity.valid);
    details.hidden = !!bad;
    output.classList.toggle('error', !!bad);
    if (bad) {
      headline.textContent = `${bad.labels[0].textContent}: ${bad.validationMessage}`;
      return;
    }
    const result = calculate(values);
    headline.textContent = result.headline;
    document.getElementById('results').replaceChildren(...result.results.map(([label, value]) => {
      const tr = el('tr');
      tr.append(el('th', label, { scope: 'row' }), el('td', value));
      return tr;
    }));
    chart = result.chart;
    drawChart(chart);
    drawTable(chart);
  }

  form.addEventListener('input', () => { save(); update(); });
  form.addEventListener('submit', e => e.preventDefault());
  addEventListener('pageshow', () => { restore(); update(); }); // also runs on Back and Forward
  addEventListener('resize', () => { if (chart && !details.hidden) drawChart(chart); });
}

// Round step (1, 2 or 5 x 10^n) giving at most `count` intervals.
function niceStep(range, count) {
  const raw = range / count;
  const base = 10 ** Math.floor(Math.log10(raw));
  return base * [1, 2, 5, 10].find(k => k * base >= raw);
}

// chart: { rows, series: [[key, name]], x: rowIndex => number, xLabel, mark?: { index, label } }
function drawChart({ rows, series, x, xLabel, mark }) {
  const box = document.getElementById('chart');
  const W = Math.max(280, box.clientWidth), H = 320;
  const L = 62, R = 14, T = 26, B = 44;
  const last = rows.length - 1;
  const x0 = x(0), x1 = x(last);
  const top = Math.max(1, ...rows.flatMap(r => series.map(([k]) => r[k] ?? 0)));
  const yStep = niceStep(top, 5);
  const yMax = Math.ceil(top / yStep) * yStep;
  const px = i => L + (x(i) - x0) / (x1 - x0) * (W - L - R);
  const py = v => H - B - v / yMax * (H - T - B);

  const root = svg('svg', { width: W, height: H, role: 'img', 'aria-label': `Line chart of ${series.map(s => s[1]).join(' and ')}. Figures are in the table below.` });
  for (let k = 0; k * yStep <= yMax * 1.0001; k++) {
    const y = py(k * yStep);
    root.append(svg('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: k ? '#ddd' : '#666' }),
      svg('text', { x: L - 6, y: y + 4, 'text-anchor': 'end' }, usdShort.format(k * yStep)));
  }
  const xStep = Math.max(1, niceStep(x1 - x0, W < 450 ? 5 : 10));
  for (let v = Math.ceil(x0 / xStep) * xStep; v <= x1; v += xStep) {
    root.append(svg('text', { x: L + (v - x0) / (x1 - x0) * (W - L - R), y: H - B + 18, 'text-anchor': 'middle' }, v));
  }
  root.append(svg('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle' }, xLabel));

  if (mark) {
    const mx = px(mark.index);
    const anchor = mx < W / 3 ? 'start' : mx > W * 2 / 3 ? 'end' : 'middle';
    root.append(svg('line', { x1: mx, x2: mx, y1: T - 6, y2: H - B, stroke: '#666', 'stroke-dasharray': '2 3' }),
      svg('text', { x: mx, y: 13, 'text-anchor': anchor }, mark.label));
  }
  series.forEach(([key], s) => {
    const points = rows.map((r, i) => r[key] == null ? null : `${px(i).toFixed(1)},${py(r[key]).toFixed(1)}`).filter(Boolean);
    root.append(svg('polyline', { points: points.join(' '), fill: 'none', stroke: COLORS[s], 'stroke-width': 2, 'stroke-dasharray': s ? '7 4' : 'none' }));
  });

  const cursor = svg('line', { y1: T, y2: H - B, stroke: '#333', visibility: 'hidden' });
  const dots = series.map((_, s) => svg('circle', { r: 4, fill: COLORS[s], stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }));
  root.append(cursor, ...dots);
  const tip = el('div', '', { class: 'tip', hidden: '' });

  root.addEventListener('pointermove', e => {
    const at = (e.clientX - root.getBoundingClientRect().left - L) / (W - L - R);
    const i = Math.round(Math.min(1, Math.max(0, at)) * last);
    cursor.setAttribute('x1', px(i));
    cursor.setAttribute('x2', px(i));
    cursor.setAttribute('visibility', 'visible');
    tip.replaceChildren(el('b', `${xLabel}: ${+x(i).toFixed(1)}`));
    series.forEach(([key, name], s) => {
      const v = rows[i][key];
      dots[s].setAttribute('visibility', v == null ? 'hidden' : 'visible');
      if (v == null) return;
      dots[s].setAttribute('cx', px(i));
      dots[s].setAttribute('cy', py(v));
      tip.append(el('div', `${name}: ${usd.format(v)}`));
    });
    tip.hidden = false;
    tip.style.left = `${px(i) < W / 2 ? px(i) + 10 : px(i) - tip.offsetWidth - 10}px`;
  });
  root.addEventListener('pointerleave', () => {
    tip.hidden = true;
    [cursor, ...dots].forEach(n => n.setAttribute('visibility', 'hidden'));
  });

  const legend = el('div', '', { class: 'legend' });
  series.forEach(([, name], s) => {
    const item = el('span');
    const swatch = svg('svg', { width: 26, height: 10, 'aria-hidden': 'true' });
    swatch.append(svg('line', { x1: 0, x2: 26, y1: 5, y2: 5, stroke: COLORS[s], 'stroke-width': 2, 'stroke-dasharray': s ? '7 4' : 'none' }));
    item.append(swatch, ` ${name}`);
    legend.append(item);
  });
  const plot = el('div', '', { class: 'plot' });
  plot.append(root, tip);
  box.replaceChildren(legend, plot);
}

function drawTable({ rows, series, x, xLabel, everyMonth }) {
  const head = el('tr');
  head.append(...[xLabel, ...series.map(s => s[1])].map(t => el('th', t, { scope: 'col' })));
  const body = rows.flatMap((r, i) => {
    if (!everyMonth && i % 12 && i !== rows.length - 1) return [];
    const tr = el('tr');
    tr.append(el('td', +x(i).toFixed(1)), ...series.map(([k]) => el('td', r[k] == null ? '–' : usd.format(r[k]))));
    return [tr];
  });
  document.getElementById('table').replaceChildren(head, ...body);
}

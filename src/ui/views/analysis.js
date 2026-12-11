/** Pantalla Análisis: situación real del mes, categorías y evolución de gastos. */
import { KINDS, PALETTE } from '../../config/constants.js';
import { groupOf } from '../../domain/accessors.js';
import { accumulatedSum, expenses, groupBy, ingresos } from '../../domain/reports.js';
import { cardDebts, monthSummary } from '../../domain/summary.js';
import { cuotas } from '../../domain/installments.js';
import { S, view } from '../ctx.js';
import { $app, openSheet } from '../dom.js';
import { ICON } from '../icons.js';
import { head, pill, tabsHtml } from '../widgets.js';
import { curYm, monthName, monthOnly, monthShort, shiftYm } from '../../utils/dates.js';
import { cap, esc, fmt, fmtNum } from '../../utils/format.js';
import { sum } from '../../utils/math.js';

export const baseItems = m => view.catMode === 'out' ? expenses(S(), m, view.basis) : ingresos(S(), m);

export const keyFn = () => (view.catMode === 'out' && view.dim === 'group')
  ? (i => groupOf(S(), i.cat))
  : (i => i.cat);

export function histHtml(fn) {
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(shiftYm(view.ym, -i));
  const vals = months.map(m => sum(baseItems(m).filter(fn).map(i => i.amount)));
  const mx = Math.max(1, ...vals), col = view.catMode === 'out' ? 'var(--out)' : 'var(--in)';
  return `<div class="trend analysis-trend" style="height:130px">${months.map((m, i) => `
    <div class="m">
      <div class="trend-value">${vals[i] ? esc(compactMoney(vals[i])) : '$0'}</div>
      <div class="bars"><i style="height:${vals[i] / mx * 100}%;background:${col}"></i></div>
      <small>${esc(monthShort(m))}</small>
    </div>`).join('')}</div>`;
}

/** Valores de consumo: pagos de resumen excluidos; compras con tarjeta se devengan por cuota del mes. */
const monthFlows = ym => {
  const c = monthSummary(S(), ym, 'cuota', 'out');
  return { income: c.tIn, cash: c.contado, card: c.cuotasMes, total: c.contado + c.cuotasMes };
};

const futureCommitments = ym => sum(cuotas(S()).filter(x => x.due > ym && !x.done).map(x => x.amount));

function compactMoney(value) {
  const n = Math.abs(Number(value) || 0);
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M';
  if (n >= 10_000) return '$' + Math.round(n / 1_000) + ' k';
  if (n >= 1_000) return '$' + (n / 1_000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' k';
  return '$' + Math.round(n).toLocaleString('es-AR');
}

function comparisonHtml(ym, total) {
  const previousYm = shiftYm(ym, -1), previous = monthFlows(previousYm).total;
  const delta = previous > 0 ? ((total - previous) / previous) * 100 : null;
  const status = delta === null ? 'Sin base de comparación' : `${delta <= 0 ? '↓' : '↑'} ${Math.abs(Math.round(delta))}%`;
  const tone = delta === null ? 'muted' : delta <= 0 ? 'pos' : 'neg';
  return `<div class="block analysis-comparison">
    <div class="analysis-comparison-head">
      <div><b>Comparación mensual</b><small>Consumo total · ${esc(monthOnly(previousYm))} vs. ${esc(monthOnly(ym))}</small></div>
      <span class="analysis-delta ${tone}">${status}</span>
    </div>
    <div class="line"><span>Mes seleccionado</span><b class="neg">${fmt(total)}</b></div>
    <div class="line"><span>Mes anterior</span><b>${fmt(previous)}</b></div>
  </div>`;
}

export function anSummary(c) {
  const ym = c.ym;
  const cash = c.contado;
  const card = c.cuotasMes;
  const total = cash + card;
  const income = c.tIn;
  const cashBalance = income - cash;
  const future = futureCommitments(ym);

  return `<div class="sh" style="margin-top:4px"><h2>Tu situación del mes</h2></div>
    <div class="hint analysis-intro">Movimientos registrados en ${esc(monthOnly(ym))}. Los ingresos no incluyen importes futuros que todavía no cobraste.</div>

    <div class="analysis-metrics">
      <div class="metric-card"><span>Ingresos registrados</span><b class="pos">${fmt(income)}</b><small>Dinero que efectivamente entró</small></div>
      <div class="metric-card"><span>Gastos en efectivo</span><b class="neg">${fmt(cash)}</b><small>Salidas directas de dinero</small></div>
      <div class="metric-card"><span>Consumos con tarjeta</span><b class="neg">${fmt(card)}</b><small>Cuotas que corresponden al mes</small></div>
      <div class="metric-card"><span>Cuotas futuras</span><b class="neg">${fmt(future)}</b><small>Compromisos de meses siguientes</small></div>
    </div>

    <div class="block analysis-cash-balance">
      <div class="lbl2">Balance de movimientos en efectivo</div>
      <div class="big2 ${cashBalance >= 0 ? 'pos' : 'neg'}">${fmt(cashBalance)}</div>
      <div class="note">Ingresos registrados − gastos en efectivo. No incluye saldo inicial ni consumos con tarjeta; no representa el saldo bancario.</div>
    </div>

    <button class="row block analysis-commitment-link" data-act="gotabmonth" data-id="cards">
      <span class="ico">${ICON.card || ICON.up}</span>
      <span class="main"><span class="t">Compromisos de tarjetas del mes</span><span class="s">Cuotas y consumos correspondientes a ${esc(monthOnly(ym))}</span></span>
      <span class="amt neg">${fmt(card)}</span><span aria-hidden="true">›</span>
    </button>

    <div class="block analysis-total">
      <div class="lbl2">Consumo total del mes</div>
      <div class="big2 neg">${fmt(total)}</div>
      <div class="stackbar" role="img" aria-label="Consumo del mes: ${fmt(cash)} en efectivo y ${fmt(card)} en tarjetas">
        <i style="width:${total ? cash / total * 100 : 0}%;background:var(--out)"></i>
        <i style="width:${total ? card / total * 100 : 0}%;background:var(--out);opacity:.52"></i>
      </div>
      <div class="line"><span>Efectivo</span><b class="neg">${fmt(cash)}</b></div>
      <div class="line"><span>Tarjetas del mes</span><b class="neg">${fmt(card)}</b></div>
      <div class="note">Se cuenta cada consumo una sola vez. Los pagos de resúmenes de categoría «Tarjeta» o «Tarjetas» se conservan en Movimientos, pero no se suman como gastos.</div>
    </div>

    ${comparisonHtml(ym, total)}`;
}

export function anCats(c) {
  const byCat = {};
  c.out.forEach(i => {
    const key = view.dim === 'group' ? groupOf(S(), i.cat) : i.cat;
    const row = byCat[key] || (byCat[key] = { cash: 0, card: 0, total: 0 });
    if (i.sub === 'Al contado') row.cash += i.amount;
    else row.card += i.amount;
    row.total += i.amount;
  });
  const groups = Object.entries(byCat).sort((a, b) => b[1].total - a[1].total);
  const total = sum(groups.map(x => x[1].total));

  let h = `<div class="sh" style="margin-top:4px"><h2>Gastos por categoría</h2></div>
    <div class="hint analysis-intro">Cada categoría separa gastos en efectivo de consumos con tarjeta. Los pagos de resúmenes no se incluyen.</div>
    <div class="seg" role="group" aria-label="Agrupar gastos"><button data-act="dim" data-id="cat" aria-pressed="${view.dim !== 'group'}">Por categoría</button><button data-act="dim" data-id="group" aria-pressed="${view.dim === 'group'}">Por grupo</button></div>`;

  if (!groups.length) return h + `<div class="panel" style="margin-top:14px"><div class="empty">No hay gastos para este mes.</div></div>`;

  h += `<div class="block analysis-total" style="margin-top:12px">
    <div class="lbl2">Total consumido en el mes</div><div class="big2 neg">${fmt(total)}</div>
    <div class="legend"><span>Efectivo</span><span>Tarjeta</span></div>
  </div><div class="panel analysis-category-list" style="margin-top:12px">`;

  groups.forEach(([cat, v]) => {
    const cashPct = v.total ? v.cash / v.total * 100 : 0;
    h += `<div class="analysis-category">
      <div class="analysis-category-head"><b>${esc(cat)}</b><strong class="neg">${fmt(v.total)}</strong></div>
      <div class="stackbar"><i style="width:${cashPct}%;background:var(--out)"></i><i style="width:${100 - cashPct}%;background:var(--blue,#68a8ff)"></i></div>
      <div class="analysis-category-breakdown">
        <span><i class="dot" style="background:var(--out)"></i>Efectivo <b class="neg">${fmt(v.cash)}</b></span>
        <span><i class="dot" style="background:var(--blue,#68a8ff)"></i>Tarjeta <b class="neg">${fmt(v.card)}</b></span>
      </div>
    </div>`;
  });
  return h + `</div>`;
}

function averageMonthsEndingAt(ym) {
  // La media se calcula con tres meses cerrados. Si se consulta un mes futuro,
  // no convierte los meses sin registros en gasto cero ni reduce artificialmente el promedio.
  const actual = curYm();
  const end = ym >= actual ? shiftYm(actual, -1) : shiftYm(ym, -1);
  return [shiftYm(end, -2), shiftYm(end, -1), end];
}

function chartCard(title, average, data, field, color, note) {
  const max = Math.max(1, ...data.map(d => d[field]));
  return `<div class="block analysis-chart-card">
    <div class="analysis-chart-head"><div><b>${title}</b><small>${note}</small></div><div class="analysis-average"><small>Prom. 3 meses cerrados</small><b class="neg">${fmt(average)}</b></div></div>
    <div class="trend analysis-trend">
      ${data.map(d => `<div class="m">
        <div class="trend-value">${esc(compactMoney(d[field]))}</div>
        <div class="bars"><i style="height:${d[field] / max * 100}%;background:${color}"></i></div>
        <small>${esc(monthShort(d.m))}</small>
      </div>`).join('')}
    </div>
  </div>`;
}

export function anEvo(c) {
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(shiftYm(c.ym, -i));
  const data = months.map(m => ({ m, ...monthFlows(m) }));
  const averageMonths = averageMonthsEndingAt(c.ym).map(monthFlows);
  const avgCash = sum(averageMonths.map(x => x.cash)) / 3;
  const avgCard = sum(averageMonths.map(x => x.card)) / 3;

  let h = `<div class="sh" style="margin-top:4px"><h2>Evolución de tus gastos</h2></div>
    <div class="hint analysis-intro">Compará los gastos en efectivo y los compromisos de tarjetas mes a mes.</div>`;
  h += chartCard('Gasto en efectivo', avgCash, data, 'cash', 'var(--out)', 'Movimientos pagados al contado');
  h += chartCard('Tarjetas del mes', avgCard, data, 'card', 'var(--out)', 'Cuotas correspondientes a cada mes');

  h += `<div class="sh"><h2>Próximos meses</h2></div><div class="panel analysis-future-list">`;
  const future = cuotas(S()).filter(x => x.due > c.ym && !x.done)
    .reduce((a, x) => (a[x.due] = (a[x.due] || 0) + x.amount, a), {});
  const next = Object.entries(future).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 6);
  if (!next.length) h += `<div class="empty">No tenés cuotas futuras registradas.</div>`;
  next.forEach(([m, v]) => {
    h += `<div class="row analysis-future-row">
      <div class="main"><div class="t">${esc(cap(monthOnly(m)))}</div><div class="s">Cuotas pendientes de ese mes</div></div>
      <div class="amt neg">${fmt(v)}</div>
    </div>`;
  });
  return h + `</div>`;
}

export function anDebt() {
  const ym = view.ym;
  const { total, rows } = cardDebts(S(), ym);
  if (!S().cards.length) return `<div class="panel"><div class="empty">Aún no tienes tarjetas.</div></div>`;
  const col = r => PALETTE[r.i % PALETTE.length];
  let h = `<div class="block"><div class="lbl2">Debes en total en tus tarjetas</div><div class="big2 neg" style="font-size:38px">${fmt(total)}</div>`;
  if (total > 0) h += `<div class="stackbar" role="img" aria-label="Reparto de la deuda por tarjeta">${rows.filter(r => r.debt > 0).map(r => `<i style="width:${r.debt / total * 100}%;background:${col(r)}"></i>`).join('')}</div>
    <div class="leg2">${rows.filter(r => r.debt > 0).map(r => `<span><span class="dot" style="background:${col(r)}"></span>${esc(r.cd.name)} ${Math.round(r.debt / total * 100)}%</span>`).join('')}</div>`;
  else h += `<div class="note">No tienes cuotas pendientes en ninguna tarjeta.</div>`;
  h += `</div><div class="sh"><h2>Cuánto debes a cada tarjeta</h2></div>`;
  rows.forEach(r => {
    const pct = r.sumAll > 0 ? r.paid / r.sumAll * 100 : 0;
    h += `<div class="block card" style="--kc:${col(r)};margin-top:12px">
      <button class="chead" data-act="cdet" data-id="${r.cd.id}"><span class="cn">${esc(r.cd.name)}<small>${KINDS[r.cd.kind]}${r.cd.kind === 'papa' ? ' · se la devuelves a papá' : ''}</small></span><span class="debt"><b class="neg" style="font-family:var(--head);font-size:20px">${fmt(r.debt)}</b> ›</span></button>
      <div style="padding:0 16px"><div class="gauge" role="img" aria-label="Cuánto de esta tarjeta ya pagaste"><i class="n" style="width:${pct}%"></i></div>
      <div class="gnote">Pagado ${fmt(r.paid)} de ${fmt(r.sumAll)} (${Math.round(pct)}%)</div>
      <div class="line"><span>Cuotas pendientes</span><b>${r.pe.length}</b></div>
      <div class="line"><span>Cuotas de ${esc(monthOnly(ym))}</span><b class="neg">${fmt(r.mDue)}</b></div>
      <div class="line"><span>Próxima cuota</span><b>${r.nxt ? esc(cap(monthOnly(r.nxt.due))) + ' · ' + fmt(r.nxtAmt) : '—'}</b></div>
      <div class="line"><span>Terminas de pagar en</span><b>${r.lst ? esc(cap(monthName(r.lst.due))) : '—'}</b></div></div>
      <div style="padding:6px 16px 14px"><button class="btn alt sm" data-act="cdet" data-id="${r.cd.id}">Ver detalle y compras</button></div></div>`;
  });
  return h;
}

export function renderCats() {
  const ym = view.ym;
  view.basis = 'cuota';
  const c = monthSummary(S(), ym, 'cuota', view.catMode);
  let h = head('Análisis') + pill() + tabsHtml(view.an, [['sum', 'Resumen'], ['cat', 'Categorías'], ['evo', 'Evolución']], 'an');
  h += view.an === 'sum' ? anSummary(c) : (view.an === 'cat' ? anCats(c) : anEvo(c));
  $app.innerHTML = h;
}

export function openCatDetail(cat) {
  const items = baseItems(view.ym).filter(i => i.cat === cat).sort((a, b) => b.date.localeCompare(a.date));
  const total = sum(items.map(i => i.amount)), ever = everSum(i => i.cat === cat), g = groupOf(S(), cat);
  let h = `<h2>${esc(cat)}</h2><div class="callout" style="margin-top:0"><div class="s" style="text-transform:capitalize">${esc(monthName(view.ym))}</div><div class="v ${view.catMode === 'out' ? 'neg' : 'pos'}">${fmt(total)}</div>
    <div class="s">${items.length} movimiento${items.length === 1 ? '' : 's'} · acumulado hasta hoy ${fmt(ever)}${g !== cat ? ' · grupo ' + esc(g) : ''}</div></div>
  <section style="margin-top:18px"><h2>Últimos 6 meses</h2><div class="panel">${histHtml(i => i.cat === cat)}</div></section>
  <section><h2>Movimientos del mes</h2><div class="panel">`;
  if (!items.length) h += `<div class="empty">Sin movimientos este mes.</div>`;
  items.forEach(i => { h += `<div class="row"><div class="main"><div class="t">${esc(i.label)}</div><div class="s">${esc(i.when)} · ${esc(i.sub)}</div></div><div class="amt ${view.catMode === 'out' ? 'neg' : 'pos'}">${fmt(i.amount)}</div></div>`; });
  h += `</div></section><div class="actions"><button class="btn alt" data-act="close">Cerrar</button></div>`;
  openSheet(h);
}

export function openGroupDetail(g) {
  const items = baseItems(view.ym).filter(i => groupOf(S(), i.cat) === g), total = sum(items.map(i => i.amount)), cats = groupBy(items, i => i.cat);
  const ever = everSum(i => groupOf(S(), i.cat) === g);
  let h = `<h2>${esc(g)}</h2><div class="callout" style="margin-top:0"><div class="s" style="text-transform:capitalize">${esc(monthName(view.ym))}</div><div class="v ${view.catMode === 'out' ? 'neg' : 'pos'}">${fmt(total)}</div><div class="s">acumulado hasta hoy ${fmt(ever)}</div></div>
  <section style="margin-top:18px"><h2>Categorías del grupo</h2><div class="panel">`;
  cats.forEach(([k, v], i) => { h += `<button class="row" data-act="catdet" data-id="${esc(k)}"><span class="dot" style="background:${PALETTE[i % PALETTE.length]}"></span><div class="main"><div class="t">${esc(k)}</div><div class="bar"><i style="width:${total ? v / total * 100 : 0}%"></i></div></div><div class="amt ${view.catMode === 'out' ? 'neg' : 'pos'}">${fmt(v)}</div></button>`; });
  h += `</div></section><section><h2>Últimos 6 meses</h2><div class="panel">${histHtml(i => groupOf(S(), i.cat) === g)}</div></section><div class="actions"><button class="btn alt" data-act="close">Cerrar</button></div>`;
  openSheet(h);
}

/** Acumulado hasta hoy de los movimientos que cumplen fn, según el modo y base elegidos. */
const everSum = fn => accumulatedSum(S(), view.catMode, view.basis, fn);

/** Pantalla Análisis: resumen, categorías, evolución y deudas; detalle por categoría y grupo. */
import { KINDS, PALETTE } from '../../config/constants.js';
import { groupOf, isCardSettlement } from '../../domain/accessors.js';
import { accumulatedSum, expenses, groupBy, ingresos } from '../../domain/reports.js';
import { cardDebts, monthSummary } from '../../domain/summary.js';
import { cuotas } from '../../domain/installments.js';
import { S, view } from '../ctx.js';
import { $app, openSheet } from '../dom.js';
import { ICON } from '../icons.js';
import { head, pill, tabsHtml } from '../widgets.js';
import { dayLong, daysIn, monthName, monthOnly, monthShort, pad, shiftYm, todayS } from '../../utils/dates.js';
import { cap, esc, fmt, fmtNum } from '../../utils/format.js';
import { sum } from '../../utils/math.js';

export const baseItems=m=>view.catMode==='out'?expenses(S(),m,view.basis):ingresos(S(),m);

export const keyFn=()=>(view.catMode==='out'&&view.dim==='group')?(i=>groupOf(S(),i.cat)):(i=>i.cat);

export function histHtml(fn){
  const months=[];for(let i=5;i>=0;i--)months.push(shiftYm(view.ym,-i));
  const vals=months.map(m=>sum(baseItems(m).filter(fn).map(i=>i.amount)));
  const mx=Math.max(1,...vals),col=view.catMode==='out'?'var(--out)':'var(--in)';
  return `<div class="trend" style="height:130px">${months.map((m,i)=>`<div class="m"><div style="font-size:11px;font-family:var(--head);font-weight:700">${vals[i]?esc(fmtNum(vals[i],0)):''}</div><div class="bars"><i style="height:${vals[i]/mx*100}%;background:${col};width:24px"></i></div><small>${esc(monthShort(m))}</small></div>`).join('')}</div>`;
}

const monthFlows = ym => {
  const cash = sum(S().tx.filter(t => t.type === 'out' && !isCardSettlement(t) && t.date.startsWith(ym)).map(t => t.amount));
  const card = sum(cuotas(S()).filter(x => x.due === ym).map(x => x.amount));
  return { cash, card, total: cash + card };
};

const futureCommitments = ym => sum(cuotas(S()).filter(x => x.due > ym && !x.done).map(x => x.amount));

export function anSummary(c){
  const ym=c.ym, flows=monthFlows(ym), future=futureCommitments(ym);
  const prev=[shiftYm(ym,-3),shiftYm(ym,-2),shiftYm(ym,-1)].map(monthFlows);
  const avgCash=sum(prev.map(x=>x.cash))/3, avgCard=sum(prev.map(x=>x.card))/3;
  const total=flows.total, cashPct=total?flows.cash/total*100:0;
  let h=`<div class="sh" style="margin-top:4px"><h2>Tu flujo del mes</h2></div>
    <div class="hint" style="margin:0 2px 12px">Separá el dinero que ya gastaste de lo que tenés que pagar con tus tarjetas.</div>
    <div class="analysis-metrics">
      <div class="metric-card"><span>Gastos en efectivo</span><b class="neg">${fmt(flows.cash)}</b><small>Salió de tu dinero disponible</small></div>
      <div class="metric-card"><span>Tarjetas este mes</span><b class="neg">${fmt(flows.card)}</b><small>Consumos y cuotas a pagar</small></div>
    </div>
    <div class="row block" style="width:100%;text-align:left;margin-top:12px"><span class="ico">${ICON.card||ICON.up}</span><div class="main"><div class="t">Compromisos futuros</div><div class="s">Cuotas de los próximos meses</div></div><div class="amt">${fmt(future)}</div><span>›</span></div>
    <div class="block" style="margin-top:12px"><div class="lbl2">Consumo y pagos comprometidos en ${esc(monthOnly(ym))}</div><div class="big2 neg">${fmt(total)}</div>
      <div class="stackbar" role="img" aria-label="Efectivo ${Math.round(cashPct)}%, tarjetas ${Math.round(100-cashPct)}%"><i style="width:${cashPct}%;background:var(--out)"></i><i style="width:${100-cashPct}%;background:var(--out);opacity:.55"></i></div>
      <div class="line"><span><span class="dot" style="background:var(--out)"></span> Efectivo</span><b>${fmt(flows.cash)} · ${Math.round(cashPct)}%</b></div>
      <div class="line"><span><span class="dot" style="background:var(--out);opacity:.55"></span> Tarjetas este mes</span><b>${fmt(flows.card)} · ${Math.round(100-cashPct)}%</b></div>
      <div class="note">Este total combina gastos al contado y compromisos de tarjetas del mes. No incluye tu sueldo ni vuelve a contar el pago del resumen.</div>
    </div>
    <div class="sh"><h2>Promedio de los últimos 3 meses</h2></div>
    <div class="analysis-metrics"><div class="metric-card"><span>Efectivo por mes</span><b class="pos">${fmt(avgCash)}</b></div><div class="metric-card"><span>Tarjetas por mes</span><b style="color:var(--blue,#68a8ff)">${fmt(avgCard)}</b></div></div>`;
  return h;
}

export function anCats(c){
  const byCat={};
  c.out.forEach(i=>{
    const key=view.dim==='group'?groupOf(S(),i.cat):i.cat;
    const row=byCat[key]||(byCat[key]={cash:0,card:0,total:0});
    if(i.sub==='Al contado')row.cash+=i.amount;else row.card+=i.amount;
    row.total+=i.amount;
  });
  const groups=Object.entries(byCat).sort((a,b)=>b[1].total-a[1].total),total=sum(groups.map(x=>x[1].total));
  let h=`<div class="sh" style="margin-top:4px"><h2>Gastos por categoría</h2></div><div class="hint" style="margin:0 2px 12px">Cada categoría separa lo que pagaste al contado de lo que corresponde a tarjetas este mes.</div>
    <div class="seg" role="group"><button data-act="dim" data-id="cat" aria-pressed="${view.dim!=='group'}">Por categoría</button><button data-act="dim" data-id="group" aria-pressed="${view.dim==='group'}">Por grupo</button></div>`;
  if(!groups.length)return h+`<div class="panel" style="margin-top:14px"><div class="empty">No hay gastos este mes.</div></div>`;
  h+=`<div class="block" style="margin-top:12px"><div class="lbl2">Total del mes</div><div class="big2 neg">${fmt(total)}</div><div class="legend"><span><span class="dot" style="background:var(--out)"></span> Efectivo</span><span><span class="dot" style="background:var(--blue,#68a8ff)"></span> Tarjeta</span></div></div><div class="panel" style="margin-top:12px">`;
  groups.forEach(([cat,v])=>{
    const cashPct=v.total?v.cash/v.total*100:0;
    h+=`<div class="row" style="display:block;padding:13px 15px"><div class="rtop"><span class="rn">${esc(cat)}</span><b class="amt neg">${fmt(v.total)}</b></div><div class="stackbar" style="margin:9px 0 7px"><i style="width:${cashPct}%;background:var(--out)"></i><i style="width:${100-cashPct}%;background:var(--out);opacity:.55"></i></div><div class="line"><span><span class="dot" style="background:var(--out)"></span> Efectivo</span><b>${fmt(v.cash)}</b></div><div class="line"><span><span class="dot" style="background:var(--blue,#68a8ff)"></span> Tarjeta</span><b>${fmt(v.card)}</b></div></div>`;
  });
  return h+`</div>`;
}

export function anEvo(c){
  const months=[];for(let i=5;i>=0;i--)months.push(shiftYm(c.ym,-i));
  const data=months.map(m=>({m,...monthFlows(m)}));
  const maxCash=Math.max(1,...data.map(x=>x.cash)),maxCard=Math.max(1,...data.map(x=>x.card));
  const avgCash=sum(data.slice(-3).map(x=>x.cash))/3,avgCard=sum(data.slice(-3).map(x=>x.card))/3;
  let h=`<div class="sh" style="margin-top:4px"><h2>Evolución de tus gastos</h2></div><div class="hint" style="margin:0 2px 12px">Compará cómo cambiaron tus gastos en efectivo y tus compromisos con tarjetas.</div>
    <div class="block"><div class="rtop"><b class="neg">Gasto en efectivo</b><span class="amt neg">Prom. 3 meses: ${fmt(avgCash)}</span></div><div class="trend">`;
  data.forEach(d=>h+=`<div class="m"><div class="bars"><i style="height:${d.cash/maxCash*100}%;background:var(--out);width:25px"></i></div><small>${esc(monthShort(d.m))}</small><div class="s">${fmtNum(d.cash,0)}</div></div>`);
  h+=`</div></div><div class="block" style="margin-top:12px"><div class="rtop"><b class="neg">Compromisos en tarjetas</b><span class="amt neg">Prom. 3 meses: ${fmt(avgCard)}</span></div><div class="trend">`;
  data.forEach(d=>h+=`<div class="m"><div class="bars"><i style="height:${d.card/maxCard*100}%;background:var(--out);opacity:.55;width:25px"></i></div><small>${esc(monthShort(d.m))}</small><div class="s">${fmtNum(d.card,0)}</div></div>`);
  h+=`</div></div><div class="sh"><h2>Próximos meses</h2></div><div class="panel">`;
  const future=cuotas(S()).filter(x=>x.due>c.ym).reduce((a,x)=>(a[x.due]=(a[x.due]||0)+x.amount,a),{});
  const next=Object.entries(future).sort((a,b)=>a[0].localeCompare(b[0])).slice(0,6);
  if(!next.length)h+=`<div class="empty">No tenés cuotas futuras registradas.</div>`;
  next.forEach(([m,v])=>h+=`<div class="row"><div class="main"><div class="t">${esc(cap(monthOnly(m)))}</div><div class="s">Cuotas pendientes de ese mes</div></div><div class="amt neg">${fmt(v)}</div></div>`);
  return h+`</div>`;
}

export function anDebt(){
  const ym=view.ym;
  const {total,rows}=cardDebts(S(),ym);
  if(!S().cards.length)return `<div class="panel"><div class="empty">Aún no tienes tarjetas.</div></div>`;
  const col=r=>PALETTE[r.i%PALETTE.length];
  let h=`<div class="block"><div class="lbl2">Debes en total en tus tarjetas</div><div class="big2 neg" style="font-size:38px">${fmt(total)}</div>`;
  if(total>0)h+=`<div class="stackbar" role="img" aria-label="Reparto de la deuda por tarjeta">${rows.filter(r=>r.debt>0).map(r=>`<i style="width:${r.debt/total*100}%;background:${col(r)}"></i>`).join('')}</div>
    <div class="leg2">${rows.filter(r=>r.debt>0).map(r=>`<span><span class="dot" style="background:${col(r)}"></span>${esc(r.cd.name)} ${Math.round(r.debt/total*100)}%</span>`).join('')}</div>`;
  else h+=`<div class="note">No tienes cuotas pendientes en ninguna tarjeta.</div>`;
  h+=`</div><div class="sh"><h2>Cuánto debes a cada tarjeta</h2></div>`;
  rows.forEach(r=>{
    const pct=r.sumAll>0?r.paid/r.sumAll*100:0;
    h+=`<div class="block card" style="--kc:${col(r)};margin-top:12px">
      <button class="chead" data-act="cdet" data-id="${r.cd.id}"><span class="cn">${esc(r.cd.name)}<small>${KINDS[r.cd.kind]}${r.cd.kind==='papa'?' · se la devuelves a papá':''}</small></span><span class="debt"><b class="neg" style="font-family:var(--head);font-size:20px">${fmt(r.debt)}</b> ›</span></button>
      <div style="padding:0 16px"><div class="gauge" role="img" aria-label="Cuánto de esta tarjeta ya pagaste"><i class="n" style="width:${pct}%"></i></div>
      <div class="gnote">Pagado ${fmt(r.paid)} de ${fmt(r.sumAll)} (${Math.round(pct)}%)</div>
      <div class="line"><span>Cuotas pendientes</span><b>${r.pe.length}</b></div>
      <div class="line"><span>Cuotas de ${esc(monthOnly(ym))}</span><b class="neg">${fmt(r.mDue)}</b></div>
      <div class="line"><span>Próxima cuota</span><b>${r.nxt?esc(cap(monthOnly(r.nxt.due)))+' · '+fmt(r.nxtAmt):'—'}</b></div>
      <div class="line"><span>Terminas de pagar en</span><b>${r.lst?esc(cap(monthName(r.lst.due))):'—'}</b></div></div>
      <div style="padding:6px 16px 14px"><button class="btn alt sm" data-act="cdet" data-id="${r.cd.id}">Ver detalle y compras</button></div></div>`;
  });
  return h;
}

export function renderCats(){
  const ym=view.ym,basis='cuota';
  const c=monthSummary(S(),ym,'cuota',view.catMode);
  const out=c.out,inn=c.inn;
  let h=head('Análisis')+pill()+tabsHtml(view.an,[['sum','Resumen'],['cat','Categorías'],['evo','Evolución']],'an');
  h+=view.an==='sum'?anSummary(c):(view.an==='cat'?anCats(c):anEvo(c));
  $app.innerHTML=h;
}

export function openCatDetail(cat){
  const items=baseItems(view.ym).filter(i=>i.cat===cat).sort((a,b)=>b.date.localeCompare(a.date));
  const total=sum(items.map(i=>i.amount)),ever=everSum(i=>i.cat===cat),g=groupOf(S(),cat);
  let h=`<h2>${esc(cat)}</h2><div class="callout" style="margin-top:0"><div class="s" style="text-transform:capitalize">${esc(monthName(view.ym))}</div><div class="v ${view.catMode==='out'?'neg':'pos'}">${fmt(total)}</div>
    <div class="s">${items.length} movimiento${items.length===1?'':'s'} · acumulado hasta hoy ${fmt(ever)}${g!==cat?' · grupo '+esc(g):''}</div></div>
  <section style="margin-top:18px"><h2>Últimos 6 meses</h2><div class="panel">${histHtml(i=>i.cat===cat)}</div></section>
  <section><h2>Movimientos del mes</h2><div class="panel">`;
  if(!items.length)h+=`<div class="empty">Sin movimientos este mes.</div>`;
  items.forEach(i=>{h+=`<div class="row"><div class="main"><div class="t">${esc(i.label)}</div><div class="s">${esc(i.when)} · ${esc(i.sub)}</div></div><div class="amt ${view.catMode==='out'?'neg':'pos'}">${fmt(i.amount)}</div></div>`;});
  h+=`</div></section><div class="actions"><button class="btn alt" data-act="close">Cerrar</button></div>`;
  openSheet(h);
}

export function openGroupDetail(g){
  const items=baseItems(view.ym).filter(i=>groupOf(S(),i.cat)===g),total=sum(items.map(i=>i.amount)),cats=groupBy(items,i=>i.cat);
  const ever=everSum(i=>groupOf(S(),i.cat)===g);
  let h=`<h2>${esc(g)}</h2><div class="callout" style="margin-top:0"><div class="s" style="text-transform:capitalize">${esc(monthName(view.ym))}</div><div class="v ${view.catMode==='out'?'neg':'pos'}">${fmt(total)}</div><div class="s">acumulado hasta hoy ${fmt(ever)}</div></div>
  <section style="margin-top:18px"><h2>Categorías del grupo</h2><div class="panel">`;
  cats.forEach(([k,v],i)=>{h+=`<button class="row" data-act="catdet" data-id="${esc(k)}"><span class="dot" style="background:${PALETTE[i%PALETTE.length]}"></span><div class="main"><div class="t">${esc(k)}</div><div class="bar"><i style="width:${total?v/total*100:0}%"></i></div></div><div class="amt ${view.catMode==='out'?'neg':'pos'}">${fmt(v)}</div></button>`;});
  h+=`</div></section><section><h2>Últimos 6 meses</h2><div class="panel">${histHtml(i=>groupOf(S(),i.cat)===g)}</div></section><div class="actions"><button class="btn alt" data-act="close">Cerrar</button></div>`;
  openSheet(h);
}

/** Acumulado hasta hoy de los movimientos que cumplen fn, según el modo (gastos/ingresos) y la base elegidos en pantalla. */
const everSum=fn=>accumulatedSum(S(),view.catMode,view.basis,fn);


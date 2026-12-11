/** Pantalla Tarjetas: resumen, meses y compras. */
import { monthInstallments } from '../../domain/calendar.js';
import { KINDS } from '../../config/constants.js';
import { cardName, cardOf, catOf, pLabel } from '../../domain/accessors.js';
import { fixedFor } from '../../domain/cash.js';
import { cardStats, cuotas, isManual, purchaseProgress, purchaseRemaining } from '../../domain/installments.js';
import { S, ui, view } from '../ctx.js';
import { $app, openSheet } from '../dom.js';
import { ICON } from '../icons.js';
import { head, kindColor, pill, tabsHtml } from '../widgets.js';
import { curYm, dayShort, monthName, monthOnly, monthShort, pad, shiftYm } from '../../utils/dates.js';
import { cap, esc, fmt } from '../../utils/format.js';
import { sum } from '../../utils/math.js';

export function cardsSummary(all){
  const ym=view.ym,mc=all.filter(c=>c.due===ym),mTotal=sum(mc.map(c=>c.amount)),mPaid=sum(mc.filter(c=>c.done).map(c=>c.amount));
  const pct=mTotal>0?mPaid/mTotal*100:0,fxm=fixedFor(S(),ym),leftm=fxm-mTotal;
  let h=pill();
  h+=`<div class="block"><div class="kv"><span>Cuotas de ${esc(monthOnly(ym))}</span><b class="big2 neg">${fmt(mTotal)}</b></div>
    <div class="gauge" role="img" aria-label="Cuotas pagadas del mes"><i class="n" style="width:${pct}%"></i></div>
    <div class="gnote">Pagado <b class="neg">${fmt(mPaid)}</b> · pendiente <b class="neg">${fmt(mTotal-mPaid)}</b></div></div>`;
  if(S().fixed.length)h+=`<div class="callout" style="border-left-color:${leftm>=0?'var(--in)':'var(--out)'}"><div class="s">Te quedaría en ${esc(monthOnly(ym))}</div><div class="v ${leftm>=0?'pos':'neg'}">${fmt(leftm)}</div><div class="s">Ingreso fijo ${fmt(fxm)} − cuotas ${fmt(mTotal)}</div></div>`;
  h+=`<div class="sh"><h2>Por tarjeta</h2></div>`;
  if(!S().cards.length)h+=`<div class="panel"><div class="empty">Agrega tu primera tarjeta.</div></div>`;
  S().cards.forEach(cd=>{
    const st=cardStats(S(),cd.id,ym);
    h+=`<div class="block card" style="--kc:${kindColor(cd.kind)};margin-top:12px">
      <button class="chead" data-act="cdet" data-id="${cd.id}"><span class="cn">${esc(cd.name)}<small>${KINDS[cd.kind]}</small></span><span class="debt">debes <b class="neg">${fmt(st.pending)}</b> ›</span></button>
      <div class="stats3"><div><div class="v neg">${fmt(st.spentMonthInst)}</div><div class="l">Cuotas de compras nuevas</div></div>
      <div><div class="v neg">${fmt(st.dueMonth)}</div><div class="l">Cuotas del mes</div></div>
      <div><div class="v neg">${fmt(st.pendingFuture)}</div><div class="l">Cuotas pendientes futuras</div></div></div>
      ${isManual(S())&&st.pendingUpTo>0?`<div style="padding:0 16px 14px"><button class="btn sm ${ui.armPay===cd.id?'':'alt'}" data-act="paycard" data-id="${cd.id}">${ui.armPay===cd.id?'¿Confirmar pago?':'Pagar '+fmt(st.pendingUpTo)+' hasta '+esc(monthShort(ym))}</button></div>`:''}</div>`;
  });
  h+=`<button class="btn alt block" data-act="newcard">+ Agregar tarjeta</button>`;
  return h;
}

export function cardsMonths(all,pend){
  if(view.cm!=='all'&&!cardOf(S(),view.cm))view.cm='all';
  const f=view.cm,sel=x=>f==='all'||x.p.cardId===f;
  const od=pend.filter(c=>c.due<curYm()&&sel(c)),odSum=sum(od.map(c=>c.amount));
  const months=[];for(let i=0;i<12;i++)months.push(shiftYm(curYm(),i));
  const anyFixed=S().fixed.length>0,showFixed=anyFixed&&f==='all';
  const dus=months.map(m=>sum(all.filter(c=>c.due===m&&sel(c)).map(c=>c.amount)));
  const mxc=Math.max(1,odSum,...dus);
  let h=`<div class="filters" role="group" aria-label="Filtrar por tarjeta"><button class="chip" aria-pressed="${f==='all'}" data-act="cm" data-id="all">Todas</button>${S().cards.map(c=>`<button class="chip" aria-pressed="${f===c.id}" data-act="cm" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>`;
  h+=`<div class="sh" style="margin-top:4px"><h2>${f==='all'?(showFixed?'Cuotas y lo que te queda por mes':'Lo que debes por mes'):'Cuotas de '+esc(cardName(S(),f))}</h2></div>`;
  if(f!=='all')h+=`<div class="sumline"><span>Por pagar en esta tarjeta</span><b class="neg">${fmt(cardStats(S(),f,curYm()).pending)}</b></div>`;
  if(f==='all'&&!anyFixed)h+=`<div class="hint" style="margin:-4px 2px 10px">Agrega tu ingreso fijo en Ajustes (⚙) para ver cuánto te queda cada mes después de pagar las cuotas.</div>`;
  if(f!=='all'&&anyFixed)h+=`<div class="hint" style="margin:-4px 2px 10px">Con una tarjeta elegida ves solo sus cuotas. Elige “Todas” para ver lo que te queda cada mes.</div>`;
  h+=`<div class="panel">`;
  if(od.length)h+=`<button class="row" data-act="dueov"><div class="main"><div class="t neg">Meses anteriores sin pagar</div><div class="s">Se suman al mes actual</div></div><div class="amt neg">${fmt(odSum)}</div></button>`;
  months.forEach((m,k)=>{
    const du=dus[k],fx=fixedFor(S(),m),left=fx-du;
    if(showFixed){
      h+=`<button class="row" data-act="duem" data-id="${m}" style="display:block">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div class="t" style="text-transform:capitalize">${esc(monthName(m))}</div><div style="text-align:right"><span style="font-size:12px;color:var(--muted)">te queda </span><span class="amt ${left>=0?'pos':'neg'}">${fmt(left)}</span></div></div>
        <div class="bar"><i style="width:${du/mxc*100}%"></i></div>
        <div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--muted);margin-top:5px"><span>Cuotas <b class="amt neg">${fmt(du)}</b></span><span>Ingreso fijo <b class="amt pos">${fmt(fx)}</b></span></div></button>`;
    }else{
      h+=`<button class="row" data-act="duem" data-id="${m}"><div class="main"><div class="t" style="text-transform:capitalize">${esc(monthName(m))}</div><div class="bar"><i style="width:${du/mxc*100}%"></i></div></div><div class="amt ${du?'neg':'mut'}">${fmt(du)}</div></button>`;
    }
  });
  return h+`</div>`;
}

export function openCardFilters(){
  openSheet(`<h2>Filtrar y ordenar compras</h2>
    <div class="field"><label for="card-sort">Ordenar por</label><select class="inp" id="card-sort">
      <option value="recent" ${view.cSort==='recent'?'selected':''}>Más recientes</option>
      <option value="oldest" ${view.cSort==='oldest'?'selected':''}>Más antiguos</option>
      <option value="installment" ${view.cSort==='installment'?'selected':''}>Mayor cuota mensual</option>
      <option value="total" ${view.cSort==='total'?'selected':''}>Mayor importe de compra</option>
      <option value="remaining" ${view.cSort==='remaining'?'selected':''}>Más cuotas pendientes</option>
      <option value="card" ${view.cSort==='card'?'selected':''}>Por tarjeta</option>
    </select></div>
    <div class="field"><label for="card-group">Agrupar por</label><select class="inp" id="card-group">
      <option value="none" ${view.cGroup==='none'?'selected':''}>Sin agrupación</option>
      <option value="card" ${view.cGroup==='card'?'selected':''}>Tarjeta</option>
      <option value="month" ${view.cGroup==='month'?'selected':''}>Mes de primera cuota</option>
      <option value="category" ${view.cGroup==='category'?'selected':''}>Categoría</option>
    </select></div>
    <div class="field"><label for="card-status">Estado</label><select class="inp" id="card-status">
      <option value="all" ${view.cStatus==='all'?'selected':''}>Todas</option>
      <option value="pending" ${view.cStatus==='pending'?'selected':''}>Pendientes en el mes</option>
      <option value="paid" ${view.cStatus==='paid'?'selected':''}>Completamente pagadas</option>
      <option value="active" ${view.cStatus==='active'?'selected':''}>Activas (con saldo)</option>
    </select></div>
    <div class="actions"><button class="btn alt" data-act="resetcardfilters">Restablecer</button><button class="btn" data-act="applycardfilters">Aplicar filtros</button></div>`);
}

function purchaseGroup(p){
  if(view.cGroup==='card')return cardName(S(),p.cardId);
  if(view.cGroup==='month')return monthOnly(p.first);
  if(view.cGroup==='category')return catOf(p)||'Sin categoría';
  return '';
}

export function cardsBuys(){
  if(view.cf!=='all'&&!cardOf(S(),view.cf))view.cf='all';
  let h=`<div class="buy-toolbar"><div class="filters" role="group" aria-label="Filtrar por tarjeta"><button class="chip" aria-pressed="${view.cf==='all'}" data-act="cf" data-id="all">Todas</button>${S().cards.map(c=>`<button class="chip" aria-pressed="${view.cf===c.id}" data-act="cf" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div></div>`;
  h+=`<div class="buy-tools"><div class="search"><span class="si">${ICON.search}</span><input id="cq" type="search" placeholder="Buscar compra" value="${esc(view.cq||'')}" aria-label="Buscar compras"></div><button class="btn alt sm" data-act="openCardFilters">Filtrar y ordenar${(view.cSort!=='recent'||view.cGroup!=='none'||view.cStatus!=='all')?' •':''}</button></div><div id="buybox">${cardsBuysList()}</div>`;
  return h;
}

export function cardsBuysList(){
  let h='';
  const cq=(view.cq||'').trim().toLowerCase();
  let ps=S().purchases.filter(p=>view.cf==='all'||p.cardId===view.cf).filter(p=>!cq||(pLabel(p)+' '+(catOf(p)||'')+' '+cardName(S(),p.cardId)).toLowerCase().includes(cq)).map(p=>{
    const all=cuotas(S()).filter(c=>c.p.id===p.id),paidN=all.filter(c=>c.done).length,remaining=purchaseRemaining(S(),p),dueNow=all.some(c=>c.due<=view.ym&&!c.done);
    return {p,all,paidN,remaining,dueNow,pendingN:all.filter(c=>!c.done).length};
  });
  if(view.cStatus==='paid')ps=ps.filter(x=>x.remaining<=0);
  if(view.cStatus==='active')ps=ps.filter(x=>x.remaining>0);
  if(view.cStatus==='pending')ps=ps.filter(x=>x.dueNow);
  const cmp={recent:(a,b)=>b.p.date.localeCompare(a.p.date),oldest:(a,b)=>a.p.date.localeCompare(b.p.date),installment:(a,b)=>b.p.inst-a.p.inst,total:(a,b)=>b.p.total-a.p.total,remaining:(a,b)=>b.pendingN-a.pendingN,card:(a,b)=>cardName(S(),a.p.cardId).localeCompare(cardName(S(),b.p.cardId))};
  ps.sort(cmp[view.cSort]||cmp.recent);
  if(!ps.length)return h+`<div class="panel"><div class="empty">No hay compras que coincidan con estos filtros.</div></div>`;
  const renderPurchase=x=>`<button class="purchase-card" data-act="dpur" data-id="${x.p.id}">
    <div class="purchase-top"><div class="purchase-title">${esc(pLabel(x.p))}</div><span class="status ${x.remaining<=0?'paid':x.dueNow?'pending':'active'}">${x.remaining<=0?'Pagada':x.dueNow?'Pendiente':'Activa'}</span></div>
    <div class="purchase-meta">${esc(cardName(S(),x.p.cardId))} · ${esc(catOf(x.p)||'Sin categoría')} · ${esc(dayShort(x.p.date))}</div>
    <div class="purchase-values"><div><b class="purchase-installment">${fmt(x.p.inst)}</b><small>Cuota mensual</small></div><div class="purchase-count"><b>${x.paidN} de ${x.p.n}</b><small>${fmt(x.p.total)} total</small></div></div>
    <div class="bar"><i style="width:${x.p.n?x.paidN/x.p.n*100:0}%"></i></div>
  </button>`;
  if(view.cGroup==='none')h+=`<div class="purchase-list">${ps.map(renderPurchase).join('')}</div>`;
  else{
    const groups=new Map();ps.forEach(x=>{const k=purchaseGroup(x.p);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);});
    for(const [name,items] of groups)h+=`<div class="sh"><h2>${esc(name)}</h2><span class="tag">${items.length}</span></div><div class="purchase-list">${items.map(renderPurchase).join('')}</div>`;
  }
  return h;
}

/** Calendario de cuotas: todas las cuotas de un mes, de todas las tarjetas o de una. */
export function cardsCalendar(){
  const ym=view.calYm||curYm(),card=(view.calCard!=='all'&&!cardOf(S(),view.calCard))?'all':view.calCard,m=monthInstallments(S(),ym,card);
  const y=Number(ym.slice(0,4)),mo=Number(ym.slice(5,7)),y0=Number(curYm().slice(0,4)),years=[];
  for(let k=Math.min(y0-6,y);k<=Math.max(y0+8,y);k++)years.push(k);
  const pct=m.scheduled>0?m.done/m.scheduled*100:0,manual=isManual(S());
  let h=`<div class="calnav"><button class="iconbtn" data-act="calprev" aria-label="Mes anterior">‹</button>
    <div class="calsel"><select class="inp" id="cal-m" aria-label="Mes">${Array.from({length:12},(_,k)=>`<option value="${k+1}" ${k+1===mo?'selected':''}>${esc(cap(monthOnly(y+'-'+pad(k+1))))}</option>`).join('')}</select>
    <select class="inp" id="cal-y" aria-label="Año">${years.map(k=>`<option value="${k}" ${k===y?'selected':''}>${k}</option>`).join('')}</select></div>
    <button class="iconbtn" data-act="calnext" aria-label="Mes siguiente">›</button></div>
    <div class="filters" role="group" aria-label="Filtrar por tarjeta"><button class="chip" aria-pressed="${card==='all'}" data-act="calcard" data-id="all">Todas</button>${S().cards.map(c=>`<button class="chip" aria-pressed="${card===c.id}" data-act="calcard" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
    <div class="block"><div class="kv"><span>Total programado · ${esc(cap(monthName(ym)))}</span><b class="big2 neg">${fmt(m.scheduled)}</b></div>
    <div class="gauge" role="img" aria-label="Parte del mes considerada pagada"><i class="n" style="width:${pct}%"></i></div>
    <div class="gnote">${m.count} cuota${m.count===1?'':'s'} este mes${manual?'':' · pagadas por calendario'}</div>
    <div class="line"><span>Considerado pagado</span><b class="neg">${fmt(m.done)}</b></div>
    <div class="line"><span>Pendiente</span><b class="neg">${fmt(m.pending)}</b></div>`;
  m.perCard.forEach(g=>{h+=`<div class="line"><span>${esc(g.name)} · ${g.count} cuota${g.count===1?'':'s'}</span><b class="neg">${fmt(g.scheduled)}</b></div>`;});
  h+=`</div><div class="sh"><h2>Cuotas del mes</h2></div>`;
  if(!m.rows.length)return h+`<div class="panel"><div class="empty">No hay cuotas en este mes.</div></div>`;
  h+=`<div class="panel">`+m.rows.map(c=>`<button class="row" data-act="dpur" data-id="${c.p.id}"><span class="ico out">${c.done?ICON.check:ICON.card}</span><div class="main"><div class="t">${esc(c.description)}</div><div class="s">${esc(c.cardName)} · cuota ${c.i+1}/${c.p.n} · ${c.paid?'pagada el '+esc(dayShort(c.paid)):(c.done?'pagada (calendario)':'pendiente')}</div></div><div class="amt neg"${c.done?' style="opacity:.6"':''}>${fmt(c.amount)}</div></button>`).join('')+`</div>`;
  return h;
}
export function renderCards(){
  const all=cuotas(S()),pend=all.filter(c=>!c.done);
  let h=head('Tarjetas')+tabsHtml(view.ct,[['sum','Resumen'],['mon','Meses'],['buy','Compras'],['cal','Calendario']],'ct');
  h+=view.ct==='sum'?cardsSummary(all):(view.ct==='mon'?cardsMonths(all,pend):(view.ct==='cal'?cardsCalendar():cardsBuys()));
  $app.innerHTML=h;
}

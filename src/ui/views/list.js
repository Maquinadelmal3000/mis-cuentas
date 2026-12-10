/** Pantalla Movimientos: historial con búsqueda y filtros combinables. */
import { view, S } from '../ctx.js';
import { $app } from '../dom.js';
import { ICON } from '../icons.js';
import { groupedList, head, movementItems, pill, sumLine } from '../widgets.js';
import { esc } from '../../utils/format.js';
import { sum } from '../../utils/math.js';
import { shiftYm } from '../../utils/dates.js';

function periodPrefix(){
  if(view.listPeriod==='previous')return shiftYm(view.ym,-1);
  if(view.listPeriod==='3months')return [shiftYm(view.ym,-2),shiftYm(view.ym,-1),view.ym];
  if(view.listPeriod==='year')return view.ym.slice(0,4);
  if(view.listPeriod==='all')return '';
  return view.ym;
}
export function listBoxHtml(){
  const p=periodPrefix(),opts={category:view.listCat,type:view.listType,method:view.listMethod,sort:view.listSort};
  let items=movementItems('', 'all', view.q, opts);
  if(Array.isArray(p))items=items.filter(i=>p.some(m=>i.date.startsWith(m)));
  else if(p)items=items.filter(i=>i.date.startsWith(p));
  if(view.listStatus==='pending')items=items.filter(i=>i.kind==='purchase');
  if(view.listStatus==='paid')items=items.filter(i=>i.kind!=='purchase');
  if(!items.length)return `<div class="empty">No hay movimientos que coincidan con los filtros.</div>`;
  return sumLine(sum(items.map(i=>i.inc)),sum(items.map(i=>i.out)))+groupedList(items,true);
}
export function renderList(){
  let h=head('Movimientos')+pill();
  h+=`<div class="search"><span class="si">${ICON.search}</span><input id="q" type="search" placeholder="Buscar por descripción o categoría" value="${esc(view.q)}" aria-label="Buscar movimientos"></div>`;
  h+=`<details class="list-filter-panel"><summary>Filtrar y ordenar</summary><div class="list-filter-grid">
  <label>Período<select id="list-period"><option value="month" ${view.listPeriod==='month'?'selected':''}>Este mes</option><option value="previous" ${view.listPeriod==='previous'?'selected':''}>Mes anterior</option><option value="3months" ${view.listPeriod==='3months'?'selected':''}>Últimos 3 meses</option><option value="year" ${view.listPeriod==='year'?'selected':''}>Este año</option><option value="all" ${view.listPeriod==='all'?'selected':''}>Todo</option></select></label>
  <label>Tipo<select id="list-type"><option value="all">Todos</option><option value="income" ${view.listType==='income'?'selected':''}>Ingresos</option><option value="expense" ${view.listType==='expense'?'selected':''}>Gastos</option></select></label>
  <label>Categoría<select id="list-cat"><option value="all">Todas</option>${S().cats.map(c=>`<option value="${esc(c)}" ${view.listCat===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
  <label>Medio de pago<select id="list-method"><option value="all">Todos</option><option value="cash" ${view.listMethod==='cash'?'selected':''}>Contado</option><option value="card" ${view.listMethod==='card'?'selected':''}>Tarjeta</option></select></label>
  <label>Estado<select id="list-status"><option value="all">Todos</option><option value="paid" ${view.listStatus==='paid'?'selected':''}>Pagados / registrados</option><option value="pending" ${view.listStatus==='pending'?'selected':''}>Compras con cuotas</option></select></label>
  <label>Ordenar<select id="list-sort"><option value="recent" ${view.listSort==='recent'?'selected':''}>Más recientes</option><option value="old" ${view.listSort==='old'?'selected':''}>Más antiguos</option><option value="high" ${view.listSort==='high'?'selected':''}>Mayor importe</option><option value="low" ${view.listSort==='low'?'selected':''}>Menor importe</option></select></label>
  </div><button class="btn alt sm" data-act="resetlistfilters">Limpiar filtros</button></details>`;
  h+=`<div id="listbox">${listBoxHtml()}</div>`;
  $app.innerHTML=h;
}

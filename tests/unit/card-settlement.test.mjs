import test from 'node:test';
import assert from 'node:assert/strict';
import { isCardSettlement } from '../../src/domain/accessors.js';
import { expenses } from '../../src/domain/reports.js';
import { listMovements } from '../../src/domain/movements.js';
import { monthSummary } from '../../src/domain/summary.js';
import { makeState, tx } from '../helpers/util.mjs';

test('reconoce pagos de resumen con categoría Tarjeta o Tarjetas', () => {
  assert.equal(isCardSettlement({ type: 'out', cat: 'Tarjeta' }), true);
  assert.equal(isCardSettlement({ type: 'out', cat: 'Tarjetas' }), true);
  assert.equal(isCardSettlement({ type: 'out', cat: 'tarjetas' }), true);
  assert.equal(isCardSettlement({ type: 'out', cat: 'Nafta' }), false);
});

test('excluye pagos de tarjeta de gastos y totales de salidas en Movimientos', () => {
  const state = {
    tx: [
      { id: 'cash', type: 'out', cat: 'Comida', amount: 100, date: '2026-12-01' },
      { id: 'settlement', type: 'out', cat: 'Tarjeta', amount: 300, date: '2026-12-02' }
    ],
    purchases: [], cards: [], installmentPayments: []
  };
  assert.deepEqual(expenses(state, '2026-12', 'cuota').map(x => x.amount), [100]);
  const rows = listMovements(state, '2026-12', 'all', '');
  assert.equal(rows.find(x => x.ref.id === 'settlement').out, 0);
  assert.equal(rows.find(x => x.ref.id === 'settlement').net, 0);
  assert.equal(rows.reduce((n, x) => n + x.out, 0), 100);
});


test('Análisis suma ingresos, efectivo y cuotas sin contabilizar pagos de resumen', () => {
  const state = makeState({
    tx: [
      tx('in', 500, '2026-12-01', { cat: 'Trabajo' }),
      tx('out', 100, '2026-12-02', { cat: 'Comida' }),
      tx('out', 300, '2026-12-03', { cat: 'Tarjetas' })
    ]
  });
  const summary = monthSummary(state, '2026-12', 'cuota', 'out');
  assert.equal(summary.tIn, 500);
  assert.equal(summary.contado, 100);
  assert.equal(summary.tOut, 100);
});

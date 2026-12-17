// Monitor NY de bonosAR: lo que le manda Crédito USD de las provincias y las ONs de ley Nueva
// York (monitorParaBonosAR), para llevar cada precio a limpio por cada 100 de residual.
//
// Correr:  node --test "tests/**/*.test.mjs"      (desde web/)

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './extract.mjs';

let B;
before(async () => { B = await cargar(); });

const casi = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const prov = tk => B.PROVINCIAS.find(b => b.ticker === tk);
const on = (ticker, leg, extra = {}) => ({
  ticker, emisor: 'YPF', leg, jur: leg === 'Nueva York' ? 'Estados Unidos' : 'Argentina',
  fecha_emision: '2025-01-17', fecha_inicio_int: '2025-07-17', venc: '2034-01-17', cupon: 8.75,
  tipo_cupon: 'fijo', periodicidad: 6, base_dias: '30_360', amort: 'bullet', callable: 'No',
  moneda: 'USD', valor_residual: 1, amortSched: [], callSched: [], ...extra,
});

test('van sólo las provincias y las ONs de ley Nueva York en dólares que siguen vivas', async () => {
  B.setDeBonosAR({ liq: null, dolar: [], equiv: [{ ticker: 'BA37D', ars: '', mep: 'BA37X', cable: '' }] });
  B.setBonds([prov('BA37D'), prov('ERM33'), prov('PBN27'), B.SOBERANOS.find(b => b.ticker === 'GD30'),
              on('YM34O', 'Nueva York'), on('YMCXO', 'Argentina'), on('VIEJO', 'Nueva York', { venc: '2026-12-10' })]);
  const r = await B.monitorParaBonosAR('2026-12-18');
  assert.deepEqual(r.map(x => x.ticker), ['BA37D', 'YM34O']);
  assert.deepEqual(r.map(x => x.tipo), ['PROV', 'ON']);
  // Los símbolos de data912: la base de Equivalencias pisa la regla donde tiene algo cargado
  assert.deepEqual(r[0].simbolos, { ars: 'BA37D', mep: 'BA37X', cable: 'BA7DC' });
  assert.deepEqual(r[1].simbolos, { ars: 'YM34O', mep: 'YM34D', cable: 'YM34C' });
});

test('BA37D al 18/12/2026: residual, corrido cada 100 de residual y el próximo pago', async () => {
  B.setDeBonosAR({ liq: null, dolar: [], equiv: [] });
  B.setBonds([prov('BA37D')]);
  const [ba] = await B.monitorParaBonosAR('2026-12-18');
  casi(ba.saldo, 86.04);                          // ya pagó 1,83 + 1,83 + 2,25 + 2,25 + 2,90 + 2,90
  casi(ba.corrido, 6.625 * 107 / 360);            // 30/360 desde el 01/09: 3 meses y 17 días
  assert.equal(ba.flujos[0][0], '2027-03-01');
  casi(ba.flujos[0][1], 6.625 / 2 * 0.8604 + 3.28); // renta sobre el residual más la cuota
  assert.ok(ba.flujos.every(([f], i, a) => i === 0 || f > a[i - 1][0]), 'en orden');
});

test('el pago que cae el día de la liquidación no va, y el corrido arranca de cero', async () => {
  B.setDeBonosAR({ liq: null, dolar: [], equiv: [] });
  B.setBonds([on('YM34O', 'Nueva York')]);
  // El 17/01/2027 es domingo: paga el lunes 18, que es la liquidación
  const [y] = await B.monitorParaBonosAR('2027-01-18');
  assert.equal(y.corrido, 0);
  assert.ok(y.flujos[0][0] > '2027-01-18', y.flujos[0][0]);
  assert.equal(y.saldo, 100);
});

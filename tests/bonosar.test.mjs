// Lo que la página de ONs intercambia con bonosAR: precios por rueda, tasas de una rueda pasada,
// cierre anterior y bonos del Tesoro que se cargan allá.
//
// Correr:  node --test "tests/**/*.test.mjs"      (desde web/)

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './extract.mjs';

let B;
before(async () => { B = await cargar(); });

test('precioPorRueda: promedio por monto a 24 hs; contado sólo si ese día no hubo 24 hs', () => {
  const op = (fecha, settlement, precio, monto) => ({ fecha, settlement, precio, monto });
  assert.deepEqual(B.precioPorRueda([
    op('2026-11-25', 'CI', 98, 1000),                                   // sólo contado
    op('2026-11-24', '24HS', 100, 3000), op('2026-11-24', '24HS', 104, 1000), op('2026-11-24', 'CI', 90, 9000),
  ]), [['2026-11-24', 101], ['2026-11-25', 98]]);
  assert.deepEqual(B.precioPorRueda([]), []);
});

test('tasasAl: TIR y duration de una rueda pasada, con los flujos que faltaban ese día', () => {
  // Compra el jueves 26/11/2026, liquida el 27. El pago del 20/11 ya pasó.
  const b = { periodicidad: 6, _flujos: [['2026-11-20', 5], ['2027-11-27', 10], ['2028-11-27', 110]] };
  const t = B.tasasAl(b, 100, '2026-11-26');
  assert.ok(Math.abs(t.tir - 10) < 0.02, 'TIR ' + t.tir);               // a la par con cupón anual del 10%
  assert.equal(t.md, 1.82);                                             // 1,91 de Macaulay / (1 + 10% / 2)
  assert.equal(B.tasasAl(b, null, '2026-11-26'), null);
});

test('cierrePrevio: el último precio sin la variación del día', () => {
  assert.equal(B.cierrePrevio(102, 2), 100);
  assert.equal(B.cierrePrevio(100, 0), 100);
  assert.equal(B.cierrePrevio(null, 1), null);
  assert.equal(B.cierrePrevio(100, null), null);
});

test('soberanosNuevos: sólo los que no están en SOBERANOS, con su ficha', () => {
  const [dl, ao, ...resto] = B.soberanosNuevos([
    { ticker: 'TZVD8', dl: true, emision: '2026-06-12', vto: '2028-12-15' },      // ya está
    { ticker: 'D12M7', dl: true, emision: '2026-11-30', vto: '2027-03-12' },
    { ticker: 'AO30', emision: '2026-12-18', vto: '2030-10-31', cupon: 6, meses: 1, primero: '2027-01-29' },
    { ticker: 'ROTO' },
  ]);
  assert.equal(resto.length, 0);
  assert.equal(dl.ticker, 'D12M7');
  assert.equal(dl.moneda, 'DL');
  assert.equal(dl.soberano, true);
  assert.deepEqual(dl.amortSched, [{ fecha: '2027-03-12', pct: 100 }]);
  assert.deepEqual([ao.ticker, ao.moneda, ao.leg, ao.cupon, ao.periodicidad, ao.amort], ['AO30', 'USD', 'Argentina', 6, 1, 'bullet']);
});

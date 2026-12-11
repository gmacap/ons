// Provincias en dólares: condiciones en el código (PROVINCIAS), pestaña PROV.
//
// Correr:  node --test "tests/**/*.test.mjs"
//
// Los residuales esperados son los de la planilla credito_usd_provincias (10/12/2026), que
// cierran contra BYMA salvo donde BYMA está mal (CH24D no descontó la cuota de ago-26, PU2N0
// informa 92%) o casi (NDT11: 39,08% contra 39,14%).

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './extract.mjs';

let B;
before(async () => { B = await cargar(); });

const D = s => new Date(s + 'T12:00:00');
const iso = d => d.toISOString().slice(0, 10);
const casi = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);

const prov = tk => {
  const b = B.PROVINCIAS.find(x => x.ticker === tk);
  assert.ok(b, `falta ${tk} en PROVINCIAS`);
  return b;
};
const cronograma = tk => {
  const b = prov(tk);
  return B.buildSchedule(D(b.fecha_emision), D(b.fecha_inicio_int), D(b.venc), B.cuponDe(b),
                         b.periodicidad, b.base_dias, b.amortSched, b.devengo);
};
const flujo = (cf, teorica) => {
  const f = iso(B.adjustDate(D(teorica)));
  const x = cf.find(y => iso(y.fecha) === f);
  assert.ok(x, `no hay flujo el ${f}`);
  return x;
};

const RESIDUAL = {
  BDC33: 100, BDC36: 100, PBN27: 100, PBN28: 100, PBN29: 100, PBN30: 100,
  BA37D: 86.04, BB37D: 100, BC37D: 100, CO24D: 25, CO27D: 100, CO32: 100, CO35: 100,
  ERF25: 36, ERM33: 100, PMM29: 38.46, RND25: 33.33, SA24D: 25, SJO35: 100, SF27D: 33.34,
  SFD34: 100, TFU27: 33.81, CH24D: 33.33, PU2N0: 84.21, PUN30: 66.67, PUA36: 100,
  NDT25: 53.85, NDT11: 39.08, NDG34: 100,
};

test('están las 29 de la planilla, sin repetir', () => {
  assert.equal(B.PROVINCIAS.length, 29);
  assert.deepEqual(B.PROVINCIAS.map(b => b.ticker).sort(), Object.keys(RESIDUAL).sort());
});

test('cada cronograma suma 100, va en orden y termina en el vencimiento', () => {
  for (const b of B.PROVINCIAS) {
    casi(b.amortSched.reduce((s, a) => s + a.pct, 0), 100, 0.011);
    const f = b.amortSched.map(a => a.fecha);
    assert.deepEqual(f, [...f].sort(), `${b.ticker}: cuotas fuera de orden`);
    assert.equal(f.at(-1), b.venc, `${b.ticker}: la última cuota no es el vencimiento`);
  }
});

test('el residual al 10/12/2026 es el de la planilla', () => {
  for (const b of B.PROVINCIAS) {
    const pagado = b.amortSched.filter(a => a.fecha <= '2026-12-10').reduce((s, a) => s + a.pct, 0);
    casi(100 - pagado, RESIDUAL[b.ticker], 0.006);
  }
});

test('el flujo que queda devuelve exactamente el residual', () => {
  for (const tk of ['BA37D', 'NDT11', 'TFU27', 'PU2N0', 'CO24D', 'SF27D']) {
    const resto = cronograma(tk).filter(x => iso(x.fecha) > '2026-12-10').reduce((s, x) => s + x.amort, 0);
    casi(resto, RESIDUAL[tk], 0.006);
  }
});

// TFU27: las cuotas del canje (USD 3,92M / 4,9M / 5,39M) son sobre los USD 200M originales,
// no sobre los 98M que quedaban: cada 100 de VN original, 1,96 / 2,45 / 2,695.
test('TFU27: cuotas y cupón sobre el VN original', () => {
  const cf = cronograma('TFU27');
  casi(flujo(cf, '2027-01-21').amort, 2.45);
  casi(flujo(cf, '2027-01-21').interes, 0.0895 / 4 * 33.81, 2e-3);
  casi(flujo(cf, '2030-01-21').amort, 2.695);
  // En dólares: el servicio de 2026 sobre 200M da los USD 25,7M publicados.
  const usd2026 = cf.filter(x => iso(x.fecha).startsWith('2026')).reduce((s, x) => s + x.total, 0) * 2;
  casi(usd2026, 25.75, 0.05);
});

test('cupones sobre el capital que queda', () => {
  casi(flujo(cronograma('BA37D'), '2027-03-01').interes, 0.06625 / 2 * 86.04, 2e-3);
  casi(flujo(cronograma('BA37D'), '2027-03-01').amort, 3.28);
  casi(flujo(cronograma('NDT11'), '2027-02-12').interes, 0.08625 / 4 * 39.08, 2e-3);
  casi(flujo(cronograma('NDT11'), '2027-02-12').amort, 2.7915);
  const co = cronograma('CO24D').at(-1);
  assert.equal(iso(co.fecha), iso(B.adjustDate(D('2027-06-01'))));
  casi(co.interes, 0.0699 / 2 * 25, 2e-3);  casi(co.amort, 25);
  casi(flujo(cronograma('PUA36'), '2027-01-29').interes, 9.45 / 4, 2e-3);   // trimestral
});

test('ley, moneda y marcas', () => {
  for (const tk of ['PBN27', 'PBN28', 'PBN29', 'PBN30', 'PU2N0', 'PUN30']) {
    assert.equal(prov(tk).moneda, 'DL', `${tk}: dólar pagadero en pesos`);
    assert.equal(prov(tk).leg, 'Argentina');
  }
  assert.equal(prov('ERM33').leg, 'Argentina');
  for (const tk of ['BA37D', 'CO32', 'BDC33', 'NDG34']) {
    assert.equal(prov(tk).leg, 'Nueva York'); assert.equal(prov(tk).jur, 'Estados Unidos');
  }
  assert.ok(B.PROVINCIAS.every(b => b.provincia && !b.soberano && b.sector === 'Provincias'
                                    && b.base_dias === '30_360' && b.callable === 'No'));
  assert.equal(prov('BA37D').simMep, 'BA7DD');
  assert.equal(prov('CH24D').simMep, null, 'CH24D va a mano: el precio en dólares de BYMA no sirve');
});

// Los dollar linked (ONs y provincias pagaderas en pesos) se pasaron a Crédito $ de bonosAR el
// 11/12/2026: siguen cargados pero no van en ninguna pestaña.
test('esDelTipo: las provincias van sólo en PROV y los dollar linked en ninguna', () => {
  const p = prov('BA37D'), dl = prov('PBN27'), s = B.SOBERANOS[0];
  const on = { ticker: 'YMCID', moneda: 'USD' }, ondl = { ticker: 'AER5O', moneda: 'DL' };
  assert.deepEqual(['HD', 'DL', 'SOB', 'PROV'].map(t => B.esDelTipo(p, t)), [false, false, false, true]);
  assert.deepEqual(['HD', 'DL', 'SOB', 'PROV'].map(t => B.esDelTipo(dl, t)), [false, false, false, false]);
  assert.deepEqual(['HD', 'DL', 'SOB', 'PROV'].map(t => B.esDelTipo(s, t)), [false, false, true, false]);
  assert.deepEqual(['HD', 'DL', 'SOB', 'PROV'].map(t => B.esDelTipo(on, t)), [true, false, false, false]);
  assert.deepEqual(['HD', 'DL', 'SOB', 'PROV'].map(t => B.esDelTipo(ondl, t)), [false, false, false, false]);
});

// "+ Nuevo bono" con tipo Provincia o Soberano: va a la tabla `bonds` y el sector dice qué es.
test('tipoDeCatalogo: el sector de la tabla marca provincias y soberanos', () => {
  const p = B.tipoDeCatalogo({ ticker: 'XX35', sector: 'Provincias', moneda: 'USD', emisor: 'Chubut', simMep: 'XX5DD' });
  const s = B.tipoDeCatalogo({ ticker: 'GD99', sector: 'Soberano', moneda: 'USD', emisor: '' });
  const o = B.tipoDeCatalogo({ ticker: 'YMCID', sector: 'Energía', moneda: 'USD' });
  assert.ok(p.provincia && p.deCatalogo && !p.soberano && p.simMep === 'XX5DD');
  assert.ok(s.soberano && s.deCatalogo && !s.provincia && s.emisor === 'Tesoro Nacional');
  assert.ok(!o.provincia && !o.soberano && !o.deCatalogo);
  assert.deepEqual(['HD', 'SOB', 'PROV'].map(t => B.esDelTipo(p, t)), [false, false, true]);
  assert.deepEqual(['HD', 'SOB', 'PROV'].map(t => B.esDelTipo(s, t)), [false, true, false]);
  assert.deepEqual(['HD', 'SOB', 'PROV'].map(t => B.esDelTipo(o, t)), [true, false, false]);
  assert.equal(B.canonTk(p), 'XX35');
});

// Los símbolos de data912: la base de Equivalencias de bonosAR pisa la regla campo por campo.
test('simbolosDe: regla por tipo y la base de Equivalencias manda', () => {
  const on = { ticker: 'YMCIO', moneda: 'USD' }, s = B.SOBERANOS.find(b => b.ticker === 'GD30');
  assert.deepEqual(B.simbolosDe(on, []).regla, { ars: 'YMCIO', mep: 'YMCID', cable: 'YMCIC' });
  assert.deepEqual(B.simbolosDe(s, []).regla, { ars: 'GD30', mep: 'GD30D', cable: 'GD30C' });
  assert.deepEqual(B.simbolosDe(prov('BA37D'), []).regla, { ars: 'BA37D', mep: 'BA7DD', cable: 'BA7DC' });
  assert.deepEqual(B.simbolosDe(prov('PMM29'), []).regla, { ars: 'PMM29', mep: 'PM29D', cable: 'PM29C' });
  assert.deepEqual(B.simbolosDe(prov('TFU27'), []).regla, { ars: 'TFU27', mep: null, cable: null });
  const x = B.simbolosDe(prov('TFU27'), [{ ticker: 'TFU27', ars: '', mep: 'TF27D', cable: '' }]);
  assert.equal(x.enBase, true); assert.equal(x.mep, 'TF27D'); assert.equal(x.ars, 'TFU27'); assert.equal(x.cable, null);
  assert.equal(B.simbolosDe(on, [{ ticker: 'OTRO', mep: 'ZZZ' }]).enBase, false);
});

test('canonTk: la provincia queda con su ticker', () => {
  assert.equal(B.canonTk(prov('BA37D')), 'BA37D');
  assert.equal(B.canonTk(prov('CO32')), 'CO32');
});

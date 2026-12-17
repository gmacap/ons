// Extrae del index.html las funciones de cálculo y las devuelve como un módulo.
//
// La calculadora es un único index.html de ~500 KB sin build ni imports, así que no hay
// forma de importar sus funciones directamente. En vez de duplicarlas acá —que sería
// testear una copia y no el código real— se recortan del archivo contando llaves y se
// importan como un módulo en memoria (data: URL, sin archivos temporales).
//
// Si alguien renombra o borra una de estas funciones, la extracción falla con un error
// claro en vez de dejar los tests pasando sobre nada.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const INDEX = join(AQUI, '..', 'index.html');

/** Recorta `function nombre(...){...}` (o `async function`) contando llaves hasta balancear. */
function func(src, nombre) {
  const m = new RegExp('^(?:async )?function ' + nombre + '\\s*\\(', 'm').exec(src);
  if (!m) throw new Error(`extract: no encontré la función ${nombre}() en index.html`);
  let i = src.indexOf('{', m.index);
  if (i < 0) throw new Error(`extract: ${nombre}() sin cuerpo`);
  for (let j = i, prof = 0; j < src.length; j++) {
    if (src[j] === '{') prof++;
    else if (src[j] === '}' && --prof === 0) return src.slice(m.index, j + 1);
  }
  throw new Error(`extract: llaves sin balancear en ${nombre}()`);
}

/** Recorta `const nombre = (()=>{...})();` contando paréntesis hasta balancear (constantes armadas con una IIFE). */
function constante(src, nombre) {
  const i = src.indexOf('const ' + nombre + ' = (');
  if (i < 0) throw new Error(`extract: no encontré la constante ${nombre} en index.html`);
  for (let j = src.indexOf('(', i), prof = 0; j < src.length; j++) {
    if (src[j] === '(') prof++;
    else if (src[j] === ')' && --prof === 0) return src.slice(i, src.indexOf(';', j) + 1);   // incluye el () de la IIFE
  }
  throw new Error(`extract: paréntesis sin balancear en ${nombre}`);
}

/** Recorta `const nombre = {...};` contando llaves (objetos de varias líneas). */
function objeto(src, nombre) {
  const m = new RegExp('^const ' + nombre + '\\s*=\\s*\\{', 'm').exec(src);
  if (!m) throw new Error(`extract: no encontré el objeto ${nombre} en index.html`);
  for (let j = src.indexOf('{', m.index), prof = 0; j < src.length; j++) {
    if (src[j] === '{') prof++;
    else if (src[j] === '}' && --prof === 0) return src.slice(m.index, src.indexOf(';', j) + 1);
  }
  throw new Error(`extract: llaves sin balancear en ${nombre}`);
}

/** Primera línea que empieza con `prefijo` (para one-liners y constantes). */
function linea(src, prefijo) {
  const l = src.split('\n').find(x => x.startsWith(prefijo));
  if (!l) throw new Error(`extract: no encontré la línea que empieza con ${JSON.stringify(prefijo)}`);
  return l;
}

const EXPORTA = [
  'buildSchedule', 'activeCallScenarios', 'buildCallCF', 'applySettlement',
  'calcTIR', 'tirToTNA', 'tnaBase', 'adjustDate', 'yearFrac', 'callYield', '_rankYTC',
  'esFinDeMes', 'addMonths', 'primerCupon', 'tnaToTIR', 'setModoTNA', 'tasaCupon',
  'SOBERANOS', 'cuponDe', 'PROVINCIAS', 'fichaProvincia', 'esDelTipo', 'tipoDeCatalogo',
  // curva TIR vs duration
  'YC_COL', 'YC_SOB', 'NS_LAMBDAS', 'esPuntoSano', 'familiaSob', 'nsFactores', 'valorNS', 'ajusteNS',
  'tirEnCurva', 'muestrearNS', 'curvasSoberanas', 'spreadSob', 'ycClave', 'ycGrupos', 'ycActivos', 'marcaSVG',
  // calendario de licitaciones
  'licFechaAR', 'licHorario', 'licEstado', 'licCorto', 'licTitulo', 'licEmisor', 'licMesRango', 'licSuave',
  'licSemanas', 'licMonto', 'licPlazo',
  // documentos del MAE y borradores
  'DOC_MAE_TIPO', 'docTipoMae', 'docsMaeOrdenados', 'valorAvisoTxt',
  // cronograma de amortización de la ficha de alta
  'cuotasIguales', 'cronogramaAmort', 'errorAmort',
  // precio promedio operado de la semana
  'semanaDesde', 'promedioOperado',
  // monto en circulación
  'fmtCirc', 'circDe', 'circTitle', 'vrAl', 'pctCirculante',
  // exportar la tabla a Excel
  'serialExcel', 'ruedaDe', 'celdaExcel', 'hojaExcel', 'XL_PCT', 'XL_FECHA',
  // filtros de ON en Movimientos de FCI
  'mesesPorAnio', 'estadoAnio', 'resumenMeses', 'ordenRatings', 'tickerFci', 'filtroTenencias',
  // datos para bonosAR y de bonosAR
  'precioPorRueda', 'tasasAl', 'cierrePrevio', 'soberanosNuevos', 'setDeBonosAR', 'liquidacion', 'dolarProy', 'tirEnPesos', 'agendaONs', 'canonTk', 'simbolosDe',
  // Monitor NY de bonosAR
  'monitorParaBonosAR', 'setBonds', 'calcCC',
];

export async function cargar() {
  const src = readFileSync(INDEX, 'utf8');
  const partes = [
    'const PERF = null;',
    'let _CF_EPOCH = 0;',
    // La base de la TNA es un global de la página; acá arranca en el default y los tests la cambian.
    "let TNA_MODO = 'cupon';",
    'function setModoTNA(m){ TNA_MODO = m; }',
    linea(src, 'let HOLIDAYS='),
    func(src, 'dkey'),
    'const HOLIDAY_SET = new Set(HOLIDAYS.map(dkey));',
    func(src, 'isHoliday'),
    linea(src, 'function adjustDate(dt){'),
    func(src, 'yearFrac'),
    func(src, 'esFinDeMes'),
    func(src, 'addMonths'),
    func(src, 'primerCupon'),
    func(src, 'tasaCupon'),
    func(src, 'cuponDe'),
    constante(src, 'SOBERANOS'),
    func(src, 'fichaSoberano'),
    constante(src, 'PROVINCIAS'),
    func(src, 'fichaProvincia'),
    func(src, 'esDelTipo'),
    func(src, 'tipoDeCatalogo'),
    func(src, 'soberanosNuevos'),
    func(src, 'buildSchedule'),
    linea(src, 'const YC_COL'),
    objeto(src, 'YC_SOB'),
    linea(src, 'const NS_LAMBDAS'),
    ...['esPuntoSano', 'familiaSob', 'nsFactores', 'valorNS', 'minCuadPond', 'ajustarNS', 'ajusteNS', 'tirEnCurva',
        'muestrearNS', 'curvasSoberanas', 'spreadSob', 'ycValor', 'ycClave', 'ycGrupos', 'ycActivos',
        'marcaSVG'].map(n => func(src, n)),
    func(src, 'activeCallScenarios'),
    func(src, 'buildCallCF'),
    func(src, 'applySettlement'),
    func(src, 'calcTIR'),
    func(src, '_tnaModo'),
    func(src, 'tirToTNA'),
    func(src, 'tnaBase'),
    func(src, 'tnaToTIR'),
    linea(src, 'const YTC_DIAS_CORTO ='),
    func(src, 'callYield'),
    func(src, '_rankYTC'),
    linea(src, 'const LIC_MINUS='),
    linea(src, 'const LIC_PROV='),
    linea(src, 'const LIC_SIGLAS='),
    ...['licFechaAR', 'licHorario', 'licEstado', 'licCorto', 'licTitulo', 'licEmisor', 'licMesRango', 'licSuave', 'licSemanas', 'licMonto', 'licPlazo'].map(n => func(src, n)),
    objeto(src, 'DOC_MAE_TIPO'),
    linea(src, 'const DOC_MAE_ORDEN='),
    ...['docTipoMae', 'docsMaeOrdenados', 'valorAvisoTxt', 'cuotasIguales', 'cronogramaAmort', 'errorAmort',
        'semanaDesde', 'promedioOperado'].map(n => func(src, n)),
    linea(src, 'const _fmtDMY='),
    objeto(src, 'CIRC_FUENTE'),
    ...['fmtCirc', 'circDe', 'circTitle', 'vrAl', 'pctCirculante'].map(n => func(src, n)),
    linea(src, 'const XL_PCT='),
    func(src, 'ytwTexto'),
    // getRating lee el mapa de calificaciones de la página; acá alcanza con un campo del bono.
    "function getRating(b){ return b._rating || ''; }",
    ...['serialExcel', 'ruedaDe', 'celdaExcel', 'hojaExcel'].map(n => func(src, n)),
    linea(src, 'const MESES_CORTO='),
    linea(src, 'const RATING_OPTIONS ='),
    ...['mesesPorAnio', 'estadoAnio', 'resumenMeses', 'ordenRatings'].map(n => func(src, n)),
    objeto(src, 'FCI_TICKER'),
    ...['tickerFci', 'filtroTenencias'].map(n => func(src, n)),
    // flujosDe arma el cronograma desde la ficha y el caché; acá alcanza con los flujos puestos a mano.
    'function flujosDe(b){ return b._flujos; }',
    'let DE_BONOSAR = {liq:null, dolar:[]};',
    'function setDeBonosAR(d){ DE_BONOSAR = d; }',
    ...['nextBusinessDay', 'precioPorRueda', 'tasasAl', 'cierrePrevio', 'liquidacion', 'dolarProy', 'tirEnPesos', 'canonTk', 'simbolosDe', 'agendaONs'].map(n => func(src, n)),
    // Monitor NY: el catálogo de la página se pone a mano y el cronograma se arma sin el caché.
    'let bonds = []; const _D912 = {corp:new Set(), sob:new Set()};',
    'function setBonds(x){ bonds = x; }',
    ...['generateCashflows', 'calcCC', 'buildCFEntry', 'monitorParaBonosAR'].map(n => func(src, n)),
    'function cfEntry(b){ return b && b.venc ? buildCFEntry(b, "") : null; }',
    `export { ${EXPORTA.join(', ')}, YTC_DIAS_CORTO };`,
  ];
  const mod = partes.join('\n\n');
  const abre = (mod.match(/{/g) || []).length, cierra = (mod.match(/}/g) || []).length;
  if (abre !== cierra) throw new Error(`extract: llaves desbalanceadas (${abre} vs ${cierra})`);
  return import('data:text/javascript;base64,' + Buffer.from(mod, 'utf8').toString('base64'));
}

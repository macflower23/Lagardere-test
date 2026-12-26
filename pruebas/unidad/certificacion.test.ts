import { describe, expect, it } from 'vitest';
import { calcula, certVacia, mesDeCobro, mesMas, vigente, type Contrato, type Entrada } from '../../src/comun/certificacion.ts';
import { aplicaImporte, importeVacio, margenes, nombrePaso, pasoDe, type Accion, type Importe } from '../../src/comun/importes.ts';
import { aplica, ErrorOp, hayQueCobrar, minutos, type Datos, type Operacion, type Quien, type TipoOp } from '../../src/comun/operaciones.ts';
import { PERFIL, type Permiso } from '../../src/comun/permisos.ts';
import type { Autoria, Trabajo } from '../../src/comun/tipos.ts';

const EN = '2026-11-20T10:00:00.000Z', F: Autoria = { por: 'jefe', nombre: 'Jefe', en: EN };
let n = 0;
const op = <T extends TipoOp>(tipo: T, datos: Datos[T], momento = EN) => ({ id: `op-${++n}-xx`, ap: 'VGO', trabajo: 'trab-1', tipo, datos, momento }) as unknown as Operacion;
const q = (uid: string, permisos: Permiso[] = PERFIL.jefe.permisos): Quien => ({ uid, nombre: uid, miembro: { nombre: uid, perfil: 'jefe', activo: true, modulos: ['incidencias'], permisos } });
const JEFE = q('jefe'), ANA = q('ana', ['trabajar']);
const falla = (f: () => unknown): ErrorOp => { try { f(); } catch (e) { return e as ErrorOp; } throw new Error('tenía que fallar'); };
const hecha = (id: string, c: Partial<Trabajo>, gastos: [string, number, string?][] = [], dia = '2026-11-12'): Trabajo => {
  let t = aplica(null, op('crear', { modulo: 'incidencias', titulo: id, descripcion: '', lugar: '', zona: '', categoria: '', previsto: dia, hora: '', tecnicos: {} }), JEFE, EN).trabajo;
  for (const [i, [nombre, cantidad, material]] of gastos.entries()) t = aplica(t, op('gastar', { gasto: `gas-${i}`, nombre, cantidad, ...(material && { material }) }), ANA, EN).trabajo;
  t = aplica(aplica(t, op('sinFoto', { motivo: 'x' }), ANA, EN).trabajo, op('completar', {}), ANA, EN).trabajo;
  t = { ...t, id, numero: id, ...c, completado: { ...F, dia }, cerrado: dia };
  return { ...t, porCobrar: hayQueCobrar(t) };
};
const cambia = (i: Importe | null, t: Trabajo, ...l: Accion[]) => l.reduce<Importe | null>((a, x) => aplicaImporte(a, t, x, JEFE, F).importe, i)!;
const doc = (clase: 'oferta' | 'propio' | 'pedido', id = `d-${++n}x`): Accion => ({ que: 'documento', id, clase, archivo: `ar-${n}`, nombre: 'Uno.pdf', tipo: 'application/pdf' });
const aprobada = (t: Trabajo, venta: number) => cambia(null, t, { que: 'abrir' }, doc('oferta'), { que: 'cifras', coste: 100, venta }, doc('propio'), { que: 'aprobar' }, { que: 'hito', hito: 'aena', dia: '2026-11-18' });
const CONTRATO: Contrato = { expediente: 'E', empresa: {} as never, cliente: {} as never, fijos: [{ desde: '2026-01', importe: 500000 }], version: 1 };
const entrada = (c: Partial<Entrada> = {}): Entrada => ({ mes: '2026-11', cert: null, contrato: CONTRATO, precios: {}, trabajos: [], importes: {}, emitidos: new Set(), ...c });

describe('certificación', () => {
  it('suma fijo, penalización, material y obras al céntimo', () => {
    const a = hecha('0229', {}, [['Fluxor', 4, 'm-flux'], ['Teflón', 0.5]]), b = hecha('0207', { menor: true });
    const { cuenta, problemas } = calcula(entrada({
      trabajos: [a, b], precios: { 'm-flux': [{ desde: '2026-01-01', importe: 3850 }] },
      importes: { '0229': cambia(null, a, { que: 'precio', gasto: 'gas-1', precio: 215 }), '0207': aprobada(b, 86400) },
      cert: { ...certVacia('2026-11', F), ajustes: { 'a-1': { tipo: 'penalizacion', concepto: 'Retraso', importe: -12000 } }, lineas: { 'l-1': { nombre: 'Pilas', cantidad: 24, precio: 115 } } },
    }));
    expect(problemas).toEqual([]);
    // 0,5 × 2,15 € son 1,075 €: cada línea se redondea a 1,08 €.
    expect(cuenta.totales).toEqual({ fijo: 500000, ajustes: -12000, neto: 488000, material: 15400 + 108 + 2760, obras: 86400, total: 488000 + 18268 + 86400 });
    expect(cuenta.material.reduce((s, l) => s + l.importe, 0)).toBe(cuenta.totales.material);
  });
  it('dice qué falta: precio, importe, aprobación y fijo', () => {
    const a = hecha('0221', {}, [['Electroválvula', 2]]), b = hecha('0238', { menor: true });
    const p = (c: Partial<Entrada>) => calcula(entrada(c)).problemas.map((x) => x.que);
    expect(p({ trabajos: [a, b] })).toEqual(['importe', 'aprobacion', 'precio']);
    expect(p({ contrato: null })).toEqual(['fijo']);
    expect(p({ contrato: { ...CONTRATO, fijos: [{ desde: '2026-12', importe: 1 }] } })).toEqual(['fijo']);
  });
  it('un precio de 0 € vale 0 y no cuenta como «falta»', () => {
    const a = hecha('0221', {}, [['Cedido', 2]]);
    const r = calcula(entrada({ trabajos: [a], importes: { '0221': cambia(null, a, { que: 'precio', gasto: 'gas-0', precio: 0 }) }, contrato: { ...CONTRATO, fijos: [{ desde: '2026-01', importe: 0 }] } }));
    expect(r.problemas).toEqual([]);
    expect(r.cuenta.totales.total).toBe(0);
  });
  it('un precio nuevo no cambia lo hecho antes', () => {
    const l = [{ desde: '2026-01-01', importe: 100 }, { desde: '2026-11-15', importe: 120 }], x = (dia: string) => calcula(entrada({ precios: { m: l }, trabajos: [hecha('1', {}, [['A', 1, 'mmmm']], dia)].map((t) => ({ ...t, materiales: Object.fromEntries(Object.entries(t.materiales).map(([k, g]) => [k, { ...g, material: 'm' }])) })) })).cuenta.totales.material;
    expect([x('2026-11-14'), x('2026-11-15')]).toEqual([100, 120]);
    expect(vigente(l, '2025-12-31')).toBeNull();
  });
  it('lo terminado en un mes ya emitido pasa al siguiente, y no se cobra dos veces', () => {
    const t = hecha('1', {}, [['A', 1]], '2026-10-30');
    expect(mesDeCobro(t, undefined, new Set())).toBe('2026-10');
    expect(mesDeCobro(t, undefined, new Set(['2026-10', '2026-11']))).toBe('2026-12');
    expect(calcula(entrada({ trabajos: [{ ...t, certificado: '2026-10', porCobrar: false }] })).cuenta.trabajos).toEqual([]);
    expect(mesDeCobro(t, cambia(null, t, { que: 'mes', mes: '2027-01', motivo: 'Acordado' }), new Set())).toBe('2027-01');
    expect(mesDeCobro(t, cambia(null, t, { que: 'mes', mes: 'no', motivo: 'Garantía' }), new Set())).toBeNull();
    expect([mesMas('2026-12', 1), mesMas('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
  });
  it('con importe cerrado no se suma además el material', () => {
    const t = hecha('1', {}, [['A', 3]]);
    expect(calcula(entrada({ trabajos: [t], importes: { 1: cambia(null, t, { que: 'cifras', coste: null, venta: 9000 }) } })).cuenta.totales.material).toBe(9000);
  });
});

describe('presupuesto', () => {
  const t = hecha('0240', { menor: true });
  it('el paso sale de lo que hay', () => {
    let i = cambia(null, t, { que: 'abrir' });
    const pasos = [pasoDe(i)];
    for (const a of [doc('oferta'), { que: 'cifras', coste: 1000, venta: 1300 }, doc('propio'), { que: 'aprobar' }, { que: 'hito', hito: 'enviado', dia: '2026-11-19' }, { que: 'hito', hito: 'aena', dia: '2026-11-20' }] as Accion[]) { i = cambia(i, t, a); pasos.push(pasoDe(i)); }
    expect(pasos).toEqual(['oferta', 'oferta', 'propio', 'aprobar', 'interno', 'interno', 'aena']);
    expect(i.presupuesto?.aena?.importe).toBe(1300);
  });
  it('dice lo que falta de verdad: la oferta o el importe', () => {
    const i = cambia(null, t, { que: 'abrir' });
    expect(nombrePaso(i)).toBe('Falta oferta');
    expect(nombrePaso(cambia(i, t, { que: 'sinOferta', valor: true }))).toBe('Falta importe');
    expect(nombrePaso(cambia(i, t, doc('oferta')))).toBe('Falta importe');
  });
  it('no se salta pasos ni cambia lo aprobado', () => {
    const i = cambia(null, t, { que: 'abrir' });
    expect(falla(() => cambia(i, t, { que: 'aprobar' })).codigo).toBe('estado');
    expect(falla(() => cambia(i, t, { que: 'hito', hito: 'aena', dia: '2026-11-20' })).codigo).toBe('estado');
    const a = aprobada(t, 5000);
    for (const x of [{ que: 'cifras', coste: 1, venta: 2 }, doc('propio'), { que: 'sinOferta', valor: true }] as Accion[]) expect(falla(() => cambia(a, t, x)).message).toContain('aprobado');
    expect(pasoDe(cambia(a, t, doc('pedido')))).toBe('aena');
    expect(pasoDe(cambia(a, t, { que: 'retirar', motivo: 'Cambia el alcance' }))).toBe('aprobar');
    expect(falla(() => cambia(cambia(i, t, doc('oferta'), { que: 'cifras', coste: 1, venta: 2 }, doc('propio'), { que: 'aprobar' }), t, { que: 'hito', hito: 'enviado', dia: '2026-11-21' })).message).toContain('futura');
  });
  it('rechazar pide motivo y corregir lo vuelve a presentar', () => {
    const i = cambia(null, t, { que: 'abrir' }, doc('oferta'), { que: 'cifras', coste: 1, venta: 2 }, doc('propio'));
    expect(falla(() => cambia(i, t, { que: 'rechazar', motivo: ' ' })).codigo).toBe('datos');
    const r = cambia(i, t, { que: 'rechazar', motivo: 'Muy caro' });
    expect(pasoDe(r)).toBe('rechazado');
    expect(pasoDe(cambia(r, t, { que: 'cifras', coste: 1, venta: 1 }))).toBe('aprobar');
  });
  it('quien no ve importes o no aprueba, no puede', () => {
    const con = (p: Permiso[], a: Accion, i: Importe | null = null) => falla(() => aplicaImporte(i, t, a, q('x', p), F)).codigo;
    expect(con(['trabajar', 'planificar'], { que: 'abrir' })).toBe('permiso');
    expect(con(['planificar', 'importes'], { que: 'aprobar' }, cambia(null, t, { que: 'abrir' }))).toBe('permiso');
    expect(con(['planificar', 'importes'], { que: 'excepcion', motivo: 'x' })).toBe('permiso');
  });
  it('lo certificado no se toca', () => {
    expect(falla(() => cambia({ ...importeVacio(t, F), certificada: '2026-11' }, t, { que: 'cifras', coste: 1, venta: 2 })).message).toContain('noviembre');
    expect(falla(() => cambia(null, { ...t, certificado: '2026-11' }, { que: 'cifras', coste: 1, venta: 2 })).codigo).toBe('estado');
  });
  it('margen sobre venta y sobre coste, sin confundirlos', () => {
    expect(margenes(8000, 10000)).toEqual({ ganancia: 2000, sobreVenta: 20, sobreCoste: 25 });
    expect(margenes(null, 1)).toBeNull();
    expect(margenes(0, 0)).toEqual({ ganancia: 0, sobreVenta: null, sobreCoste: null });
  });
});

describe('parte y material de la incidencia', () => {
  it('el técnico apunta antes de completar; después solo la oficina', () => {
    const t = hecha('1', {}, [['A', 1]]), g = op('gastar', { gasto: 'gas-9', nombre: 'B', cantidad: 1 });
    expect(falla(() => aplica(t, g, ANA, EN)).codigo).toBe('estado');
    expect(Object.keys(aplica(t, g, JEFE, EN).trabajo.materiales)).toHaveLength(2);
    expect(falla(() => aplica({ ...t, certificado: '2026-11' }, g, JEFE, EN)).message).toContain('noviembre');
    for (const x of [op('reabrir', { motivo: 'x' }), op('baja', { motivo: 'x' })]) expect(falla(() => aplica({ ...t, certificado: '2026-11' }, x, JEFE, EN)).codigo).toBe('estado');
  });
  it('quitar el único material deja de haber algo que cobrar', () => {
    const t = hecha('1', {}, [['A', 1]]);
    expect(t.porCobrar).toBe(true);
    expect(aplica(t, op('gastar', { gasto: 'gas-0', nombre: 'A', cantidad: null }), JEFE, EN).trabajo.porCobrar).toBe(false);
  });
  it('la oficina corrige el día en que se resolvió y cambia el mes de cobro', () => {
    const t = hecha('1', {}, [['A', 1]], '2026-11-01'), r = (dia: string, antes = '2026-11-01') => op('resuelto', { dia, antes });
    const x = aplica(t, r('2026-10-31'), JEFE, EN);
    expect([x.trabajo.completado!.dia, x.trabajo.cerrado, mesDeCobro(t, undefined, new Set()), mesDeCobro(x.trabajo, undefined, new Set())]).toEqual(['2026-10-31', '2026-10-31', '2026-11', '2026-10']);
    expect(x.cambios).toEqual([{ campo: 'Fecha de resolución', antes: '01/11/2026', despues: '31/10/2026' }]);
    expect(falla(() => aplica(t, r('2026-10-31'), ANA, EN)).codigo).toBe('permiso');
    expect(falla(() => aplica(t, r('2026-11-21'), JEFE, EN)).codigo).toBe('datos');
    expect(falla(() => aplica(t, r('2026-10-30', '2026-11-02'), JEFE, EN)).codigo).toBe('conflicto');
    expect(falla(() => aplica({ ...t, certificado: '2026-11' }, r('2026-10-31'), JEFE, EN)).codigo).toBe('estado');
  });
  it('cantidades y horas', () => {
    const t = hecha('1', {});
    for (const cantidad of [0, -1, NaN, 1e9, 1.23456]) expect(falla(() => aplica(t, op('gastar', { gasto: 'gas-1', nombre: 'A', cantidad }), JEFE, EN)).codigo).toBe('datos');
    expect(aplica(t, op('gastar', { gasto: 'gas-1', nombre: 'A', cantidad: 1.234 }), JEFE, EN).trabajo.materiales['gas-1']!.cantidad).toBe(1.234);
    expect([minutos('08:15', '09:40'), minutos('23:30', '00:15'), minutos('', '09:00')]).toEqual([85, 45, null]);
  });
});

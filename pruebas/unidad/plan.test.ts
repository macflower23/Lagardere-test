import { describe, expect, it } from 'vitest';
import { agrupa, corto, enDia, hojaDe, quienDe, seccionDe, seccionesDe } from '../../src/comun/plan.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

const H = '2026-12-16', firma = { por: 'a', nombre: 'Ana Prueba Larga', en: '' };
let n = 0;
const t = (x: Partial<Trabajo>) => ({ id: `t${++n}`, modulo: 'vegetacion', titulo: 'T', categoria: '', previsto: H, hora: '', tecnicos: {}, bloques: [], abierto: true, estado: 'previsto', ...x }) as Trabajo;
const hecho = (dia: string, x: Partial<Trabajo> = {}) => t({ abierto: false, estado: 'completado', cerrado: dia, completado: { ...firma, dia }, previsto: dia, ...x });

describe('en qué apartado va', () => {
  it('cada labor, en el suyo', () => expect((['desbroce', 'corte', 'altura', 'aviso', 'peligro', 'actuacion', 'extra'] as const).map((labor) => seccionDe(t({ labor })))).toEqual(['desbroce', 'vallado', 'control', 'avisos', 'avisos', 'puntual', 'extra']));
  it('los partes RGS no se mezclan con lo de cada día', () => {
    expect(seccionDe(t({ bloques: [{ id: 'b', clase: 'tabla', texto: '', modelo: 'rgs03' }] }))).toBe('control');
    expect(seccionDe(t({ modulo: 'limpieza', bloques: [{ id: 'b', clase: 'tabla', texto: '', modelo: 'limpieza' }] }))).toBe('diario');
  });
  it('cada aeropuerto enseña solo los suyos', () => {
    expect(seccionesDe(['incidencias', 'preventivos'])).toEqual(['preventivos', 'incidencias']);
    expect(seccionesDe(['vegetacion', 'limpieza'])).toEqual(['diario', 'desbroce', 'avisos', 'vallado', 'control', 'puntual']);
    expect(seccionesDe(['limpieza'])).toEqual(['diario', 'avisos']);
  });
});
describe('qué día sale', () => {
  it('lo previsto, su día', () => { expect(enDia(t({}), H, H)).toBe('toca'); expect(enDia(t({}), '2026-12-17', H)).toBeNull(); });
  it('lo que se pasó sale hoy como atrasado, y el día que tocaba también', () => { const x = t({ previsto: '2026-12-11' }); expect(enDia(x, H, H)).toBe('tarde'); expect(enDia(x, '2026-12-11', H)).toBe('toca'); expect(enDia(x, '2026-12-14', H)).toBeNull(); });
  it('un aviso sin resolver sigue saliendo cada día sin contar como atrasado', () => expect(enDia(t({ labor: 'aviso', previsto: '2026-12-01' }), H, H)).toBe('toca'));
  it('lo que dura varios días sale en todos', () => { const x = t({ previsto: '2026-12-15', hasta: '2026-12-18' }); expect(['2026-12-14', '2026-12-15', H, '2026-12-18', '2026-12-19'].map((d) => enDia(x, d, H))).toEqual([null, 'toca', 'toca', 'toca', null]); });
  it('una incidencia sin fecha solo sale si está en marcha', () => { expect(enDia(t({ modulo: 'incidencias', sinFecha: true }), H, H)).toBeNull(); expect(enDia(t({ modulo: 'incidencias', sinFecha: true, estado: 'curso' }), H, H)).toBe('toca'); });
  it('un preventivo hecho tarde cuenta el día que tocaba y el día que se hizo', () => { const x = hecho(H, { modulo: 'preventivos', previsto: '2026-12-11' }); expect(enDia(x, '2026-12-11', H)).toBe('toca'); expect(enDia(x, H, H)).toBe('toca'); });
  it('un desbroce hecho otro día va en el día que se hizo', () => { const x = hecho('2026-12-15', { labor: 'desbroce', previsto: '2026-12-14' }); expect(enDia(x, '2026-12-15', H)).toBe('toca'); expect(enDia(x, '2026-12-14', H)).toBeNull(); });
});
describe('la hoja', () => {
  const l = [t({ labor: 'desbroce', titulo: 'Desbroce Z-10' }), t({ labor: 'desbroce', titulo: 'Desbroce Z-9' }), hecho(H, { modulo: 'limpieza', titulo: 'A' }), t({ modulo: 'limpieza', titulo: 'B' }), t({ modulo: 'limpieza', previsto: '2026-12-14', tipo: 'x' })], h = hojaDe(l, H, H, ['vegetacion', 'limpieza']);
  it('cuenta lo de hoy, sin sumar lo atrasado', () => expect([h.hechos, h.total, h.tarde.length]).toEqual([1, 4, 1]));
  it('una incidencia en marcha desde hace meses se ve pero no baja el avance', () => { const x = hojaDe([hecho(H), t({ modulo: 'incidencias', sinFecha: true, estado: 'curso' })], H, H, ['incidencias']); expect([x.hechos, x.total, x.secciones.find((s) => s.k === 'incidencias')!.l.length]).toEqual([1, 1, 1]); });
  it('ordena como se lee, y lo hecho al final', () => { expect(h.secciones.find((s) => s.k === 'desbroce')!.l.map((x) => x.titulo)).toEqual(['Desbroce Z-9', 'Desbroce Z-10']); expect(h.secciones.find((s) => s.k === 'diario')!.l.map((x) => x.titulo)).toEqual(['B', 'A']); });
  it('la extraordinaria sale solo si la hay', () => { expect(h.secciones.some((s) => s.k === 'extra')).toBe(false); expect(hojaDe([t({ labor: 'extra' })], H, H, ['vegetacion']).secciones[0]!.k).toBe('extra'); });
  it('junta lo repetido y pone antes lo que más falta', () => expect(agrupa([t({ tipo: 'a', categoria: 'Papeleras' }), t({ tipo: 'b', categoria: 'Aseos' }), t({ tipo: 'b', categoria: 'Aseos' }), t({ titulo: 'Suelto' })]).map((g) => [g.t, g.l.length])).toEqual([['Aseos', 2], ['Papeleras', 1], ['Suelto', 1]]));
});
it('nombres', () => {
  expect(corto({ titulo: 'Desbroce Z-47 CAMPO', zonaId: 'z' })).toBe('Z-47 CAMPO');
  expect(corto({ titulo: 'Desbroce a mano' })).toBe('Desbroce a mano');
  expect(quienDe({ completado: { ...firma, dia: H }, tecnicos: {} })).toBe('Ana Prueba');
  expect(quienDe({ completado: { por: 'origen', nombre: 'App anterior', en: '', dia: H }, tecnicos: {} })).toBe('');
});

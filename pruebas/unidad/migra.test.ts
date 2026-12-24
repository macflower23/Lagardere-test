// La migración con datos inventados: nada se pierde, nada se cuenta dos veces y repetir da lo mismo.
import { describe, expect, it } from 'vitest';
import { conHora } from '../../src/comun/fechas.ts';
import { cuadra, cuadres } from '../../herramientas/migra/cuadres.ts';
import { constantes, type Origen } from '../../herramientas/migra/origen.ts';
import { dMA, enNombre, leeMedida, Libro, lista, mediodia, Personas, repara, trabajoVacio } from '../../herramientas/migra/util.ts';
import { enTitulo } from '../../herramientas/migra/vegetacion.ts';
import { altas, corteDe, fijoDe } from '../../herramientas/migra.ts';
import { destino, type SerieNueva } from '../../herramientas/migra/preventivos.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

describe('el libro de cuentas', () => {
  it('no deja contar dos veces ni dar dos destinos', () => {
    const l = new Libro(); l.lee('Cosa', 1); l.migra('Cosa', 1, 'x');
    expect(() => l.lee('Cosa', 1)).toThrow(); expect(() => l.descarta('Cosa', 1, 'no')).toThrow();
  });
  it('enseña lo que se ha leído y no tiene destino', () => {
    const l = new Libro(); for (const i of [1, 2, 3, 4]) l.lee('Cosa', i);
    l.migra('Cosa', 1, 'x'); l.une('Cosa', 2, 'con la 1'); l.descarta('Cosa', 3, 'vacía');
    expect(l.resumen()[0]).toMatchObject({ leidos: 4, migrados: 1, unidos: 1, descartados: 1, perdidos: 1 });
  });
});
describe('leer lo que se tecleó', () => {
  it('repara letras estropeadas y deja bien las que ya lo estaban', () => {
    expect(repara(Buffer.from('CÁMARA', 'utf8').toString('latin1'))).toBe('CÁMARA'); expect(repara('CÁMARA')).toBe('CÁMARA');
  });
  it('fechas y medidas', () => { expect(dMA('9/7/2026')).toBe('2026-07-09'); expect(leeMedida('57,5')).toBe(57.5); expect(leeMedida('57-')).toBeNull(); expect(leeMedida('')).toBeNull(); });
  it('títulos a partir de un texto largo', () => { expect(enTitulo('Cortar junto a la valla norte. Avisar antes a seguridad y dejar libre el paso de los vehículos de emergencia.')).toBe('Cortar junto a la valla norte'); expect(enTitulo('palabra '.repeat(40)).length).toBeLessThanOrEqual(90); expect(enTitulo('')).toBe('Sin título'); });
  it('listas guardadas como objeto', () => expect(lista({ 0: 'a', 1: null, 2: 'b' })).toEqual(['a', 'b']));
  it('una persona escrita de dos formas es la misma', () => { const p = new Personas({ VGO: ['ANA PRUEBA'], IBZ: ['Ana Prueba'] }); expect(p.lista.size).toBe(1); expect(p.busca('ana prueba').por).toBe(p.busca('ANA PRUEBA').por); expect(p.busca('Otra').por).toBe('origen'); expect(enNombre('ANA PRUEBA')).toBe('Ana Prueba'); });
  it('un nombre incompleto no crea otra persona', () => { const p = new Personas({ VGO: ['ANA PRUEBA LARGA', 'ANA PRUEBA', 'EVA'] }); expect(p.lista.size).toBe(2); expect(p.busca('Ana Prueba').nombre).toBe('Ana Prueba Larga'); });
  it('lee una constante sin ejecutar el resto del programa', () => expect(constantes("alerta();\nconst A=[{k:'x',v:1}];\nfalla(", ['A']).A).toEqual([{ k: 'x', v: 1 }]));
  it('importe fijo', () => { expect(fijoDe('S.certif={fijo:1234.5,x:1}')).toBe(123450); expect(() => fijoDe('nada')).toThrow(); });
});
describe('los cuadres se dan cuenta', () => {
  const o = { incidencias: { inc: { 1: { estado: 'COMPLETADO' }, 2: { estado: 'PENDIENTE' } } }, preventivos: { preventivos: {} }, vegetacion: { zonas: [{ id: 1, nombre: 'A', desbroceHistorial: [{ fecha: Date.parse('2026-07-02T10:00Z'), areaHecha: 100.4 }] }] }, js: {}, carpeta: '' } as unknown as Origen;
  const t = (x: Partial<Trabajo>) => ({ ...structuredClone(trabajoVacio), id: 'x', titulo: 't', previsto: '2026-07-02', abierto: false, creado: { por: 'a', nombre: 'A', en: '' }, cambiado: { por: 'a', nombre: 'A', en: '' }, ...x }) as Trabajo;
  const sale = (VGO: Trabajo[], m2: number) => cuadres(o, { VGO, IBZ: [t({ modulo: 'vegetacion', labor: 'desbroce', zonaId: 'z-001', completado: { por: 'a', nombre: 'A', en: '', dia: '2026-07-02' }, pasada: { forma: 1, celdas: '', m2, total: 200 } })], zonas: [], certs: [] }, 0, '2026-08-01');
  const mal = (l: ReturnType<typeof sale>) => l.filter((c) => c.unidad !== 'eur' && !/Fotos/.test(c.titulo) && c.filas.some((f) => !cuadra(c, f))).map((c) => c.titulo);
  const uno = t({ modulo: 'incidencias', estado: 'completado' }), dos = t({ modulo: 'incidencias', estado: 'previsto' });
  it('si está todo, cuadra', () => expect(mal(sale([uno, dos], 100))).toEqual([]));
  it('si falta una incidencia, lo dice', () => expect(mal(sale([uno], 100))).toEqual(['Incidencias por estado']));
  it('si cambian los metros, lo dice', () => expect(mal(sale([uno, dos], 150))).toEqual(['Metros cuadrados desbrozados por zona', 'Metros cuadrados desbrozados por mes']));
});

describe('horas que nadie apuntó', () => {
  it('no se enseñan, y las de verdad sí', () => {
    expect(conHora(mediodia('2026-07-01'), ' a las ')).toBe('');
    expect(conHora('2026-07-01T06:30:12.345Z', ' a las ')).toBe(' a las 08:30');
  });
});

describe('el mes del cambio no se queda sin un mensual ni lo repite', () => {
  const lunes: SerieNueva = { id: 's-1', ap: 'VGO', tipo: 't', regla: { cada: 'mes', meses: 1, orden: 1, diaSemana: 1 }, ancla: '2026-07-06', viejas: ['2026-08-24', '2026-09-07'], antes: ['2026-07-06'] };
  it('lleva como pendiente lo que la serie ya no va a crear ese mes', () => {
    expect(destino('2026-08-24', '2026-08-13', lunes)).toBe('pasa');
    expect(destino('2026-09-07', '2026-08-13', lunes)).toBe('serie');
    expect(destino('2026-08-24', '2026-08-01', lunes)).toBe('serie');
  });
  it('en los diarios y semanales basta con la serie', () => expect(destino('2026-08-14', '2026-08-13', { regla: { cada: 'semana', dias: [5] }, ancla: '2026-07-03' })).toBe('serie'));
  it('lo que quedó entre una copia vieja y el inicio no se da por creado', () => expect(destino('2026-08-14', '2026-12-24', lunes)).toBe('antiguo'));
  it('si el de este mes ya tocó, empieza en el siguiente', () => {
    const dia18: SerieNueva = { ...lunes, regla: { cada: 'mes', meses: 1, dia: 18 }, antes: ['2026-08-05'], viejas: ['2026-09-18'] };
    expect(altas([dia18], '2026-08-13')[0]!.serie.desde).toBe('2026-09-18');
    expect(altas([{ ...dia18, viejas: ['2026-08-18'] }], '2026-08-13')[0]!.serie.desde).toBe('2026-08-18');
  });
  it('con una copia reciente todo lo de antes de hoy es trabajo de verdad', () => { expect(corteDe('2026-08-10', '2026-08-13')).toBe('2026-08-12'); expect(corteDe('2026-08-12', '2026-12-24')).toBe('2026-08-12'); });
});

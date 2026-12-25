import { COLUMNAS, escribeFilas, leeFilas, type Fila } from '../../src/comun/fichas.ts';
import { filasRgs01, frases } from '../../src/comun/partesPdf.ts';
import type { CfgPartes } from '../../src/comun/partes.ts';
import { describe, expect, it } from 'vitest';
import { sumaDias } from '../../src/comun/fechas.ts';
import { celda, vacias, type Bloque } from '../../src/comun/fichas.ts';
import { deMetros, dentro, esJunto, junta, leeSitio, longitud, malla, mezcla, pares, ponSitio, separa, sitioNombre, superficie, tapados } from '../../src/comun/geo.ts';
import { aplica, conPendientes, ErrorOp, estaAtrasado, falta, leeBloques, type Datos, type Operacion, type Quien, type TipoOp } from '../../src/comun/operaciones.ts';
import { semanaIso, semanasDe } from '../../src/comun/partes.ts';
import { PERFIL } from '../../src/comun/permisos.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import { aporta, conTrabajos, cuentaMes, midePasada, repinta, situa, todosLosCuadros, type Hecho, type Zona } from '../../src/comun/vegetacion.ts';

const O = { lat: 40, lng: 2 }, caja = (x: number, y: number, w: number, h: number) => ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as [number, number][]).flatMap((q) => { const s = deMetros(q, O); return [s.lat, s.lng]; });
const H = '2026-07-15', zona = (mas: Partial<Zona> = {}): Zona => { const puntos = mas.puntos ?? caja(0, 0, 200, 100); return { id: 'zona-1', clase: 'area', codigo: 'Z-01', nombre: 'Prueba', descripcion: '', categoria: 'campo', puntos, forma: 1, fuera: '', medida: Math.round(superficie(puntos)), etiqueta: '', trama: 'liso', fuerza: 25, tramos: [], hechos: {}, medidas: {}, cambiado: { por: 'x', nombre: 'x', en: '' }, version: 1, ...mas }; };
const hecho = (dia: string, z: Zona, celdas = junta(todosLosCuadros(z))): Hecho => ({ dia, en: `${dia}T08:00:00Z`, nombre: 'Neus', forma: z.forma, ...midePasada(z.puntos, z.fuera, celdas) });
const medida = (dia: string, cm: number) => ({ dia, cm, en: `${dia}T09:00:00Z`, nombre: 'Neus' });
const mitad = (z: Zona, a: number, b: number) => { const k = todosLosCuadros(z); return junta(k.slice(Math.floor(k.length * a), Math.ceil(k.length * b))); };

describe('medir sobre el terreno', () => {
  it('superficie y longitud', () => { expect(superficie(caja(0, 0, 200, 100))).toBeCloseTo(20000, -1); expect(longitud(caja(0, 0, 200, 100))).toBeCloseTo(500, 0); expect(superficie([40, 2, 40.1, 2])).toBe(0); });
  it('la malla cubre toda la zona, también si es irregular o está girada', () => {
    const L = ([[0, 0], [300, 90], [260, 220], [120, 130], [-40, 180]] as [number, number][]).flatMap((q) => { const s = deMetros(q, O); return [s.lat, s.lng]; });
    expect(malla(L).cuadros.reduce((a, c) => a + c.m2, 0)).toBeCloseTo(superficie(L), 0);
    for (const c of malla(L).cuadros) if (dentro(c.medio, L)) expect(malla(L).en(c.medio)).toBe(c.k);
  });
  it('el mismo contorno da siempre los mismos cuadros, y las zonas enormes no pasan de dos mil', () => { expect(malla(caja(0, 0, 200, 100)).cuadros).toHaveLength(50); expect(malla(caja(0, 0, 3000, 1500)).cuadros.length).toBeLessThanOrEqual(2100); });
  it('una zona dentro de otra le quita sus cuadros solo a la grande', () => { const g = caja(0, 0, 200, 200), p = caja(40, 40, 80, 80); expect(tapados(g, [p])).toHaveLength(16); expect(tapados(p, [g])).toEqual([]); });
  it('los cuadros se guardan juntos y se recuperan iguales', () => { const k = ['0_0', '0_1', '0_2', '3_7', '10_4', '10_5']; expect(junta(k)).toBe('0:0-2;3:7;10:4-5'); expect([...separa(junta(k))].sort()).toEqual([...k].sort()); expect(esJunto('0:0-2;3:7')).toBe(true); expect(esJunto('')).toBe(true); for (const m of ['0:', 'a:1', '0:1;', '1_2', 5, null]) expect(esJunto(m)).toBe(false); });
  it('el nombre queda dentro del contorno aunque tenga forma de L', () => { const L = ([[0, 0], [200, 0], [200, 30], [30, 30], [30, 200], [0, 200]] as [number, number][]).flatMap((q) => { const s = deMetros(q, O); return [s.lat, s.lng]; }); expect(dentro(sitioNombre(L), L)).toBe(true); });
  it('un punto se escribe y se lee igual', () => { expect(leeSitio(ponSitio({ lat: 38.123456, lng: 1.5 }))).toEqual({ lat: 38.123456, lng: 1.5 }); for (const m of ['1,2', '99.1,1.1', '', 'x', null]) expect(leeSitio(m)).toBeNull(); });
});

describe('cómo está cada zona', () => {
  it('sin tocar, a medias, terminada y caducada', () => {
    const z = zona();
    expect(situa(z, H)).toMatchObject({ nivel: 'toca', pct: 0, motivos: ['Sin desbrozar'] });
    expect(situa(zona({ hechos: { a: hecho('2026-07-10', z, mitad(z, 0, 0.4)) } }), H)).toMatchObject({ nivel: 'toca', motivos: ['Hecho el 40 %'] });
    expect(situa(zona({ hechos: { a: hecho('2026-07-10', z) } }), H)).toMatchObject({ nivel: 'bien', pct: 100, quedan: 55 });
    expect(situa(zona({ hechos: { a: hecho('2026-05-17', z) } }), H)).toMatchObject({ nivel: 'pronto', quedan: 1 });
    expect(situa(zona({ hechos: { a: hecho('2026-05-16', z) } }), H)).toMatchObject({ nivel: 'toca', pct: 0, motivos: ['Último, hace 60 días'] });
  });
  it('dos medias pasadas suman la zona entera y no más', () => { const z = zona(), x = zona({ hechos: { a: hecho('2026-07-01', z, mitad(z, 0, 0.5)), b: hecho('2026-07-04', z, mitad(z, 0.5, 1)), c: hecho('2026-07-05', z, mitad(z, 0, 0.5)) } }); expect(situa(x, H).pct).toBeCloseTo(100); expect(situa(x, H).total).toBe(20000); });
  it('la altura solo cuenta si es posterior al último desbroce, y se incumple al superar el límite', () => {
    const z = zona(), h = { a: hecho('2026-07-10', z) };
    expect(situa(zona({ medidas: { m: medida('2026-07-14', 31) }, hechos: h }), H).nivel).toBe('limite');
    expect(situa(zona({ medidas: { m: medida('2026-07-14', 30) }, hechos: h }), H).nivel).toBe('bien');
    expect(situa(zona({ medidas: { m: medida('2026-07-09', 50) }, hechos: h }), H)).toMatchObject({ nivel: 'bien', altura: null });
    expect(situa(zona({ categoria: 'pista', medidas: { m: medida('2026-07-14', 21) }, hechos: h }), H).nivel).toBe('limite');
  });
  it('la previsión pide al menos una semana entre medidas', () => {
    const z = zona(), h = { a: hecho('2026-06-20', z) };
    expect(situa(zona({ hechos: h, medidas: { m: medida('2026-07-14', 10), n: medida('2026-07-15', 14) } }), H).previsto).toBeNull();
    expect(situa(zona({ hechos: h, medidas: { m: medida('2026-07-05', 10), n: medida('2026-07-15', 20) } }), H)).toMatchObject({ previsto: 10, ritmo: 1, nivel: 'pronto' });
  });
  it('si por el ritmo ya habrá llegado al límite, toca ir', () => { const z = zona(); expect(situa(zona({ hechos: { a: hecho('2026-06-20', z) }, medidas: { m: medida('2026-06-22', 5), n: medida('2026-07-02', 25) } }), H)).toMatchObject({ previsto: 0, nivel: 'toca' }); });
  it('un vallado caduca igual', () => { const v = zona({ clase: 'vallado', medida: 500, puntos: caja(0, 0, 200, 100) }), h = (dia: string): Hecho => ({ dia, en: '', nombre: '', forma: 1, celdas: '', m2: 500, total: 500 }); expect(situa(v, H).motivos).toEqual(['Sin cortar']); expect(situa({ ...v, hechos: { a: h('2026-07-01') } }, H).nivel).toBe('bien'); expect(situa({ ...v, hechos: { a: h('2026-04-01') } }, H).nivel).toBe('toca'); });
});

describe('cuentas del mes', () => {
  it('repetir una zona sube lo trabajado y no lo cubierto', () => { const z = zona(), x = zona({ hechos: { a: hecho('2026-07-02', z), b: hecho('2026-07-20', z, mitad(z, 0, 0.5)), c: hecho('2026-06-30', z) } }); expect(cuentaMes(x, '2026-07')).toEqual({ trabajada: 30000, cubierta: 20000, total: 20000, veces: 2 }); });
  it('media zona y repaso de otra media a los tres días cuadran con lo hecho', () => { const z = zona(), x = zona({ hechos: { a: hecho('2026-07-02', z, mitad(z, 0, 0.5)), b: hecho('2026-07-05', z, mitad(z, 0.5, 1)) } }); expect(cuentaMes(x, '2026-07')).toMatchObject({ trabajada: 20000, cubierta: 20000 }); });
  it('sin repetir nada, el redondeo de cada pasada no separa lo trabajado de lo cubierto', () => { const z = zona({ puntos: ([[0, 0], [187, 31], [140, 120]] as [number, number][]).flatMap((q) => { const s = deMetros(q, O); return [s.lat, s.lng]; }) }), parte = (i: number) => hecho(`2026-07-0${i + 1}`, z, junta(todosLosCuadros(z).filter((_, k) => k % 5 === i))), x = zona({ ...z, hechos: Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`h${i}`, parte(i)])) }), suma = Object.values(x.hechos).reduce((a, h) => a + h.m2, 0), c = cuentaMes(x, '2026-07'); expect(suma).not.toBe(c.cubierta); expect(c.trabajada).toBe(c.cubierta); expect(cuentaMes({ ...x, hechos: { ...x.hechos, d: hecho('2026-07-20', z) } }, '2026-07').trabajada).toBeGreaterThan(c.cubierta); });
  it('al ampliar una zona, lo hecho sigue hecho y lo nuevo no', () => { const z = zona(), n = caja(0, 0, 400, 100), c = repinta(z.puntos, junta(todosLosCuadros(z)), n), x = zona({ puntos: n, forma: 2, medida: 40000 }); expect(midePasada(x.puntos, '', c).m2).toBeCloseTo(20000, -2); });
  it('las semanas de un mes no se solapan y lo cubren entero', () => { const l = semanasDe('2026-07'); expect(l[0]).toEqual({ lunes: '2026-06-29', de: '2026-07-01', a: '2026-07-05', n: 27 }); expect(l.at(-1)).toMatchObject({ de: '2026-07-27', a: '2026-07-31', n: 31 }); expect(l.slice(1).every((s, i) => s.de === sumaDias(l[i]!.a, 1))).toBe(true); });
  it.each([['2026-01-01', 1], ['2026-07-27', 31], ['2026-12-28', 53], ['2027-01-01', 53], ['2027-01-04', 1]])('semana del año de %s', (d, n) => expect(semanaIso(d).n).toBe(n));
});

const quien = (perfil: 'tecnico' | 'oficina', uid = perfil as string): Quien => ({ uid, nombre: uid, miembro: { nombre: uid, perfil, activo: true, modulos: ['vegetacion', 'limpieza'], permisos: PERFIL[perfil].permisos } });
const T = quien('tecnico'), J = quien('oficina'), en = '2026-07-15T10:00:00.000Z';
let n = 0;
const op = <K extends TipoOp>(tipo: K, datos: Datos[K]) => ({ id: `op-${1000 + ++n}`, ap: 'IBZ', trabajo: 't-prueba', tipo, datos, momento: en }) as unknown as Operacion;
const va = (t: Trabajo | null, q: Quien, ...l: Operacion[]) => l.reduce<Trabajo | null>((a, o) => aplica(a, o, q, en).trabajo, t)!;
const mal = (f: () => unknown) => { try { f(); } catch (e) { return (e as ErrorOp).codigo; } return 'bien'; };
const nuevo = (mas: Partial<Datos['crear']>) => op('crear', { modulo: 'vegetacion', titulo: 'Prueba', descripcion: '', lugar: '', zona: '', categoria: '', previsto: '2026-07-15', hora: '', tecnicos: {}, ...mas });

describe('trabajos de vegetación', () => {
  const D = () => va(null, T, nuevo({ labor: 'desbroce', zonaId: 'zona-1' })), P = (celdas: string, antes = '') => op('pintar', { forma: 1, celdas, m2: 400, total: 20000, antes });
  it('un desbroce no se completa sin decir qué se ha hecho, y la foto no es obligatoria', () => { const t = D(); expect(falta(t)).toEqual({ que: 'pintar' }); expect(mal(() => va(t, T, op('completar', {})))).toBe('estado'); expect(va(t, T, P('0:0'), op('completar', {})).estado).toBe('completado'); });
  it('se puede apuntar hoy lo de otro día, pero no lo de mañana', () => { const t = va(D(), T, P('0:0')); expect(va(t, T, op('completar', { dia: '2026-07-13' }))).toMatchObject({ cerrado: '2026-07-13', completado: { dia: '2026-07-13' } }); expect(mal(() => va(t, T, op('completar', { dia: '2026-07-16' })))).toBe('datos'); });
  it('dos que pintan la misma zona no se pisan', () => { const t = va(D(), T, P('0:0')); expect(mal(() => va(t, T, P('0:5')))).toBe('conflicto'); expect(va(t, T, P('0:0-5', '0:0')).pasada!.celdas).toBe('0:0-5'); });
  it('quien lo hizo corrige lo suyo; otro técnico, no; la oficina, sí', () => {
    const t = va(D(), T, P('0:0'), op('completar', {})), otro = quien('tecnico', 'otro');
    expect(va(t, T, P('0:0-1', '0:0')).pasada!.celdas).toBe('0:0-1'); expect(mal(() => va(t, otro, P('0:0-1', '0:0')))).toBe('estado'); expect(va(t, J, P('0:0-1', '0:0')).pasada!.celdas).toBe('0:0-1');
    expect(mal(() => va(t, T, P('', '0:0')))).toBe('datos'); expect(va(t, T, op('baja', { motivo: 'Repetido' })).baja).toBeTruthy(); expect(mal(() => va(t, otro, op('baja', { motivo: 'x' })))).toBe('permiso');
  });
  it('avisos y peligros piden saber qué son y una foto para cerrarse', () => { expect(mal(() => va(null, T, nuevo({ labor: 'peligro' })))).toBe('datos'); expect(falta(va(null, T, nuevo({ labor: 'peligro', categoria: 'Avispas' })))).toEqual({ que: 'foto' }); expect(mal(() => va(null, T, nuevo({ labor: 'extra' })))).toBe('permiso'); expect(mal(() => va(null, T, nuevo({ labor: 'desbroce' })))).toBe('datos'); });
  it('la altura se corrige después de completarla, pero no se queda vacía', () => { const t = va(null, T, nuevo({ labor: 'altura', zonaId: 'zona-1' }), op('responder', { bloque: 'altura', valor: 12, antes: null }), op('completar', {})); expect(aporta(t).medida!.cm).toBe(12); expect(aporta(va(t, T, op('responder', { bloque: 'altura', valor: 14, antes: 12 }))).medida!.cm).toBe(14); expect(mal(() => va(t, T, op('responder', { bloque: 'altura', valor: null, antes: 12 })))).toBe('datos'); });
  it('lo hecho en el móvil se ve en el plano antes de enviarse, y al reabrir se quita', () => { const z = zona(), t = va(D(), T, op('pintar', { ...midePasada(z.puntos, '', junta(todosLosCuadros(z))), forma: 1, antes: '' }), op('completar', {})); expect(situa(conTrabajos([z], [t])[0]!, H).pct).toBeCloseTo(100); expect(situa(conTrabajos([{ ...z, hechos: { [t.id]: aporta(t).hecho! } }], [va(t, T, op('reabrir', { motivo: 'x' }))])[0]!, H).pct).toBe(0); });
  it('uno de varios días no está atrasado hasta que pasa el último', () => { const t = va(null, J, nuevo({ previsto: '2026-07-01', hasta: '2026-07-31' })); expect(estaAtrasado(t, '2026-07-31')).toBe(false); expect(estaAtrasado(t, '2026-08-01')).toBe(true); expect(mal(() => va(null, J, nuevo({ hasta: '2026-07-01' })))).toBe('datos'); });
});

describe('tablas', () => {
  const B: Bloque = { id: 'tabla', clase: 'tabla', texto: 'Puestos', filas: [{ id: 'p1', a: 'Puesto 1' }, { id: 'p2', a: 'Puesto 2' }, { id: 'k1', a: 'Canaleta', solo: ['obs'] }], columnas: [{ id: 'baches', texto: 'Baches', clase: 'elige', opciones: ['N', 'S'], malo: 'S' }, { id: 'obs', texto: 'Observaciones', clase: 'corto', opcional: true }] };
  const t0 = va(null, J, nuevo({ ficha: { bloques: [B], importante: '', herramienta: '', color: 'azul', fotoOpcional: true } })), k = (f: string, c = 'baches') => celda(B, f, c), C = (o: Record<string, [string | null, string | null]>) => op('tabla', { bloque: 'tabla', cambios: Object.fromEntries(Object.entries(o).map(([a, [valor, antes]]) => [a, { valor, antes }])) });
  it('cuenta las casillas obligatorias que faltan', () => { expect(vacias(t0.bloques[0]!, {})).toHaveLength(2); expect(falta(t0)).toMatchObject({ que: 'responder', n: 2 }); const t = va(t0, T, C({ [k('p1')]: ['N', null], [k('p2')]: ['S', null] })); expect(falta(t)).toBeNull(); });
  it('el choque es por casilla: dos personas rellenan filas distintas a la vez', () => { const t = va(t0, T, C({ [k('p1')]: ['N', null] })); expect(va(t, quien('tecnico', 'otro'), C({ [k('p2')]: ['N', null] })).respuestas).toHaveProperty([k('p1')]); expect(mal(() => va(t, quien('tecnico', 'otro'), C({ [k('p1')]: ['S', null] })))).toBe('conflicto'); });
  it('no admite casillas ni opciones que no existen', () => { for (const c of [{ [k('zz')]: ['N', null] }, { [k('p1')]: ['Z', null] }, { [k('k1')]: ['N', null] }] as Record<string, [string, null]>[]) expect(mal(() => va(t0, T, C(c)))).toBe('datos'); });
  it('sin cobertura, lo rellenado se ve al momento', () => { expect(Object.keys(conPendientes(t0, [C({ [k('p1')]: ['N', null] }), C({ [k('p2')]: ['N', null] })], T)!.respuestas)).toHaveLength(2); });
});
it('los puntos salen por parejas', () => { expect(pares([1, 2, 3, 4])).toEqual([{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }]); });

describe('filas de una tabla escritas como texto', () => {
  const F: Fila[] = [{ id: 'a1', a: 'L01', sub: 'Espera', grupo: 'Letreros', colores: ['rojo', 'blanco'] }, { id: 'a2', a: 'L02', grupo: 'Letreros' }, { id: 'b1', a: 'Norte', grupo: 'Canaletas', solo: ['limpieza'] }];
  let n = 0; const nueva = () => `n${++n}`;
  it('ida y vuelta sin perder nada', () => expect(leeFilas(escribeFilas(F), F, nueva)).toEqual(F));
  it('cambiar el nombre conserva la clave', () => expect(leeFilas(escribeFilas(F).replace('L02', 'L02 bis'), F, nueva)[1]).toEqual({ id: 'a2', a: 'L02 bis', grupo: 'Letreros' }));
  it('una fila nueva copia las columnas de su grupo y no mueve las demás', () => {
    const r = leeFilas(`${escribeFilas(F)}\nSur`, F, nueva);
    expect(r.map((f) => f.id)).toEqual(['a1', 'a2', 'b1', 'n1']);
    expect(r[3]).toEqual({ id: 'n1', a: 'Sur', grupo: 'Canaletas', solo: ['limpieza'] });
  });
  it('quitar una deja las otras con su clave', () => expect(leeFilas(escribeFilas(F).replace('L01; Espera; rojo, blanco\n', ''), F, nueva).map((f) => f.id)).toEqual(['a2', 'b1']));
  it('las tablas propuestas valen para el servidor', () => { for (const c of Object.values(COLUMNAS)) expect(leeBloques([{ id: 'tabla-1', clase: 'tabla', texto: '', filas: [{ id: 'f1', a: 'Uno' }], columnas: c.columnas }])[0]!.columnas).toEqual(c.columnas); });
});
describe('dos personas pintan la misma zona', () => {
  it('se suma lo de las dos', () => expect(mezcla('', '1:0-3', '4:0-3')).toBe('1:0-3;4:0-3'));
  it('borrar lo mío no borra lo suyo', () => expect(mezcla('1:0-3', '1:0-1', '1:0-3;4:2')).toBe('1:0-1;4:2'));
  it('sin cambios de nadie más, queda lo mío', () => expect(mezcla('1:0', '2:0', '1:0')).toBe('2:0'));
});
describe('frases de los documentos', () => {
  it('no pone dos puntos si lo escrito ya acaba en uno', () => expect(frases(['Corte de agua', 'No hay agua hasta las 12:00.', 'Pendiente'])).toBe('Corte de agua. No hay agua hasta las 12:00. Pendiente'));
  it('ni detrás de una pregunta, y se salta lo vacío', () => expect(frases([undefined, ' ¿Se puede? ', '', false, 'Hecho por Ana'])).toBe('¿Se puede? Hecho por Ana'));
});
describe('RGS01', () => {
  const t = (id: string, dia: string, zona: string, m2: number, total: number, mas = {}) => ({ id, labor: 'desbroce', zonaId: `z-${zona}`, zona, informe: '', numero: id, completado: { por: 'x', nombre: 'Ana', en: `${dia}T10:00:00Z`, dia }, pasada: { m2, total }, ...mas }) as unknown as Trabajo, cfg = { textos: { actuacion: 'Desbroce' } } as CfgPartes;
  it('solo lo desbrozado y cerrado esa semana, con su porcentaje y P o C', () => {
    const r = filasRgs01([t('1', '2026-12-07', 'A', 50, 100), t('2', '2026-12-07', 'B', 100, 100), t('3', '2026-12-08', 'C', 100, 100, { correctiva: true }), t('4', '2026-12-14', 'D', 1, 1), t('5', '2026-12-08', 'E', 1, 1, { baja: {} }), t('6', '2026-12-08', 'V', 1, 1, { labor: 'corte' })], cfg, '2026-12-07', '2026-12-13');
    expect(r.map((f) => [f.dia, f.zonas, f.pc])).toEqual([['2026-12-07', ['A (50 %)', 'B'], 'P'], ['2026-12-08', ['C'], 'C']]);
  });
  it('más de tres zonas en un día siguen en otra línea', () => expect(filasRgs01('ABCDE'.split('').map((z) => t(z, '2026-12-07', z, 1, 1)), cfg, '2026-12-07', '2026-12-13').map((f) => f.zonas.length)).toEqual([3, 2]));
});

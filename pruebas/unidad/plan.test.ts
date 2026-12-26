import { describe, expect, it } from 'vitest';
import { fijoDe, agrupa, cambiosDeDia, corto, cuantosHechos, cuentaEn, enDia, extraYa, enMarcha, hojaDe, llevaTabla, pasoA, porQueSale, quedoMal, queHace, quienDe, repartoDe, repetidos, seccionDe, seccionesDe, sigueEn, tramosDe, vaTarde, yaEsta, zonasEn } from '../../src/comun/plan.ts';
import { sumaDias } from '../../src/comun/fechas.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

const H = '2026-12-16', firma = { por: 'a', nombre: 'Ana Prueba Larga', en: '' };
let n = 0;
const t = (x: Partial<Trabajo>) => ({ id: `t${++n}`, modulo: 'vegetacion', titulo: 'T', categoria: '', previsto: H, hora: '', tecnicos: {}, bloques: [], abierto: true, estado: 'previsto', ...x }) as Trabajo;
const hecho = (dia: string, x: Partial<Trabajo> = {}) => t({ abierto: false, estado: 'completado', cerrado: dia, completado: { ...firma, dia }, previsto: dia, ...x });

describe('en qué apartado va', () => {
  it('cada labor, en el suyo', () => expect((['desbroce', 'corte', 'altura', 'aviso', 'peligro', 'actuacion', 'extra'] as const).map((labor) => seccionDe(t({ labor })))).toEqual(['desbroce', 'vallado', 'diario', 'avisos', 'avisos', 'puntual', 'extra']));
  it('el RGS03 es del mes, el RGS02 va con lo del día y las fotos son el parte de trabajos', () => {
    expect(seccionDe(t({ bloques: [{ id: 'b', clase: 'tabla', texto: '', modelo: 'rgs02' }] }))).toBe('diario');
    expect(seccionDe(t({ tipo: 'tv-fotos' }))).toBe('parte');
    expect(seccionDe(t({ bloques: [{ id: 'b', clase: 'tabla', texto: '', modelo: 'rgs03' }] }))).toBe('mensual');
    expect(seccionDe(t({ modulo: 'limpieza', bloques: [{ id: 'b', clase: 'tabla', texto: '', modelo: 'limpieza' }] }))).toBe('diario');
  });
  it('cada aeropuerto enseña solo los suyos', () => {
    expect(seccionesDe(['incidencias', 'preventivos'])).toEqual(['preventivos', 'incidencias']);
    expect(seccionesDe(['vegetacion', 'limpieza'])).toEqual(['extra', 'avisos', 'mensual', 'diario', 'desbroce', 'vallado', 'puntual', 'parte']);
    expect(seccionesDe(['limpieza'])).toEqual(['avisos', 'diario']);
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
describe('lo hecho antes de su día', () => {
  const x = hecho(H, { previsto: '2026-12-21' });
  it('en la oficina sigue a la vista ese día, sin sumar en él', () => {
    expect([enDia(x, '2026-12-21', H), enDia(x, H, H), enDia(x, '2026-12-18', H)]).toEqual(['toca', 'toca', null]);
    const h = hojaDe([x], '2026-12-21', H, ['vegetacion']); expect([h.total, h.otros.length, porQueSale(x, '2026-12-21'), hojaDe([x], H, H, ['vegetacion']).total]).toEqual([0, 1, 'ya', 1]);
  });
  it('al técnico no le sale lo que ya hizo', () => expect(enDia(x, '2026-12-21', H, false)).toBeNull());
  it('los avisos de antes van del más antiguo al más nuevo', () => {
    const l = ['2026-12-11', '2026-12-02', '2026-12-08'].map((previsto, i) => t({ labor: 'aviso', previsto, titulo: 'ABC'[i]! }));
    expect(hojaDe(l, H, H, ['vegetacion']).secciones.find((s) => s.k === 'avisos')!.otros.map((y) => y.previsto)).toEqual(['2026-12-02', '2026-12-08', '2026-12-11']);
  });
});
describe('lo de varios días', () => {
  const D = (d: number) => `2026-12-${d}`, obra = (x: Partial<Trabajo> = {}) => t({ previsto: D(14), hasta: D(18), titulo: 'Obra', ...x }), mes = { bloques: [{ id: 'b', clase: 'tabla' as const, texto: '', modelo: 'rgs03' as const }] };
  it('sigue del primero al penúltimo; el último ya cuenta en él', () => expect([13, 14, 16, 17, 18, 19].map((d) => sigueEn(obra(), D(d)))).toEqual([false, true, true, true, false, false]));
  it('ni lo de un día, ni lo hecho, ni el control del mes, que tiene su sitio', () => expect([t({}), obra({ hasta: D(14) }), obra({ abierto: false, estado: 'completado' }), obra(mes), obra({ sinFecha: true })].map((x) => sigueEn(x, D(14)))).toEqual([false, false, false, false, false]));
  it('la franja de la semana coge los que la pisan aunque empiecen o acaben fuera, por orden de llegada', () => {
    const L = [obra({ titulo: 'Dentro', previsto: D(16) }), obra({ titulo: 'Entra', previsto: D(10), hasta: D(14) }), obra({ titulo: 'Sale', previsto: D(20), hasta: D(23) }), obra({ titulo: 'Antes', previsto: D(10), hasta: D(13) }), obra({ titulo: 'Después', previsto: D(21), hasta: D(23) }), obra(mes), t({})];
    expect(tramosDe(L, D(14), D(20)).map((x) => x.titulo)).toEqual(['Entra', 'Dentro', 'Sale']);
  });
  it('a medias no suma en el avance, pero hay que cubrirlo: sale en lo que no tiene técnico', () => {
    const h = hojaDe([obra(), obra({ tecnicos: { a: 'Ana' } }), t({ tecnicos: { a: 'Ana' } })], H, H, ['vegetacion']);
    expect([h.total, h.duran.length, h.sinTecnico.length, h.sinOtros.length]).toEqual([1, 2, 1, 0]);
    const u = hojaDe([obra()], D(18), H, ['vegetacion']); expect([u.total, u.duran.length, u.sinTecnico.length]).toEqual([1, 0, 1]);
  });
  it('y quien lo lleva no está libre: el reparto lo dice sin sumarlo', () => expect(repartoDe([t({ tecnicos: { a: 'Ana' } })], [obra({ tecnicos: { b: 'Bea' } }), obra({ tecnicos: { a: 'Ana' } }), obra()]).map((r) => [r.nombre, r.hechos, r.total, r.sigue])).toEqual([['Ana', 0, 1, 1], ['Bea', 0, 0, 1], ['Sin técnico', 0, 0, 1]]));
});
describe('la hoja', () => {
  const l = [t({ labor: 'desbroce', titulo: 'Desbroce Z-10' }), t({ labor: 'desbroce', titulo: 'Desbroce Z-9' }), hecho(H, { modulo: 'limpieza', titulo: 'A' }), t({ modulo: 'limpieza', titulo: 'B' }), t({ modulo: 'limpieza', previsto: '2026-12-14', tipo: 'x' })], h = hojaDe(l, H, H, ['vegetacion', 'limpieza']);
  it('cuenta lo de hoy, sin sumar lo atrasado', () => expect([h.hechos, h.total, h.tarde.length]).toEqual([1, 4, 1]));
  it('una extraordinaria que quedó sigue arriba, y cuenta con lo atrasado, en lo que hay que cubrir y en el reparto', () => {
    const x = t({ labor: 'extra', previsto: '2026-12-15' }), y = t({ previsto: '2026-12-14', modulo: 'limpieza' }), L = [x, y, t({ labor: 'extra' })], q = hojaDe(L, H, H, ['vegetacion', 'limpieza']);
    expect([q.total, q.tarde, q.extras, q.sinHacer, q.sinOtros]).toEqual([1, [y], [x], [x, y], []]);
    expect(q.sinTecnico).toContain(x); expect(q.secciones[0]!.otros).toEqual([x]);
    expect(q.sinHacer.length).toBe(L.filter((z) => vaTarde(z, H)).length);
    expect(repartoDe([], q.extras).map((r) => [r.uid, r.sigue])).toEqual([['', 1]]);
    const m = hojaDe(L, '2026-12-17', H, ['vegetacion', 'limpieza']); expect(m.sinHacer.filter((z) => z === y)).toEqual([]);
  });
  it('una incidencia en marcha desde hace meses se ve pero no baja el avance', () => { const x = hojaDe([hecho(H), t({ modulo: 'incidencias', sinFecha: true, estado: 'curso' })], H, H, ['incidencias']); expect([x.hechos, x.total, x.secciones.find((s) => s.k === 'incidencias')!.l.length]).toEqual([1, 1, 1]); });
  it('ordena como se lee, y lo hecho al final', () => { expect(h.secciones.find((s) => s.k === 'desbroce')!.l.map((x) => x.titulo)).toEqual(['Desbroce Z-9', 'Desbroce Z-10']); expect(h.secciones.find((s) => s.k === 'diario')!.l.map((x) => x.titulo)).toEqual(['B', 'A']); });
  it('la extraordinaria va la primera, la haya o no; en Vigo no sale', () => { expect([h.secciones[0]!.k, h.secciones[0]!.l.length]).toEqual(['extra', 0]); expect(hojaDe([], H, H, ['incidencias', 'preventivos']).secciones.some((s) => s.k === 'extra')).toBe(false); expect(hojaDe([t({ labor: 'extra' })], H, H, ['vegetacion']).secciones[0]!.k).toBe('extra'); });
  it('el orden de Ibiza, con todo puesto', () => {
    const tabla = (modelo: 'rgs02' | 'rgs03') => [{ id: 'b', clase: 'tabla' as const, texto: '', modelo }];
    const x = hojaDe([t({ tipo: 'tv-fotos' }), t({ labor: 'actuacion' }), t({ labor: 'corte' }), t({ labor: 'desbroce' }), t({ bloques: tabla('rgs02') }), t({ modulo: 'limpieza' }), t({ bloques: tabla('rgs03') }), t({ labor: 'aviso' }), t({ labor: 'extra' })], H, H, ['vegetacion', 'limpieza']);
    expect(x.secciones.map((s) => [s.k, s.l.length])).toEqual([['extra', 1], ['avisos', 1], ['mensual', 1], ['diario', 2], ['desbroce', 1], ['vallado', 1], ['puntual', 1], ['parte', 1]]);
  });
  it('un aviso abierto se ve cada día hasta que se resuelve, pero solo suma en el suyo', () => {
    const a = t({ labor: 'aviso', previsto: '2026-12-01' }), m = '2026-12-17';
    expect([enDia(a, m, H), enDia(a, '2026-12-10', H), enDia(a, '2026-12-01', H)]).toEqual(['toca', null, 'toca']);
    const x = hojaDe([a, t({})], H, H, ['vegetacion']); expect([x.total, x.siguen, x.secciones.find((s) => s.k === 'avisos')!.l.length]).toEqual([1, 1, 1]);
    expect(enDia(hecho('2026-12-10', { labor: 'aviso' }), m, H)).toBeNull();
  });
  it('un control que dura todo el mes se ve a mitad sin bajar el avance, y suma el último día', () => {
    const x = t({ previsto: '2026-12-01', hasta: '2026-12-31' }), v = hojaDe([x], H, H, ['vegetacion']), u = hojaDe([x], '2026-12-31', H, ['vegetacion']);
    expect([v.secciones.flatMap((s) => s.l).length, v.total, u.total]).toEqual([1, 0, 1]);
  });
  it('la semana es la suma de sus días: cada trabajo cuenta una vez', () => {
    const L = [t({ previsto: '2026-12-14' }), t({ previsto: '2026-12-14', hasta: '2026-12-18' }), t({ labor: 'aviso', previsto: '2026-12-15' }), hecho('2026-12-16', { modulo: 'preventivos', previsto: '2026-12-15' }), hecho('2026-12-17'), t({ previsto: '2026-12-20' })];
    expect([0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + hojaDe(L, sumaDias('2026-12-14', i), H, ['vegetacion', 'preventivos']).total, 0)).toBe(L.length);
    expect(cuentaEn(t({ sinFecha: true }))).toBeNull();
  });
  it('dice cuánto falta y qué no tiene a nadie', () => { const x = hojaDe([t({ tecnicos: { a: 'Ana' } }), t({}), hecho(H)], H, H, ['vegetacion']); expect([x.faltan, x.sinTecnico.length]).toEqual([2, 1]); });
  it('reparto: con dos técnicos cuenta en los dos, lo hecho es de quien lo hizo y lo de nadie va al final', () => expect(repartoDe([t({ tecnicos: { b: 'Bea', a: 'Ana' } }), t({}), hecho(H, { tecnicos: { b: 'Bea' } })]).map((r) => [r.nombre, r.hechos, r.total])).toEqual([['Ana', 1, 2], ['Bea', 0, 1], ['Sin técnico', 0, 1]]));
  it('junta lo repetido y pone antes lo que más falta', () => expect(agrupa([t({ tipo: 'a', categoria: 'Papeleras' }), t({ tipo: 'b', categoria: 'Aseos' }), t({ tipo: 'b', categoria: 'Aseos' }), t({ titulo: 'Suelto' })]).map((g) => [g.t, g.l.length])).toEqual([['Aseos', 2], ['Papeleras', 1], ['Suelto', 1]]));
});
it('lo que se enseña sin sumar va aparte: la cuenta es la de las filas que lista', () => {
  const L = [t({ labor: 'aviso', previsto: '2026-12-01' }), t({ labor: 'aviso', previsto: H }), hecho(H, { labor: 'aviso' }), t({ modulo: 'incidencias', sinFecha: true, estado: 'curso' })], x = hojaDe(L, H, H, ['vegetacion', 'incidencias']);
  for (const a of x.secciones) { expect(a.suyo.length).toBe(a.total); expect(a.suyo.length + a.otros.length).toBe(a.l.length); }
  expect([x.total, x.otros.length, x.siguen]).toEqual([2, 2, 1]);
});
it('de lo que se enseña sin sumar dice por qué sale y quién no tiene técnico', () => {
  const de = (x: Partial<Trabajo>) => porQueSale(t(x), H);
  expect([de({ labor: 'aviso', previsto: '2026-12-01' }), de({ modulo: 'incidencias', sinFecha: true, estado: 'curso' }), de({ previsto: '2026-12-01', hasta: '2026-12-31' }), porQueSale(hecho(H, { modulo: 'preventivos', previsto: '2026-12-11' }), H)]).toEqual(['antes', 'marcha', 'dura', 'hecho']);
  const x = hojaDe([t({ labor: 'aviso', previsto: '2026-12-01' }), t({ labor: 'aviso', previsto: '2026-12-02', tecnicos: { a: 'Ana' } }), t({})], H, H, ['vegetacion']);
  expect([x.sinTecnico.length, x.sinOtros.length, x.siguen]).toEqual([1, 1, 2]);
});
it('lo que espera el visto bueno del presupuesto está parado, no atrasado; el técnico sí lo ve', () => {
  const x = t({ modulo: 'incidencias', previsto: '2026-12-01', presupuesto: 'aprobar' });
  expect([enDia(x, H, H), enDia(x, H, H, false)]).toEqual([null, 'tarde']);
});
it('un día pasado va en rojo solo si dejó algo atrasado', () => {
  expect(quedoMal([t({ previsto: '2026-12-01' })], '2026-12-01', H)).toBe(true);
  expect(quedoMal([t({ labor: 'aviso', previsto: '2026-12-01' }), hecho('2026-12-01')], '2026-12-01', H)).toBe(false);
  expect(quedoMal([t({ previsto: H })], H, H)).toBe(false);
});
describe('lo que no aplica', () => {
  const no = (previsto: string, cerrado: string, x: Partial<Trabajo> = {}) => t({ previsto, abierto: false, estado: 'noaplica', cerrado, ...x }), D = (d: number) => `2026-12-${d}`, M = ['vegetacion', 'limpieza'] as const;
  const L = [no(D(20), H), no(D(20), D(17)), no(D(14), H), no(D(15), H, { hasta: D(18) }), hecho(D(15)), hecho(H, { previsto: D(15) }), t({ previsto: D(15) }), t({ previsto: D(19) }), t({ previsto: D(14), hasta: D(17) }), t({ labor: 'aviso', previsto: D(14) }), t({ labor: 'extra', previsto: D(15) })];
  const dias = [14, 15, 16, 17, 18, 19, 20].map(D), hojas = dias.map((d) => hojaDe(L, d, H, M));
  it('se queda en el día en que estaba previsto, se descarte antes, después o a medias', () => { expect(L.slice(0, 4).map(cuentaEn)).toEqual([D(20), D(20), D(14), D(18)]); expect([hojas[6]!.total, hojas[6]!.hechos]).toEqual([2, 2]); });
  it('sin día puesto, cuenta cuando se descartó', () => expect(cuentaEn(no('2026-12-01', H, { modulo: 'incidencias', sinFecha: true }))).toBe(H));
  it('el que se descarta hoy y era de otro día se ve hoy sin sumar, y no dice que se ha hecho', () => { const h = hojas[2]!, x = h.otros.filter((y) => !y.abierto); expect(x.map((y) => porQueSale(y, H))).toEqual(['no', 'no', 'no']); expect([h.total, h.hechos]).toEqual([1, 1]); });
  it('hechos, por hacer y atrasados suman el total, y dicen lo mismo el día, la semana, el mes y el resumen', () => {
    const S = L.filter((y) => dias.includes(cuentaEn(y)!)), hechos = S.filter(yaEsta).length, tarde = S.filter((y) => vaTarde(y, H)).length, pend = S.filter((y) => y.abierto && !vaTarde(y, H)).length;
    expect(hechos + pend + tarde).toBe(S.length); expect(S.length).toBe(L.length);
    const suma = (k: 'hechos' | 'total') => hojas.reduce((a, y) => a + y[k], 0); expect([suma('hechos'), suma('total')]).toEqual([hechos, S.length]);
    for (const [i, d] of dias.entries()) { const l = L.filter((y) => cuentaEn(y) === d); expect([hojas[i]!.hechos, hojas[i]!.total]).toEqual([cuantosHechos(l), l.length]); }
    expect(repartoDe(S).reduce((a, r) => a + r.hechos, 0)).toBe(hechos);
  });
});
it('una extraordinaria pide atención cuando llega su día, no antes, y sigue pidiéndola si quedó sin hacer', () => {
  const x = (de: Partial<Trabajo>) => extraYa(t({ labor: 'extra', ...de }), H);
  expect([x({}), x({ previsto: '2026-12-15' }), x({ previsto: '2027-05-12' }), x({ previsto: '2026-12-15', hasta: '2026-12-18' }), x({ abierto: false, estado: 'completado' }), extraYa(t({}), H)]).toEqual([true, true, false, true, false, false]);
});
it('nombres', () => {
  expect(corto({ titulo: 'Altura Z-04 PRUEBA', zonaId: 'z' })).toBe('Altura Z-04 PRUEBA');
  expect(corto({ titulo: 'Desbroce Z-47 CAMPO', zonaId: 'z' })).toBe('Z-47 CAMPO');
  expect(corto({ titulo: 'Desbroce a mano' })).toBe('Desbroce a mano');
  expect(quienDe({ completado: { ...firma, dia: H }, tecnicos: {} })).toBe('Ana Prueba');
  expect(quienDe({ completado: { por: 'origen', nombre: 'App anterior', en: '', dia: H }, tecnicos: {} })).toBe('');
  expect(quienDe({ tecnicos: { a: 'Ana Prueba Dos', b: 'Bea de la Prueba Dos', c: 'Leo' } })).toBe('Ana Prueba, Bea de la Prueba, Leo');
});
it('un parte oficial es de su mes o de su día; el de alturas se puede mover', () => {
  const con = (modelo: string) => ({ bloques: [{ id: 'b', clase: 'tabla', texto: '', modelo }] }) as never;
  expect([fijoDe(con('rgs03')), fijoDe(con('limpieza')), fijoDe(con('rgs02')), fijoDe({ bloques: [] })]).toEqual(['mes', 'dia', '', '']);
  expect(fijoDe({ bloques: [], tipo: 'tv-fotos' } as never)).toBe('dia');
});
it('al llevar un día entero no se junta dos veces lo de cada día', () => {
  const t = (id: string, previsto: string, mas = {}) => ({ id, previsto, modulo: 'limpieza', tipo: 'pap', lugar: 'Plataforma', serie: 's', ...mas }) as never as Trabajo;
  const l = [t('a', '2026-12-30'), t('b', '2026-12-30', { lugar: 'Acera' }), t('c', '2026-12-30', { serie: undefined }), t('d', '2026-12-30', { tipo: 'otro' })];
  expect(repetidos(l, [...l, t('x', '2026-12-31')], '2026-12-31').map((x) => x.id)).toEqual(['a']);
  expect(repetidos([t('a', '2026-12-24'), t('b', '2026-12-25'), t('c', '2026-12-26')], [], '2026-12-26').map((x) => x.id)).toEqual(['b']);
  expect(repetidos(l, [...l, t('x', '2026-12-31', { baja: {} })], '2026-12-31')).toEqual([]);
});
it('mover uno de tres días mantiene los tres', () => { expect(cambiosDeDia({ previsto: '2026-12-15', hasta: '2026-12-17' }, '2026-12-30')).toEqual({ previsto: '2026-12-30', hasta: '2027-01-01' }); expect(cambiosDeDia({ previsto: '2026-12-15' }, H)).toEqual({ previsto: H }); });
it('pasar a otro día y volver deja lo que había: el último día y de quién era', () => {
  const ana = { a: 'Ana' }, x = t({ previsto: '2026-12-15', hasta: '2026-12-17' });
  expect(pasoA(x, '2026-12-30', ana)).toEqual({ ida: { cambios: { previsto: '2026-12-30', hasta: '2027-01-01', tecnicos: ana }, antes: { previsto: '2026-12-15', hasta: '2026-12-17', tecnicos: {} } }, vuelta: { cambios: { previsto: '2026-12-15', hasta: '2026-12-17', tecnicos: {} }, antes: { previsto: '2026-12-30', hasta: '2027-01-01', tecnicos: ana } } });
  // Lo que ya es de alguien lo sigue siendo
  expect(pasoA(t({ tecnicos: { b: 'Bea' } }), '2026-12-30', ana).ida.cambios).toEqual({ previsto: '2026-12-30' });
  expect(pasoA(t({ sinFecha: true }), '2026-12-30').vuelta.sinFecha).toBe(true);
});
describe('qué tiene cada zona, visto desde un día', () => {
  const des = (id: string, x: Partial<Trabajo>) => t({ id, labor: 'desbroce', zonaId: 'z', ...x }), ve = (l: Trabajo[], d: string) => { const { suyo, otros } = zonasEn(l, d); return [suyo.get('z')?.id, otros.get('z')?.id]; };
  const largo = des('largo', { previsto: '2026-12-15', hasta: '2026-12-17' });
  it('uno de varios días la ocupa todos, también el de en medio y el último', () => { expect(['2026-12-14', '2026-12-15', H, '2026-12-17', '2026-12-18'].map((d) => ve([largo], d))).toEqual([[undefined, 'largo'], ['largo', undefined], ['largo', undefined], ['largo', undefined], [undefined, 'largo']]); expect(['2026-12-15', H, '2026-12-17', '2026-12-18'].map((d) => enMarcha(largo, d))).toEqual([false, true, true, false]); });
  it('con otro más adelante sigue diciendo el que está en marcha', () => expect(ve([largo, des('luego', { previsto: '2026-12-29' })], H)).toEqual(['largo', 'luego']));
  it('de dos ese día, el que empieza en él, que es el que se puede quitar', () => { expect(ve([des('uno', {}), largo], H)[0]).toBe('uno'); expect(ve([des('hecho', { abierto: false, estado: 'completado' }), largo], H)[0]).toBe('largo'); });
  it('lo cerrado de otros días, lo que no aplica, lo dado de baja y las medidas no la ocupan', () => expect(ve([des('a', { abierto: false, estado: 'completado', previsto: '2026-12-15', hasta: '2026-12-17' }), des('b', { estado: 'noaplica', abierto: false }), des('c', { baja: { ...firma, motivo: '' } as never }), des('d', { labor: 'altura' })], H)).toEqual([undefined, undefined]));
  it('de varios en otros días, el más antiguo', () => expect(ve([des('n', { previsto: '2026-12-29' }), des('v', { previsto: '2026-12-10' })], H)[1]).toBe('v'));
  it('un tramo igual que una zona', () => expect(ve([des('t', { labor: 'corte', previsto: '2026-12-15', hasta: '2026-12-17' })], H)).toEqual(['t', undefined]));
});
it('una tabla avanza por filas acabadas, no por casillas', () => {
  const b = { id: 'b', clase: 'tabla' as const, texto: '', modelo: 'rgs03' as const, filas: ['1', '2', '3'].map((id) => ({ id, a: id })), columnas: [{ id: 'x', a: 'X', clase: 'corto' }, { id: 'y', a: 'Y', clase: 'corto' }] as never }, v = { valor: 'bien', ...firma };
  expect(llevaTabla({ bloques: [b], respuestas: { 'b.1.x': v, 'b.1.y': v, 'b.2.x': v } } as never)).toEqual({ n: 1, de: 3, que: 'elementos' });
  expect(llevaTabla(t({}))).toBeNull();
});
it('la casilla marca solo lo que no necesita nada más', () => {
  const x = { sinFoto: true, respuestas: {}, fotos: {} } as never as Partial<Trabajo>;
  expect(queHace(t({ ...x, modulo: 'limpieza' }))).toBe('marca');
  expect(queHace(t({ respuestas: {}, fotos: {}, modulo: 'limpieza' }))).toBe('abre');
  expect(queHace(t({ ...x, labor: 'desbroce' }))).toBe('abre');
  expect(queHace(t({ respuestas: {}, fotos: {}, fotoOpcional: true, tipo: 'tv-fotos' }))).toBe('abre');
});

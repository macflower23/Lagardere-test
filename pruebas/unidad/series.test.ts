import { describe, expect, it } from 'vitest';
import { diaSemana, sumaDias } from '../../src/comun/fechas.ts';
import type { Bloque, Tipo } from '../../src/comun/fichas.ts';
import { frecuenciaDe, horizonte, leeRegla, nombreRegla, reglaDe, siguienteLaborable, turno, ubicacion, veces, type Ciclo, type Festivos, type Frecuencia, type Regla, type Serie } from '../../src/comun/series.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import { igual, planifica, type Entrada, type Plan } from '../../src/servidor/planificar.ts';

const dias = (r: Regla, desde: string, hasta: string, f?: Festivos) => veces(r, desde, hasta, f).map((v) => v.dia);
const cada = (f: Frecuencia, desde: string, hasta: string, fe?: Festivos, orden = false) => dias(reglaDe(f, desde, orden), desde, hasta, fe);

describe('fechas de una serie', () => {
  it('mensual desde el 31: fin de mes, y en fin de semana al lunes', () => { expect(cada('mensual', '2027-01-31', '2027-04-30')).toEqual(['2027-02-01', '2027-03-01', '2027-03-31', '2027-04-30']); });
  it('trimestral desde el 30 de noviembre', () => { expect(cada('trimestral', '2026-11-30', '2027-08-31')).toEqual(['2026-11-30', '2027-03-01', '2027-05-31', '2027-08-30']); });
  it('anual, también en año bisiesto', () => {
    expect(cada('anual', '2026-12-28', '2028-12-31')).toEqual(['2026-12-28', '2027-12-28', '2028-12-28']);
    expect(cada('anual', '2028-02-29', '2032-03-01')).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-03-01']);
  });
  it('de lunes a viernes, sin el festivo y sin acumularlo al día siguiente', () => { expect(cada('diaria', '2026-12-21', '2026-12-29', { '2026-12-25': 'Navidad' })).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29']); });
  it('lunes, miércoles y viernes: un festivo pasa al día siguiente solo si está libre', () => {
    expect(cada('lxv', '2027-01-04', '2027-01-11', { '2027-01-06': 'Reyes' })).toEqual(['2027-01-04', '2027-01-07', '2027-01-08', '2027-01-11']);
    expect(cada('lxv', '2026-12-21', '2026-12-28', { '2026-12-25': 'Navidad' })).toEqual(['2026-12-21', '2026-12-23', '2026-12-28']);
  });
  it('semanal: el festivo pasa al siguiente laborable y la semana siguiente vuelve a su día', () => { expect(cada('semanal', '2026-12-18', '2027-01-08', { '2026-12-25': 'Navidad', '2027-01-01': 'Año Nuevo' })).toEqual(['2026-12-18', '2026-12-28', '2027-01-04', '2027-01-08']); });
  it('dos festivos seguidos y fin de semana', () => { expect(siguienteLaborable('2026-12-24', { '2026-12-24': 'a', '2026-12-25': 'b', '2026-12-28': 'c' })).toBe('2026-12-29'); });
  it('cada dos semanas', () => { expect(cada('quincenal', '2026-12-24', '2027-02-01')).toEqual(['2026-12-24', '2027-01-07', '2027-01-21']); });
  it('el primer lunes y el último viernes', () => {
    expect(cada('mensual', '2027-01-04', '2027-04-30', {}, true)).toEqual(['2027-01-04', '2027-02-01', '2027-03-01', '2027-04-05']);
    expect(cada('mensual', '2027-01-29', '2027-04-30', {}, true)).toEqual(['2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30']);
  });
  it('en diez años no hay repetidos, ni fines de semana, ni festivos, ni meses saltados', () => {
    const f: Festivos = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [[`${2026 + i}-12-25`, 'x'], [`${2026 + i}-01-06`, 'x']]).flat());
    for (let d = 1; d <= 31; d++) {
      const desde = `2026-03-${String(d).padStart(2, '0')}`, l = veces(reglaDe('mensual', desde), desde, '2036-02-28', f);
      expect(l).toHaveLength(120 - (d > 28 && '2036-02-29' > '2036-02-28' ? 1 : 0));
      expect(new Set(l.map((v) => v.base.slice(0, 7))).size).toBe(l.length);
      expect(new Set(l.map((v) => v.dia)).size).toBe(l.length);
      expect(l.every((v) => diaSemana(v.dia) < 6 && !f[v.dia] && v.dia >= v.base)).toBe(true);
    }
  });
  it('una regla que no sale de ninguna frecuencia no se confunde con otra', () => {
    expect(nombreRegla(reglaDe('todos', '2026-12-25'))).toBe('Todos los días');
    expect(veces(reglaDe('todos', '2026-12-25'), '2026-12-25', '2026-12-28').map((v) => v.dia)).toEqual(['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
    // De martes y jueves, cada dos meses, o cada martes si empezó un lunes: ninguna es «de lunes a viernes» ni «cada mes».
    for (const [r, desde] of [[{ cada: 'semana', dias: [2, 4] }, '2027-01-05'], [{ cada: 'mes', meses: 2, dia: 5 }, '2027-01-05'], [{ cada: 'semana', dias: [2] }, '2027-01-04'], [{ cada: 'mes', meses: 1, dia: 31 }, '2027-02-28']] as [Regla, string][]) expect(frecuenciaDe(r, desde)).toBe('');
    expect(frecuenciaDe({ cada: 'mes', meses: 3, orden: 1, diaSemana: 2 }, '2027-01-05')).toBe('trimestral');
  });
  it('siempre hay doce meses por delante', () => { expect(horizonte('2026-12-24')).toBe('2027-12-31'); expect(horizonte('2027-02-10')).toBe('2028-02-29'); });
  it('la regla se lee, se nombra y se vuelve a elegir igual', () => {
    for (const f of ['todos', 'diaria', 'lxv', 'semanal', 'quincenal', 'mensual', 'trimestral', 'semestral', 'anual'] as const) { const r = reglaDe(f, '2027-01-05'); expect(frecuenciaDe(r, '2027-01-05')).toBe(f); expect(leeRegla(JSON.parse(JSON.stringify(r)))).toEqual(r); }
    expect(nombreRegla(reglaDe('semanal', '2027-01-05'))).toBe('Cada martes');
    expect(nombreRegla(reglaDe('trimestral', '2027-01-05', true))).toBe('El primer martes, cada 3 meses');
    expect(nombreRegla(reglaDe('mensual', '2027-01-31'))).toBe('El último día, cada mes');
    for (const x of [null, {}, { cada: 'semana', dias: [] }, { cada: 'semana', dias: [8] }, { cada: 'mes', meses: 0, dia: 1 }, { cada: 'mes', meses: 1, dia: 32 }, { cada: 'hora' }]) expect(leeRegla(x)).toBeNull();
  });
});

describe('ubicaciones que rotan', () => {
  const c: Ciclo = { cada: 'laborable', desde: '2026-04-01', empieza: 18, lugares: Array.from({ length: 20 }, (_, i) => `U${i + 1}`) };
  it('veinte laborables: los casos comprobados a mano en la auditoría', () => {
    expect(ubicacion(c, '2026-04-01')).toBe('U18');
    expect(ubicacion(c, '2026-04-02')).toBe('U19');
    expect(ubicacion(c, '2026-04-06')).toBe('U1');
    expect(ubicacion(c, '2026-12-24')).toBe('U9');
  });
  it('cada ubicación cae siempre el mismo día de la semana y vuelve a las cuatro semanas', () => {
    for (let d = '2026-04-01', i = 0; i < 1000; i++, d = sumaDias(d, 1)) if (diaSemana(d) < 6) { expect(turno(c, d) % 5).toBe(diaSemana(d) - 1); expect(turno(c, sumaDias(d, 28))).toBe(turno(c, d)); }
  });
  it('una al mes, también hacia atrás', () => {
    const m: Ciclo = { cada: 'mes', desde: '2026-04-01', empieza: 1, lugares: ['abr', 'may', 'jun', 'jul', 'ago', 'sep'] };
    expect(['2026-10-15', '2027-01-31', '2027-03-01', '2026-03-10'].map((d) => ubicacion(m, d))).toEqual(['abr', 'jul', 'sep', 'sep']);
  });
});

describe('planificar', () => {
  const f = { por: 'jefe', nombre: 'Jefe', en: '2026-12-24T08:00:00.000Z' }, b = (id: string): Bloque => ({ id, clase: 'numero', texto: id });
  const tipo: Tipo = { id: 'tipo-1', modulo: 'preventivos', nombre: 'Pozos', descripcion: 'd', importante: '', herramienta: '', lugar: 'Norte', color: 'azul', fotoOpcional: false, bloques: [b('b-uno')], activo: true, version: 1, cambiado: f };
  const serie: Serie = { id: 'serie-1', modulo: 'preventivos', tipo: 'tipo-1', titulo: '', lugar: '', hora: '', tecnicos: {}, regla: reglaDe('semanal', '2026-12-29'), desde: '2026-12-29', hecha: '2026-12-24', tipoVersion: 1, activa: true, cambios: [], version: 1 };
  const pide = (c: Partial<Entrada> = {}): Plan => planifica({ serie, tipo, festivos: {}, hoy: '2026-12-24', desde: '2026-12-24', hasta: '2027-02-28', f, hay: [], ...c });
  const tras = (hay: Trabajo[], p: Plan): Trabajo[] => [...new Map([...hay, ...p.crear, ...p.cambiar, ...p.quitar].map((t) => [t.id, t])).values()].filter((t) => !p.borrar.includes(t.id));
  const vivos = (l: Trabajo[]) => l.filter((t) => !t.baja).map((t) => t.previsto).sort();
  const nada = { crear: [], cambiar: [], quitar: [], borrar: [] };
  const L = pide().crear;

  it('crea las que tocan y repetirlo no cambia nada', () => { expect(L.map((t) => t.previsto)).toEqual(['2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23']); expect(L[0]).toMatchObject({ titulo: 'Pozos', categoria: 'Pozos', lugar: 'Norte', estado: 'previsto', serie: 'serie-1' }); expect(pide({ hay: L })).toEqual(nada); });
  it('no pone otro igual el mismo día', () => { expect(pide({ hay: [{ ...L[1]!, id: 'a-mano', serie: undefined as never }] }).crear.map((t) => t.previsto)).not.toContain('2027-01-05'); });
  it('cambiar el día: lo hecho y lo empezado se queda, lo cercano se puede recuperar y no sobra ninguno', () => {
    const hay = L.map((t, i) => (i === 0 ? { ...t, estado: 'curso' as const } : t)), nueva = { ...serie, regla: reglaDe('semanal', '2026-12-31'), desde: '2026-12-31' }, p = pide({ hay, serie: nueva, antes: { serie, tipo } }), r = tras(hay, p);
    expect(vivos(r)).toEqual(['2026-12-29', '2026-12-31', '2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28', '2027-02-04', '2027-02-11', '2027-02-18', '2027-02-25']);
    expect(pide({ hay: r, serie: nueva })).toEqual(nada);
    const vuelta = pide({ hay: r, antes: { serie: nueva, tipo } });
    expect(vivos(tras(r, vuelta))).toEqual(L.map((t) => t.previsto));
  });
  it('lo que alguien movió o cambió a mano en un día se respeta', () => {
    const hay = L.map((t, i) => (i === 1 ? { ...t, previsto: '2027-01-08', tecnicos: { ana: 'Ana' } } : t)), p = pide({ hay, serie: { ...serie, tecnicos: { blas: 'Blas' } }, antes: { serie, tipo } });
    expect(tras(hay, p).find((t) => t.id === L[1]!.id)).toMatchObject({ previsto: '2027-01-08', tecnicos: { ana: 'Ana' } });
    expect(p.cambiar).toHaveLength(8);
    expect(p.cambiar.every((t) => t.tecnicos.blas)).toBe(true);
  });
  it('un festivo nuevo mueve el suyo; al quitarlo, vuelve', () => {
    const p = pide({ hay: L, festivos: { '2027-01-05': 'Local' } }), r = tras(L, p);
    expect(p.cambiar.map((t) => t.previsto)).toEqual(['2027-01-06']);
    expect(vivos(tras(r, pide({ hay: r })))).toEqual(L.map((t) => t.previsto));
  });
  it('un tipo nuevo cambia lo que nadie ha empezado y deja lo demás como estaba', () => {
    const con = L.map((t, i) => (i === 0 ? { ...t, respuestas: { 'b-uno': { ...f, valor: 3 } } } : t)), t2: Tipo = { ...tipo, version: 2, descripcion: 'otra', bloques: [b('b-uno'), b('b-dos')] }, r = tras(con, pide({ hay: con, tipo: t2, antes: { serie, tipo } }));
    expect(r[0]!.bloques).toHaveLength(1);
    expect(r.slice(1).every((t) => t.bloques.length === 2 && t.descripcion === 'otra' && t.tipoVersion === 2)).toBe(true);
  });
  it('quitar la serie deja lo hecho y borra lo demás; lo que quitó una persona no vuelve', () => {
    const hay = L.map((t, i) => (i === 0 ? { ...t, estado: 'completado' as const, abierto: false } : t));
    expect(vivos(tras(hay, pide({ hay, serie: { ...serie, activa: false } })))).toEqual(['2026-12-29']);
    const q = L.map((t, i) => (i === 2 ? { ...t, abierto: false, baja: { ...f, motivo: 'Cerrado' } } : t));
    expect(pide({ hay: q })).toEqual(nada);
  });
  it('compara contenidos y no referencias', () => { expect(igual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true); expect(igual({ a: 1 }, { a: 1, b: undefined })).toBe(false); });
});

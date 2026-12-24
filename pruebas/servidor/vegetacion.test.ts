import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { borra, gente, trabajos } from '../../herramientas/semilla.ts';
import { sitio } from '../../herramientas/semilla-ibiza.ts';
import { hoy, sumaDias } from '../../src/comun/fechas.ts';
import type { Bloque } from '../../src/comun/fichas.ts';
import { junta } from '../../src/comun/geo.ts';
import type { Aviso } from '../../src/comun/avisos.ts';
import type { Datos } from '../../src/comun/operaciones.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import { CFG_VEG, situa, todosLosCuadros, type Zona } from '../../src/comun/vegetacion.ts';
import { base } from '../../src/servidor/base.ts';
import { entra, type Cliente } from './ayuda.ts';

let jefe: Cliente, neus: Cliente, marta: Cliente, iago: Cliente;
const H = hoy(), db = () => base().db, p = (...l: [number, number][]) => l.flatMap(([u, v]) => { const s = sitio(u, v); return [s.lat, s.lng]; });
const caja = (u: number, v: number, w: number, h: number) => p([u, v], [u + w, v], [u + w, v + h], [u, v + h]);
const Z = { clase: 'area', nombre: 'Campo', descripcion: '', categoria: 'campo', puntos: caja(0, 0, 200, 200), etiqueta: '', trama: 'liso', fuerza: 25, tramos: [] as string[] };
const zona = async (id: string) => (await db().doc(`aeropuertos/IBZ/zonas/${id}`).get()).data() as Zona, trabajo = async (id: string) => (await db().doc(`aeropuertos/IBZ/trabajos/${id}`).get()).data() as Trabajo;
const guarda = (c: Cliente, id: string, version: number, mas: object = {}) => c.pide('zona/guardar', { ap: 'IBZ', id, version, zona: { ...Z, ...mas } });
const nuevo = (mas: Partial<Datos['crear']>): Datos['crear'] => ({ modulo: 'vegetacion', titulo: '-', descripcion: '', lugar: '', zona: '', categoria: '', previsto: H, hora: '', tecnicos: {}, ...mas });
beforeAll(async () => { await borra(); await gente(); await trabajos(); [jefe, neus, marta, iago] = (await Promise.all(['jefe', 'neus', 'marta', 'iago'].map(entra))) as [Cliente, Cliente, Cliente, Cliente]; });

describe('zonas', () => {
  it('las dibuja la oficina, con código propio; el técnico y otro aeropuerto, no', async () => {
    expect((await guarda(neus, 'zona-campo', 0)).estado).toBe(403);
    expect((await guarda(iago, 'zona-campo', 0)).estado).toBe(403);
    expect((await guarda(jefe, 'zona-campo', 0)).d).toMatchObject({ version: 1, codigo: 'Z-01' });
    expect((await zona('zona-campo')).medida).toBeGreaterThan(39_800);
  });
  it('un dibujo imposible no entra', async () => { for (const mas of [{ puntos: caja(0, 0, 200, 200).slice(0, 4) }, { puntos: [1, 2, 3, 'x', 5, 6] }, { categoria: 'zzz' }, { nombre: '' }, { clase: 'raro' }]) expect((await guarda(jefe, 'zona-mala', 0, mas)).estado).toBe(400); });
  it('dos personas a la vez: gana la primera y la otra se entera', async () => { expect((await guarda(jefe, 'zona-campo', 1, { nombre: 'Campo uno' })).estado).toBe(200); expect((await guarda(jefe, 'zona-campo', 1, { nombre: 'Campo dos' })).estado).toBe(409); expect((await zona('zona-campo')).nombre).toBe('Campo uno'); });
  it('una zona dibujada dentro de otra le quita su hueco, y al darla de baja se lo devuelve', async () => {
    const m = (await zona('zona-campo')).medida;
    await guarda(jefe, 'zona-caseta', 0, { nombre: 'Caseta', categoria: 'edificios', puntos: caja(40, 40, 80, 80) });
    expect((await zona('zona-campo')).medida).toBeCloseTo(m - 6400, -2);
    expect((await jefe.pide('zona/baja', { ap: 'IBZ', id: 'zona-caseta', version: 1, motivo: 'Ya no está' })).estado).toBe(200);
    expect((await zona('zona-campo')).medida).toBe(m);
  });
  it('solo las lee quien tiene vegetación en Ibiza, y nadie escribe desde el navegador', async () => {
    expect((await getDocs(collection(neus.db, 'aeropuertos/IBZ/zonas'))).size).toBeGreaterThan(0); expect((await getDocs(collection(marta.db, 'aeropuertos/IBZ/zonas'))).size).toBeGreaterThan(0);
    await expect(getDocs(collection(iago.db, 'aeropuertos/IBZ/zonas'))).rejects.toThrow();
    await expect(getDoc(doc(iago.db, 'aeropuertos/IBZ/config/partes'))).rejects.toThrow();
  });
});

describe('desbroce', () => {
  it('el técnico lo apunta entero y la superficie la calcula el servidor, no el móvil', async () => {
    const z = await zona('zona-campo'), k = todosLosCuadros(z);
    expect((await neus.op('IBZ', 'desb-1', 'crear', nuevo({ labor: 'desbroce', zonaId: 'zona-campo' }))).estado).toBe(200);
    expect(await trabajo('desb-1')).toMatchObject({ titulo: 'Desbroce Z-01 Campo uno', zona: 'Campo uno', categoria: 'Desbroce' });
    expect((await neus.op('IBZ', 'desb-1', 'completar', {})).estado).toBe(409);
    expect((await neus.op('IBZ', 'desb-1', 'pintar', { forma: z.forma, celdas: junta(k.slice(0, k.length / 2)), m2: 999_999, total: 1, antes: '' })).estado).toBe(200);
    { const q = (await trabajo('desb-1')).pasada!; expect(q.m2).toBeCloseTo(20_000, -1); expect(q.total).toBeCloseTo(40_000, -1); }
    expect((await neus.op('IBZ', 'desb-1', 'completar', { dia: sumaDias(H, -1) })).estado).toBe(200);
    expect(situa(await zona('zona-campo'), H, CFG_VEG)).toMatchObject({ ultimo: sumaDias(H, -1), m2: (await trabajo('desb-1')).pasada!.m2 });
  });
  it('dos personas pintan la misma zona a la vez y se suma lo de las dos', async () => {
    const z = await zona('zona-campo'), k = todosLosCuadros(z), a = k.slice(0, 10), b = k.slice(20, 30);
    await neus.op('IBZ', 'desb-dos', 'crear', nuevo({ labor: 'desbroce', zonaId: 'zona-campo' }));
    const r = await Promise.all([neus.op('IBZ', 'desb-dos', 'pintar', { forma: z.forma, celdas: junta(a), m2: 1, total: 1, antes: '' }), marta.op('IBZ', 'desb-dos', 'pintar', { forma: z.forma, celdas: junta(b), m2: 1, total: 1, antes: '' })]);
    expect(r.map((x) => x.estado)).toEqual([200, 200]);
    expect((await trabajo('desb-dos')).pasada!.celdas).toBe(junta([...a, ...b]));
    await neus.op('IBZ', 'desb-dos', 'baja', { motivo: 'Prueba' });
  });
  it('repetir el envío no lo cuenta dos veces', async () => { const n = Object.keys((await zona('zona-campo')).hechos).length; await neus.op('IBZ', 'desb-1', 'completar', {}, 'op-rep-1'); await neus.op('IBZ', 'desb-1', 'completar', {}, 'op-rep-1'); expect(Object.keys((await zona('zona-campo')).hechos)).toHaveLength(n); });
  it('al reabrirlo o quitarlo, la zona deja de tenerlo', async () => { expect((await neus.op('IBZ', 'desb-1', 'reabrir', { motivo: 'Me he equivocado' })).estado).toBe(200); expect((await zona('zona-campo')).hechos).toEqual({}); await neus.op('IBZ', 'desb-1', 'completar', {}); expect(Object.keys((await zona('zona-campo')).hechos)).toEqual(['desb-1']); });
  it('quien pinta sin cobertura sobre el contorno viejo no pierde nada si la oficina lo cambia', async () => {
    const z = await zona('zona-campo'), k = junta(todosLosCuadros(z));
    await marta.op('IBZ', 'desb-2', 'crear', nuevo({ labor: 'desbroce', zonaId: 'zona-campo' }));
    expect((await guarda(jefe, 'zona-campo', z.version, { nombre: z.nombre, puntos: caja(0, 0, 400, 200) })).estado).toBe(200);
    const v = await zona('zona-campo');
    expect(v.forma).toBe(z.forma + 1); expect(v.hechos['desb-1']!.forma).toBe(v.forma); expect(situa(v, H).pct).toBeCloseTo(25, 0);
    expect((await marta.op('IBZ', 'desb-2', 'pintar', { forma: z.forma, celdas: k, m2: 1, total: 1, antes: '' })).estado).toBe(200);
    expect((await marta.op('IBZ', 'desb-2', 'completar', {})).estado).toBe(200);
    expect((await trabajo('desb-2')).pasada!.forma).toBe(z.forma); expect((await trabajo('desb-2')).pasada!.m2).toBeCloseTo(40_000, -1); expect(situa(await zona('zona-campo'), H).pct).toBeCloseTo(50, 0);
  });
  it('no se da de baja una zona con trabajo sin terminar', async () => { await neus.op('IBZ', 'desb-3', 'crear', nuevo({ labor: 'desbroce', zonaId: 'zona-campo' })); const r = await jefe.pide('zona/baja', { ap: 'IBZ', id: 'zona-campo', version: (await zona('zona-campo')).version, motivo: 'x' }); expect(r).toMatchObject({ estado: 409, d: { mensaje: expect.stringContaining('sin terminar') } }); });
  it('un vallado no se desbroza y una zona no se corta', async () => {
    await guarda(jefe, 'vall-1', 0, { clase: 'vallado', nombre: 'Norte', categoria: 'vallado', puntos: p([0, 300], [300, 300]) });
    expect((await neus.op('IBZ', 'mal-1', 'crear', nuevo({ labor: 'desbroce', zonaId: 'vall-1' }))).estado).toBe(400); expect((await neus.op('IBZ', 'mal-2', 'crear', nuevo({ labor: 'corte', zonaId: 'zona-campo' }))).estado).toBe(400);
    await neus.op('IBZ', 'corte-1', 'crear', nuevo({ labor: 'corte', zonaId: 'vall-1' })); expect((await neus.op('IBZ', 'corte-1', 'completar', {})).estado).toBe(200);
    expect((await trabajo('corte-1')).pasada).toMatchObject({ m2: 300, total: 300 }); expect(situa(await zona('vall-1'), H).nivel).toBe('bien');
  });
});

describe('alturas y partes', () => {
  const avisos = async () => (await getDocs(collection(jefe.db, 'personas/jefe/avisos'))).docs.map((x) => x.data() as Aviso);
  it('una altura sobre el límite avisa a la oficina', async () => { await neus.op('IBZ', 'alt-1', 'crear', nuevo({ labor: 'altura', zonaId: 'zona-campo' })); await neus.op('IBZ', 'alt-1', 'responder', { bloque: 'altura', valor: 41, antes: null }); await neus.op('IBZ', 'alt-1', 'completar', {}); expect(situa(await zona('zona-campo'), H).nivel).toBe('limite'); expect((await avisos()).filter((a) => a.trabajo === 'alt-1').map((a) => a.texto)).toEqual(['Mide 41 cm y el límite son 30']); });
  it('el RGS02 lleva la altura a las zonas que tiene unidas, una sola vez aunque se corrija', async () => {
    const z = await zona('zona-campo'); await guarda(jefe, 'zona-campo', z.version, { nombre: z.nombre, puntos: z.puntos, tramos: ['f1', 'f2'] });
    const b = { id: 'rgs02', clase: 'tabla', texto: 'Zonas', modelo: 'rgs02', filas: [{ id: 'f1', a: 'Franja 1' }, { id: 'f2', a: 'Franja 2' }, { id: 'f3', a: 'Franja 3' }], columnas: [{ id: 'cm', texto: 'Altura', clase: 'numero' }] } satisfies Bloque;
    expect((await jefe.pide('tipo/guardar', { ap: 'IBZ', id: 'tipo-r2', version: 0, tipo: { nombre: 'RGS02', modulo: 'vegetacion', fotoOpcional: true, bloques: [b] } })).estado).toBe(200);
    await jefe.op('IBZ', 'rgs02-1', 'crear', nuevo({ titulo: 'RGS02', tipo: 'tipo-r2' }));
    const c = (f: string, valor: number, antes: number | null = null) => neus.op('IBZ', 'rgs02-1', 'tabla', { bloque: 'rgs02', cambios: { [`rgs02.${f}.cm`]: { valor, antes } } });
    await c('f1', 12); await c('f2', 18); expect((await neus.op('IBZ', 'rgs02-1', 'completar', {})).estado).toBe(409); await c('f3', 50);
    expect((await zona('zona-campo')).medidas['rgs02-1']).toBeUndefined();
    expect((await neus.op('IBZ', 'rgs02-1', 'completar', {})).estado).toBe(200); expect((await zona('zona-campo')).medidas['rgs02-1']).toMatchObject({ cm: 18 });
    await neus.op('IBZ', 'rgs02-1', 'reabrir', { motivo: 'x' }); expect((await zona('zona-campo')).medidas['rgs02-1']).toBeUndefined();
    await c('f2', 9, 18); await neus.op('IBZ', 'rgs02-1', 'completar', {}); expect((await zona('zona-campo')).medidas['rgs02-1']).toMatchObject({ cm: 12 });
  });
  it('un aviso lo crea cualquiera del campo; una actuación extraordinaria, solo la oficina', async () => { expect((await neus.op('IBZ', 'av-1000', 'crear', nuevo({ modulo: 'limpieza', labor: 'aviso', categoria: 'Limpieza', titulo: 'Mancha' }))).estado).toBe(200); expect((await avisos()).some((a) => a.trabajo === 'av-1000')).toBe(true); expect((await neus.op('IBZ', 'ex-1000', 'crear', nuevo({ labor: 'extra' }))).estado).toBe(403); expect((await marta.op('IBZ', 'av-1001', 'crear', nuevo({ modulo: 'limpieza', labor: 'aviso', categoria: 'Limpieza', titulo: 'Mancha' }))).estado).toBe(403); });
});

describe('reglas, textos y documentos entregados', () => {
  it('los límites se cambian con versión y se comprueban', async () => { const g = (version: number, mas: object) => jefe.pide('reglas/guardar', { ap: 'IBZ', version, reglas: { ...CFG_VEG, ...mas } }); expect((await g(0, { limites: { pista: 15, resto: 25 } })).estado).toBe(200); expect((await g(0, {})).estado).toBe(409); expect((await g(1, { caduca: 0 })).estado).toBe(400); expect((await neus.pide('reglas/guardar', { ap: 'IBZ', version: 1, reglas: CFG_VEG })).estado).toBe(403); });
  it('los textos del informe se guardan por mes', async () => { expect((await jefe.pide('partes/informe', { ap: 'IBZ', mes: '2026-07', version: 0, semanas: { '2026-07-06': 'Se repasó el camino.' }, consideraciones: 'Nada.' })).estado).toBe(200); expect((await jefe.pide('partes/informe', { ap: 'IBZ', mes: '2026-07', version: 0, semanas: {}, consideraciones: '' })).estado).toBe(409); expect((await getDoc(doc(neus.db, 'aeropuertos/IBZ/informes/2026-07'))).data()!.consideraciones).toBe('Nada.'); });
  it('un documento entregado necesita su archivo y lo ve quien tiene el módulo', async () => {
    expect((await jefe.pide('partes/entregar', { ap: 'IBZ', id: 'ent-1000', documento: 'limpieza', periodo: '2026-07-01', mes: '2026-07', titulo: 'Parte', archivo: 'no-ha-llegado' })).estado).toBe(404);
    const b = await db().doc('aeropuertos/IBZ/entregas/ent-2000'); await b.set({ id: 'ent-2000', documento: 'limpieza', mes: '2026-07' });
    expect((await getDoc(doc(neus.db, 'aeropuertos/IBZ/entregas/ent-2000'))).exists()).toBe(true); await expect(getDoc(doc(marta.db, 'aeropuertos/IBZ/entregas/ent-2000'))).rejects.toThrow();
    expect((await getDocs(query(collection(neus.db, 'aeropuertos/IBZ/entregas'), where('documento', '==', 'limpieza')))).size).toBe(1);
  });
});

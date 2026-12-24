import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { borra, gente, trabajos } from '../../herramientas/semilla.ts';
import { diaSemana, hoy, sumaDias } from '../../src/comun/fechas.ts';
import { horizonte, reglaDe, type Serie } from '../../src/comun/series.ts';
import type { Tipo } from '../../src/comun/fichas.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import { base } from '../../src/servidor/base.ts';
import { mantiene } from '../../src/servidor/preventivos.ts';
import { entra, type Cliente } from './ayuda.ts';

let iago: Cliente, marta: Cliente, oficina: Cliente, neus: Cliente;
const H = hoy(), db = () => base().db;
const de = async (serie: string) => (await db().collection('aeropuertos/VGO/trabajos').where('serie', '==', serie).get()).docs.map((x) => x.data() as Trabajo).sort((a, b) => a.previsto.localeCompare(b.previsto));
const vivos = async (serie: string) => (await de(serie)).filter((t) => !t.baja);
const serie = async (id: string) => (await db().doc(`aeropuertos/VGO/series/${id}`).get()).data() as Serie;
const prox = (n: number) => { let d = H; while (diaSemana(d) !== n) d = sumaDias(d, 1); return d; };
const S = { tipo: 'tp-pozos', titulo: '', lugar: '', hora: '', tecnicos: { iago: '' }, regla: reglaDe('semanal', prox(2)), desde: prox(2) };
beforeAll(async () => { await borra(); await gente(); await trabajos(); [iago, marta, oficina, neus] = (await Promise.all(['iago', 'marta', 'oficina', 'neus'].map(entra))) as [Cliente, Cliente, Cliente, Cliente]; });

describe('series', () => {
  it('se planifican doce meses, con número propio cada uno y un solo aviso', async () => {
    const r = await oficina.pide('serie/guardar', { ap: 'VGO', id: 'serie-pozos', version: 0, serie: S }), l = await de('serie-pozos');
    expect(r.estado).toBe(200);
    expect(r.d.creados).toBe(l.length);
    expect(l.length).toBeGreaterThan(50);
    expect(l.at(-1)!.previsto > sumaDias(horizonte(H), -8)).toBe(true);
    expect(new Set(l.map((t) => t.numero)).size).toBe(l.length);
    expect(l.every((t) => t.tecnicos.iago === 'Iago Pena' && t.bloques.length === 6)).toBe(true);
    expect((await getDocs(query(collection(iago.db, 'personas/iago/avisos'), where('titulo', '==', 'Limpieza de pozos')))).size).toBe(1);
  });
  it('repetir el envío y el repaso de cada noche no duplican nada', async () => {
    const n = (await de('serie-pozos')).length;
    expect((await oficina.pide('serie/guardar', { ap: 'VGO', id: 'serie-pozos', version: 0, serie: S })).estado).toBe(409);
    expect(await mantiene()).toMatchObject({ VGO: { creados: 0, cambiados: 0, quitados: 0 } });
    expect((await de('serie-pozos')).length).toBe(n);
  });
  it('el repaso de cada noche añade lo que falta al final', async () => {
    const l = await de('serie-pozos'), w = db().batch();
    for (const t of l.slice(-4)) w.delete(db().doc(`aeropuertos/VGO/trabajos/${t.id}`));
    w.update(db().doc('aeropuertos/VGO/series/serie-pozos'), { hecha: sumaDias(l.at(-4)!.base!, -1) });
    await w.commit();
    const r = await Promise.all([mantiene(), mantiene()]);
    expect(r[0]!.VGO!.creados + r[1]!.VGO!.creados).toBe(4);
    expect((await de('serie-pozos')).map((t) => t.previsto)).toEqual(l.map((t) => t.previsto));
  });
  it('mover uno a mano no lo duplica ni lo devuelve a su sitio', async () => {
    const t = (await vivos('serie-pozos'))[3]!, a = sumaDias(t.previsto, 1);
    expect((await oficina.op('VGO', t.id, 'editar', { cambios: { previsto: a }, antes: { previsto: t.previsto } })).estado).toBe(200);
    const s = await serie('serie-pozos');
    expect((await oficina.pide('serie/guardar', { ap: 'VGO', id: 'serie-pozos', version: s.version, serie: { ...S, hora: '08:30' } })).estado).toBe(200);
    const l = await vivos('serie-pozos');
    expect(l.find((x) => x.id === t.id)).toMatchObject({ previsto: a, hora: '08:30' });
    expect(l.filter((x) => x.base === t.base)).toHaveLength(1);
  });
  it('un festivo mueve el suyo y al quitarlo vuelve', async () => {
    const t = (await vivos('serie-pozos'))[6]!;
    expect((await oficina.pide('festivos/guardar', { ap: 'VGO', version: 0, dias: { [t.previsto]: 'Local' } })).d.cambiados).toBe(1);
    expect((await vivos('serie-pozos')).find((x) => x.id === t.id)!.previsto).toBe(sumaDias(t.previsto, 1));
    expect((await oficina.pide('festivos/guardar', { ap: 'VGO', version: 1, dias: {} })).d.cambiados).toBe(1);
    expect((await vivos('serie-pozos')).find((x) => x.id === t.id)!.previsto).toBe(t.previsto);
  });
  it('quitarla deja lo empezado', async () => {
    const [a] = await vivos('serie-pozos'), s = await serie('serie-pozos');
    expect((await iago.op('VGO', a!.id, 'responder', { bloque: 'b-pozo1', valor: 'si', antes: null })).estado).toBe(200);
    const r = await oficina.pide('serie/quitar', { ap: 'VGO', id: 'serie-pozos', version: s.version, motivo: 'Prueba' });
    expect(r.estado).toBe(200);
    expect(r.d.quitados).toBeGreaterThan(50);
    expect((await vivos('serie-pozos')).map((t) => t.id)).toEqual([a!.id]);
    expect((await oficina.pide('serie/guardar', { ap: 'VGO', id: 'serie-pozos', version: s.version + 1, serie: S })).estado).toBe(409);
  });
});
describe('tipos', () => {
  const tipo = async (id: string) => (await db().doc(`aeropuertos/VGO/tipos/${id}`).get()).data() as Tipo;
  it('cambiar la ficha pone al día lo que nadie ha empezado, en series y sueltos', async () => {
    await oficina.pide('serie/guardar', { ap: 'VGO', id: 'serie-calor', version: 0, serie: { ...S, tipo: 'tp-calor', regla: reglaDe('diaria', H), desde: H } });
    const v = await tipo('tp-calor'), n = (await vivos('serie-calor')).length;
    expect(n).toBeGreaterThan(200);
    const r = await oficina.pide('tipo/guardar', { ap: 'VGO', id: 'tp-calor', version: v.version, tipo: { ...v, bloques: [...v.bloques, { id: 'b-nuevo', clase: 'corto', texto: 'Grifo medido' }] } });
    expect(r.estado).toBe(200);
    expect(r.d.cambiados).toBe(n + 1);
    expect((await vivos('serie-calor')).every((t) => t.bloques.length === 3 && t.tipoVersion === 2)).toBe(true);
    expect((await db().doc('aeropuertos/VGO/tipos/tp-calor/versiones/1').get()).data()!.bloques).toHaveLength(2);
    expect((await oficina.pide('tipo/guardar', { ap: 'VGO', id: 'tp-calor', version: v.version, tipo: v })).estado).toBe(409);
  }, 30_000);
  it('la serie no pone otro igual el día que ya había uno', async () => {
    expect((await db().doc('aeropuertos/VGO/trabajos/t-calor').get()).data()!.previsto).toBe(H);
    expect((await vivos('serie-calor')).some((t) => t.previsto === H)).toBe(false);
  });
  it('uno suelto lleva la ficha del servidor y no se repite sin querer', async () => {
    const d = { modulo: 'preventivos' as const, titulo: 'Zona infantil', descripcion: '', lugar: '', zona: '', categoria: '', previsto: sumaDias(H, 3), hora: '', tecnicos: {}, tipo: 'tp-juegos', ficha: { bloques: [], importante: 'falsa', herramienta: '', color: 'azul' as const, fotoOpcional: true } };
    expect((await oficina.op('VGO', 't-juego-1', 'crear', d)).estado).toBe(200);
    expect((await db().doc('aeropuertos/VGO/trabajos/t-juego-1').get()).data()).toMatchObject({ importante: '', categoria: 'Zona infantil', lugar: 'Embarque', tipoVersion: 1 });
    const r = await oficina.op('VGO', 't-juego-2', 'crear', d);
    expect(r.estado).toBe(409);
    expect(r.d.mensaje).toMatch(/Ya hay/);
    expect((await oficina.op('VGO', 't-juego-2', 'crear', { ...d, aposta: true })).estado).toBe(200);
  });
  it('no se retira un tipo con series en marcha', async () => {
    const v = await tipo('tp-calor');
    expect((await oficina.pide('tipo/baja', { ap: 'VGO', id: 'tp-calor', version: v.version })).estado).toBe(409);
    expect((await oficina.pide('tipo/baja', { ap: 'VGO', id: 'tp-juegos', version: 1 })).estado).toBe(200);
    expect((await oficina.op('VGO', 't-juego-3', 'crear', { modulo: 'preventivos', titulo: 'x', descripcion: '', lugar: '', zona: '', categoria: '', previsto: H, hora: '', tecnicos: {}, tipo: 'tp-juegos' })).estado).toBe(404);
  });
});
describe('permisos', () => {
  it('el técnico ve los tipos y no los toca; quien no tiene el módulo, ni verlos', async () => {
    expect((await getDoc(doc(iago.db, 'aeropuertos/VGO/tipos/tp-pozos'))).exists()).toBe(true);
    await expect(getDoc(doc(marta.db, 'aeropuertos/VGO/tipos/tp-pozos'))).rejects.toThrow();
    await expect(getDoc(doc(neus.db, 'aeropuertos/VGO/tipos/tp-pozos'))).rejects.toThrow();
    await expect(getDocs(query(collection(marta.db, 'aeropuertos/VGO/series'), where('modulo', '==', 'preventivos')))).rejects.toThrow();
    for (const [q, d] of [['tipo/guardar', { id: 'tp-pozos', version: 1, tipo: {} }], ['serie/guardar', { id: 'serie-xx', version: 0, serie: S }], ['serie/quitar', { id: 'serie-calor', version: 1, motivo: 'x' }], ['festivos/guardar', { version: 2, dias: {} }], ['tipo/baja', { id: 'tp-pozos', version: 1 }]] as const) expect((await iago.pide(q, { ap: 'VGO', ...d })).estado, q).toBe(403);
    expect((await iago.op('VGO', 't-tec-1', 'crear', { modulo: 'preventivos', titulo: 'x', descripcion: '', lugar: '', zona: '', categoria: '', previsto: H, hora: '', tecnicos: {}, tipo: 'tp-pozos' })).estado).toBe(403);
  });
  it('el plano se abre con enlace y solo con el módulo', async () => {
    expect(Object.keys((await iago.pide('archivo/enlaces', { ap: 'VGO', trabajo: 'tp-hierba', de: 'tipo' })).d.enlaces)).toEqual(['ar-plano-prueba']);
    expect((await marta.pide('archivo/enlaces', { ap: 'VGO', trabajo: 'tp-hierba', de: 'tipo' })).estado).toBe(403);
  });
  it('datos rotos: se rechazan', async () => {
    for (const s of [{ ...S, regla: { cada: 'mes', meses: 5, dia: 1 } }, { ...S, desde: sumaDias(H, -1) }, { ...S, desde: '2099-01-01' }, { ...S, hora: '25:00' }, { ...S, tecnicos: { neus: '' } }, { ...S, tipo: 'no-existe' }]) expect((await oficina.pide('serie/guardar', { ap: 'VGO', id: 'serie-mala', version: 0, serie: s })).estado).toBeGreaterThanOrEqual(400);
    expect((await oficina.pide('festivos/guardar', { ap: 'VGO', version: 2, dias: { '2027-02-30': 'x' } })).estado).toBe(400);
  });
});

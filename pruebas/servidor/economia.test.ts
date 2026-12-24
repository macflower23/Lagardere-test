import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { economiaDePrueba } from '../../herramientas/semilla-economia.ts';
import { borra, gente, trabajos } from '../../herramientas/semilla.ts';
import { mesMas, type Certificacion } from '../../src/comun/certificacion.ts';
import { hoy } from '../../src/comun/fechas.ts';
import type { Accion, Importe } from '../../src/comun/importes.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import { base } from '../../src/servidor/base.ts';
import { codigoAhora, entra, type Cliente } from './ayuda.ts';

let jefe: Cliente, oficina: Cliente, iago: Cliente, marta: Cliente, visor: Cliente;
const MES = hoy().slice(0, 7), ANT = mesMas(MES, -1), V = 'aeropuertos/VGO';
const lee = async <T>(r: string) => (await base().db.doc(`${V}/${r}`).get()).data() as T;
beforeAll(async () => {
  await borra(); await gente(); await trabajos(); await economiaDePrueba();
  [jefe, oficina, iago, marta, visor] = await Promise.all(['jefe', 'oficina', 'iago', 'marta', 'visor'].map(entra)) as [Cliente, Cliente, Cliente, Cliente, Cliente];
});
const cambia = async (c: Cliente, trabajo: string, accion: Accion) => c.pide('importe/cambiar', { ap: 'VGO', trabajo, version: (await lee<Importe | undefined>(`importes/${trabajo}`))?.version ?? 0, accion });
const cert = (mes = MES) => lee<Certificacion>(`certificaciones/${mes}`);
const da = (uid: string, permisos: string[]) => base().db.doc(`${V}/miembros/${uid}`).update({ permisos });

describe('el dinero solo lo ve quien puede', () => {
  const RUTAS = ['importes/t-b4', 'importesAlbaran/alb-1000', 'reservado/contrato', 'reservado/precios', `certificaciones/${ANT}`];
  it('ni el técnico, ni la oficina sin permiso, ni el visor', async () => {
    for (const c of [iago, oficina, visor]) for (const r of RUTAS) await expect(getDoc(doc(c.db, `${V}/${r}`)), `${c.uid} ${r}`).rejects.toThrow();
    for (const r of RUTAS) expect((await getDoc(doc(jefe.db, `${V}/${r}`))).exists(), r).toBe(true);
  });
  it('los albaranes, solo la oficina; el catálogo sin precios, todos', async () => {
    await expect(getDoc(doc(iago.db, `${V}/albaranes/alb-1000`))).rejects.toThrow();
    const a = (await getDoc(doc(oficina.db, `${V}/albaranes/alb-1000`))).data();
    expect(JSON.stringify(a)).not.toContain('21480');
    expect(JSON.stringify((await getDoc(doc(iago.db, `${V}/config/materiales`))).data())).not.toMatch(/importe|precio/);
  });
  it('el historial de importes no sale para quien no los ve', async () => {
    const q = (c: Cliente, r: boolean) => getDocs(query(collection(c.db, `${V}/historial`), where('trabajo', '==', 't-b4'), where('modulo', '==', 'incidencias'), where('reservado', '==', r)));
    await expect(q(oficina, true)).rejects.toThrow();
    expect((await q(oficina, false)).docs.some((d) => /€/.test(JSON.stringify(d.data())))).toBe(false);
    expect((await q(jefe, true)).size).toBeGreaterThan(4);
  });
  it('sin permiso tampoco se escribe ni se piden los documentos', async () => {
    expect((await cambia(oficina, 't-luz', { que: 'abrir' })).estado).toBe(403);
    expect((await cambia(iago, 't-luz', { que: 'cifras', coste: 1, venta: 2 })).estado).toBe(403);
    expect((await oficina.pide('certificacion/guardar', { ap: 'VGO', mes: MES, version: (await cert()).version, cambio: { que: 'numero', valor: '9' } })).estado).toBe(403);
    expect((await oficina.pide('archivo/enlaces', { ap: 'VGO', trabajo: 't-b4', de: 'presupuesto' })).estado).toBe(403);
    expect((await iago.pide('archivo/enlaces', { ap: 'VGO', trabajo: 'alb-1000', de: 'albaran' })).estado).toBe(403);
    expect((await oficina.pide('albaran/guardar', { ap: 'VGO', id: 'alb-1000', version: (await lee<{ version: number }>('albaranes/alb-1000')).version, titulo: 'x', fecha: hoy(), importe: 5 })).estado).toBe(403);
  });
});

describe('presupuestos', () => {
  it('aprobar pide el código; con él, avisa a quien ve importes y cambia el paso', async () => {
    expect((await cambia(jefe, 't-persiana', { que: 'aprobar' })).d.error).toBe('segundo');
    expect((await jefe.pide('segundo/confirmar', { codigo: codigoAhora() })).estado).toBe(200);
    await da('oficina', ['trabajar', 'planificar', 'importes']);
    expect((await cambia(oficina, 't-persiana', { que: 'aprobar' })).estado).toBe(403);
    expect((await cambia(jefe, 't-persiana', { que: 'aprobar' })).estado).toBe(200);
    expect((await lee<Trabajo>('trabajos/t-persiana')).presupuesto).toBe('interno');
    const a = (await getDocs(collection(oficina.db, 'personas/oficina/avisos'))).docs.map((d) => d.data());
    expect(a.some((x) => x.trabajo === 't-persiana' && x.tipo === 'presupuesto')).toBe(true);
    await expect(getDocs(collection(oficina.db, 'personas/jefe/avisos'))).rejects.toThrow();
  });
  it('dos personas a la vez: la segunda se entera', async () => {
    const version = (await lee<Importe>('importes/t-techo')).version, uno = (c: Cliente, venta: number) => c.pide('importe/cambiar', { ap: 'VGO', trabajo: 't-techo', version, accion: { que: 'cifras', coste: 100, venta } });
    expect((await Promise.all([uno(jefe, 200), uno(oficina, 300)])).map((x) => x.estado).sort()).toEqual([200, 409]);
  });
  it('un documento que no se ha subido, o es de otro trabajo, no entra', async () => {
    const d = (archivo: string): Accion => ({ que: 'documento', id: 'doc-nuevo', clase: 'oferta', archivo, nombre: 'x.pdf', tipo: 'application/pdf' });
    expect((await cambia(jefe, 't-techo', d('no-existe-1'))).estado).toBe(404);
  });
});

describe('certificación', () => {
  it('no se emite con cosas pendientes', async () => {
    const r = await jefe.pide('certificacion/emitir', { ap: 'VGO', mes: MES, version: (await cert()).version, total: 1 });
    expect(r.estado).toBe(409);
    expect(r.d.mensaje).toContain('2 cosas');
  });
  it('se emite con el total que se tenía delante, y solo una vez aunque se pulse dos', async () => {
    const g = Object.keys((await lee<Trabajo>('trabajos/t-b3')).materiales)[0]!;
    expect((await cambia(jefe, 't-b3', { que: 'precio', gasto: g, precio: 4520 })).estado).toBe(200);
    expect((await cambia(jefe, 't-b5', { que: 'mes', mes: mesMas(MES, 1), motivo: 'Sin aprobar' })).estado).toBe(200);
    const version = (await cert()).version, total = 500000 - 12000 + 24 * 115 + 4 * 3850 + 6 * 2475 + 2 * 4520 + 86400;
    const emite = (t: number, c = jefe) => c.pide('certificacion/emitir', { ap: 'VGO', mes: MES, version, total: t });
    expect((await emite(total, oficina)).estado).toBe(403);
    const mal = await emite(total + 1);
    expect([mal.estado, mal.d.error]).toEqual([409, 'conflicto']);
    expect((await Promise.all([emite(total), emite(total)])).map((x) => x.estado).sort()).toEqual([200, 409]);
    const c = await cert();
    expect(c.emision!.cuenta.totales.total).toBe(total);
    expect(c.emision!.cuenta.trabajos).toHaveLength(4);
    expect((await lee<Trabajo>('trabajos/t-b4')).certificado).toBe(MES);
    expect((await lee<Trabajo>('trabajos/t-b5')).porCobrar).toBe(true);
  });
  it('lo emitido no se mueve', async () => {
    const m = Object.keys((await lee<Trabajo>('trabajos/t-b1')).materiales)[0]!;
    expect((await jefe.op('VGO', 't-b1', 'gastar', { gasto: m, nombre: 'Fluxor', cantidad: 9 })).estado).toBe(409);
    expect((await cambia(jefe, 't-b1', { que: 'cifras', coste: 1, venta: 1 })).estado).toBe(409);
    expect((await jefe.pide('certificacion/guardar', { ap: 'VGO', mes: MES, version: (await cert()).version, cambio: { que: 'numero', valor: '9' } })).estado).toBe(409);
    const k = await lee<{ version: number; expediente: string; empresa: object; cliente: object }>('reservado/contrato');
    expect((await jefe.pide('contrato/guardar', { ap: 'VGO', version: k.version, expediente: k.expediente, empresa: k.empresa, cliente: k.cliente, fijo: { desde: MES, importe: 1 } })).estado).toBe(409);
    await jefe.pide('material/guardar', { ap: 'VGO', id: 'm-fluxor', nombre: 'Fluxor temporizado', precio: { desde: `${ANT}-01`, importe: 9999 } });
    expect((await cert(ANT)).emision!.cuenta.totales.total).toBe(500000 + 4 * 3850 + 6 * 2475 + 54890);
  });
  it('reabrir pide motivo, guarda lo que se emitió y suelta los trabajos', async () => {
    const total = (await cert()).emision!.cuenta.totales.total;
    expect((await jefe.pide('certificacion/reabrir', { ap: 'VGO', mes: MES, motivo: '' })).estado).toBe(400);
    expect((await jefe.pide('certificacion/reabrir', { ap: 'VGO', mes: MES, motivo: 'Falta una línea' })).estado).toBe(200);
    const c = await cert();
    expect(c.estado).toBe('borrador');
    expect(c.reaperturas[0]).toMatchObject({ total, motivo: 'Falta una línea', por: 'jefe' });
    expect((await base().db.collection(`${V}/certificaciones/${MES}/emisiones`).get()).docs[0]!.data().cuenta.totales.total).toBe(total);
    expect(await lee<Trabajo>('trabajos/t-b4')).toMatchObject({ porCobrar: true });
    expect((await lee<Trabajo>('trabajos/t-b4')).certificado).toBeUndefined();
  });
});

describe('albaranes', () => {
  it('códigos seguidos aunque se creen a la vez, baja y recuperación', async () => {
    const r = await Promise.all([0, 1, 2].map((i) => oficina.pide('albaran/guardar', { ap: 'VGO', id: `alb-n${i}`, version: 0, titulo: `A${i}`, fecha: hoy(), trabajos: ['t-b1', 'no-existe'] })));
    expect(r.map((x) => x.d.codigo).sort()).toEqual(['ALB-0004', 'ALB-0005', 'ALB-0006']);
    expect(Object.keys((await lee<{ trabajos: object }>('albaranes/alb-n0')).trabajos)).toEqual(['t-b1']);
    expect((await oficina.pide('albaran/baja', { ap: 'VGO', id: 'alb-n0' })).estado).toBe(200);
    expect((await lee<{ vivo: boolean }>('albaranes/alb-n0')).vivo).toBe(false);
    expect((await oficina.pide('albaran/baja', { ap: 'VGO', id: 'alb-n0', recuperar: true })).estado).toBe(200);
    expect((await iago.pide('albaran/guardar', { ap: 'VGO', id: 'alb-n9', version: 0, titulo: 'x', fecha: hoy() })).estado).toBe(403);
  });
});

describe('avisos', () => {
  const avisos = async (c: Cliente) => (await getDocs(collection(c.db, `personas/${c.uid}/avisos`))).docs.map((d) => ({ id: d.id, ...d.data() }) as { id: string; tipo: string; trabajo: string });
  it('mención y asignación llegan a quien toca, y nunca a quien lo hace', async () => {
    await iago.op('VGO', 't-luz', 'comentar', { comentario: 'com-av1', texto: '@Marta Souto mira esto', menciones: ['marta', 'iago', 'neus'] });
    expect((await avisos(marta)).filter((a) => a.trabajo === 't-luz').map((a) => a.tipo)).toEqual(['mencion']);
    expect((await avisos(iago)).filter((a) => a.tipo === 'mencion')).toEqual([]);
    await oficina.op('VGO', 't-luz', 'editar', { cambios: { tecnicos: { iago: '', marta: '' } }, antes: { tecnicos: { iago: 'Iago Pena' } } });
    expect((await avisos(marta)).some((a) => a.trabajo === 't-luz' && a.tipo === 'asignado')).toBe(true);
  });
  it('un aviso del técnico llega a la oficina; quien lo apaga no lo recibe', async () => {
    await jefe.pide('avisos/preferencias', { ap: 'VGO', sinAviso: ['nueva', 'inventado'] });
    expect((await lee<{ sinAviso: string[] }>('miembros/jefe')).sinAviso).toEqual(['nueva']);
    await marta.op('VGO', 't-aviso', 'crear', { modulo: 'incidencias', titulo: 'Fuga', descripcion: '', lugar: 'Aseo', zona: '', categoria: '', previsto: hoy(), hora: '', tecnicos: {} });
    expect((await avisos(oficina)).some((a) => a.tipo === 'nueva' && a.trabajo === 't-aviso')).toBe(true);
    expect((await avisos(jefe)).some((a) => a.trabajo === 't-aviso')).toBe(false);
  });
  it('se limpian solo los propios', async () => {
    const l = await avisos(marta);
    expect((await marta.pide('avisos/limpiar', { ids: l.map((a) => a.id) })).estado).toBe(200);
    expect(await avisos(marta)).toEqual([]);
  });
});

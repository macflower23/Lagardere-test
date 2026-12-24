import { getDocs, collection, doc, getDoc, orderBy, query, where } from 'firebase/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { borra, gente, trabajos } from '../../herramientas/semilla.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import api from '../../src/servidor/api.ts';
import { base } from '../../src/servidor/base.ts';
import { entra, JPG, type Cliente } from './ayuda.ts';

let iago: Cliente, marta: Cliente, oficina: Cliente, neus: Cliente;
beforeAll(async () => {
  await borra(); await gente(); await trabajos();
  [iago, marta, oficina, neus] = await Promise.all(['iago', 'marta', 'oficina', 'neus'].map(entra)) as [Cliente, Cliente, Cliente, Cliente];
});
const ver = async (id: string) => (await base().db.doc(`aeropuertos/VGO/trabajos/${id}`).get()).data() as Trabajo;
const cuantos = async (id: string) => (await base().db.collection('aeropuertos/VGO/historial').where('trabajo', '==', id).get()).size;

async function sube(c: Cliente, trabajo: string, archivo: string, bytes = JPG, tipo = 'image/jpeg') {
  const p = await c.pide('archivo/permiso', { ap: 'VGO', id: archivo, trabajo, modulo: 'incidencias', tipo, bytes: bytes.length });
  if (p.estado !== 200) return p.estado;
  const f = new FormData();
  for (const [k, v] of Object.entries(p.d.campos as Record<string, string>)) f.append(k, v);
  f.append('file', new Blob([bytes as BlobPart]));
  return (await api(new Request(`http://x${p.d.url}`, { method: 'POST', body: f }))).status;
}

describe('guardar', () => {
  it('diez personas a la vez: no se pierde ninguna', async () => {
    const antes = await cuantos('t-luz');
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? iago : marta).op('VGO', 't-luz', 'comentar', { comentario: `com-m${i}`, texto: `Mensaje ${i}` })));
    expect(r.map((x) => x.estado)).toEqual(Array(10).fill(200));
    expect(Object.keys((await ver('t-luz')).comentarios)).toHaveLength(10);
    expect(await cuantos('t-luz')).toBe(antes + 10);
  });
  it('el mismo envío dos veces cuenta una', async () => {
    const v = (await ver('t-puerta')).version, h = await cuantos('t-puerta');
    const una = () => iago.op('VGO', 't-puerta', 'comentar', { comentario: 'com-doble', texto: 'Una vez' }, 'op-doble-1');
    const r = await Promise.all([una(), una(), una()]);
    expect(r.every((x) => x.estado === 200)).toBe(true);
    expect((await ver('t-puerta')).version).toBe(v + 1);
    expect(await cuantos('t-puerta')).toBe(h + 1);
    expect((await marta.op('VGO', 't-puerta', 'comentar', { comentario: 'com-otra', texto: 'x' }, 'op-doble-1')).estado).toBe(400); // el identificador de otra persona no vale
  });
  it('números seguidos y sin repetir aunque se cree a la vez', async () => {
    const r = await Promise.all(Array.from({ length: 6 }, (_, i) => (i % 2 ? iago : oficina).op('VGO', `t-nuevo-${i}`, 'crear', { modulo: 'incidencias', titulo: `Aviso ${i}`, descripcion: '', lugar: '', zona: '', categoria: '', previsto: '2026-12-24', hora: '', tecnicos: {} })));
    const n = r.map((x) => Number(x.d.numero)).sort((a, b) => a - b);
    expect(new Set(n).size).toBe(6);
    expect(n[5]! - n[0]!).toBe(5);
  });
  it('el nombre del técnico lo pone el servidor, y solo si puede hacer el trabajo', async () => {
    const pon = (tecnicos: Record<string, string>) => oficina.op('VGO', 't-techo', 'editar', { cambios: { tecnicos }, antes: { tecnicos: {} } });
    expect((await pon({ neus: 'Neus' })).estado).toBe(400);
    expect((await pon({ visor: 'x' })).estado).toBe(400);
    expect((await pon({ iago: 'Nombre falso' })).estado).toBe(200);
    expect((await ver('t-techo')).tecnicos).toEqual({ iago: 'Iago Pena' });
  });
  it('si dos cambian lo mismo, el segundo ve los dos valores', async () => {
    const r = await oficina.op('VGO', 't-techo', 'editar', { cambios: { tecnicos: { marta: '' } }, antes: { tecnicos: {} } });
    expect(r.estado).toBe(409);
    expect(r.d.conflictos[0]).toMatchObject({ campo: 'tecnicos', actual: { iago: 'Iago Pena' }, por: 'Carmen Oficina' });
  });
  it('otro aeropuerto u otro módulo: denegado', async () => {
    expect((await neus.op('VGO', 't-luz', 'comentar', { comentario: 'com-n1', texto: 'x' })).estado).toBe(403);
    expect((await iago.op('IBZ', 't-zona12', 'completar', {})).estado).toBe(403);
    expect((await marta.op('VGO', 't-calor', 'responder', { bloque: 'b-temp', valor: 60, antes: null })).estado).toBe(403);
    expect((await iago.op('../x' as string, 't-luz', 'completar', {})).estado).toBe(400);
  });
  it('el técnico ve el historial del trabajo', async () => {
    const h = await getDocs(query(collection(iago.db, 'aeropuertos/VGO/historial'), where('trabajo', '==', 't-techo'), where('modulo', '==', 'incidencias'), where('reservado', '==', false), orderBy('en', 'desc')));
    expect(h.docs.map((d) => d.data().cambios[0].campo)).toEqual(['Técnico', 'Trabajo creado']);
    expect(h.docs[0]!.data().cambios[0]).toEqual({ campo: 'Técnico', antes: 'Sin asignar', despues: 'Iago Pena' });
  });
});
describe('fotos', () => {
  it('se sube, se une a su trabajo y se completa', async () => {
    const pon = (archivo: string, trabajo = 't-grifo', c = iago) => c.op('VGO', trabajo, 'foto', { foto: `f-${archivo}`, archivo, tipo: 'image/jpeg' });
    expect((await pon('ar-no-subida')).estado).toBe(404);
    expect(await sube(iago, 't-grifo', 'ar-grifo-1')).toBe(200);
    expect(await sube(iago, 't-grifo', 'ar-grifo-1')).toBe(200); // repetir la subida no molesta
    expect((await pon('ar-grifo-1', 't-luz')).estado).toBe(400); // la foto de un trabajo no acaba en otro
    expect((await pon('ar-grifo-1', 't-grifo', marta)).estado).toBe(400);
    expect((await pon('ar-grifo-1')).estado).toBe(200);
    expect((await iago.op('VGO', 't-grifo', 'completar', {})).estado).toBe(200);
    expect((await ver('t-grifo')).estado).toBe('completado');
  });
  it('solo se ve con permiso y con un enlace firmado que caduca', async () => {
    const e = (await marta.pide('archivo/enlaces', { ap: 'VGO', trabajo: 't-grifo' })).d.enlaces['ar-grifo-1'] as string;
    const ve = (u: string) => api(new Request(`http://x${u}`)).then((r) => r.status);
    expect(await ve(e)).toBe(200);
    expect(await ve('/api/archivo/local?clave=incidencias/VGO/ar-grifo-1&tipo=image/jpeg&exp=9999999999&firma=x')).toBe(403);
    expect(await ve(e.replace(/exp=\d+/, 'exp=9999999999'))).toBe(403);
    expect(await ve(e.replace('image%2Fjpeg', 'text%2Fhtml'))).toBe(403);
    expect((await neus.pide('archivo/enlaces', { ap: 'VGO', trabajo: 't-grifo' })).estado).toBe(403);
  });
  it('no cuela un archivo que no es una foto', async () => {
    expect(await sube(iago, 't-luz', 'ar-falsa', new TextEncoder().encode('<script>alert(1)</script>'))).toBe(400);
    expect(await sube(iago, 't-luz', 'ar-html-1', JPG, 'text/html')).toBe(400);
    expect(await sube(neus, 't-luz', 'ar-ajena')).toBe(403);
  });
});
it('las consultas de la app tienen permiso', async () => {
  const q = query(collection(iago.db, 'aeropuertos/VGO/trabajos'), where('modulo', '==', 'incidencias'), where('abierto', '==', true), where('previsto', '<=', '2030-01-01'));
  expect((await getDocs(q)).size).toBeGreaterThan(0);
  expect((await getDoc(doc(iago.db, 'aeropuertos/VGO'))).data()!.nombre).toBe('Vigo');
});

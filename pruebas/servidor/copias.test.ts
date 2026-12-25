import { rm } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { doc, getDoc } from 'firebase/firestore';
import { strFromU8, unzipSync } from 'fflate';
import { base } from '../../src/servidor/base.ts';
import { copia, copiasLocales, desempaqueta, empaqueta, leeTodo, reune } from '../../src/servidor/copias.ts';
import { identifica } from '../../src/servidor/sesion.ts';
import { PERMISOS } from '../../src/comun/permisos.ts';
import { copiaVieja } from '../../src/comun/tipos.ts';
import { restaura } from '../../herramientas/restaura.ts';
import { borra, gente, trabajos } from '../../herramientas/semilla.ts';
import { codigoAhora, entra, type Cliente } from './ayuda.ts';

let jefe: Cliente, neus: Cliente;
beforeAll(async () => { await rm(base().cfg.copias, { recursive: true, force: true }); await borra(); await gente(); await trabajos(); [jefe, neus] = await Promise.all([entra('jefe'), entra('neus')]); });
/** Recorre ficha a ficha, sin fiarse de la lista de colecciones que usa la copia. */
async function rutas(cs: FirebaseFirestore.CollectionReference[]): Promise<string[]> {
  return (await Promise.all(cs.map(async (c) => (await Promise.all((await c.get()).docs.map(async (d) => [d.ref.path, ...(await rutas(await d.ref.listCollections()))]))).flat()))).flat();
}
const foto = async () => new Map((await leeTodo(base().db)).filter(([r]) => r !== 'sistema/copias').map(([r, v]) => [r, JSON.stringify(v, Object.keys(v).sort())]));

describe('copias de seguridad', () => {
  it('no se deja ninguna colección', async () => expect((await leeTodo(base().db)).map(([r]) => r).sort()).toEqual((await rutas(await base().db.listCollections())).sort()), 60_000);
  it('la primera es completa; la segunda se apoya en ella y, juntas, lo tienen todo', async () => {
    const a = await copia();
    expect(a.completa).toBe(a.en);
    await new Promise((f) => setTimeout(f, 1100));
    const r = await neus.op('IBZ', 'tras-copia', 'crear', { modulo: 'limpieza', titulo: 'Después de la copia', descripcion: '', lugar: 'Puesto 4', zona: '', categoria: 'Limpieza', previsto: '2026-12-24', hora: '', tecnicos: {}, labor: 'aviso' } as never);
    expect(r.d.mensaje ?? '').toBe('');
    const b = await copia(), hay = await foto();
    expect(b.completa).toBe(a.en);
    const { nombre, filas } = await reune(copiasLocales(base().cfg.copias), base().cfg.clave);
    expect(nombre).toMatch(/^diaria/);
    expect(new Set(filas.map(([r]) => r))).toEqual(new Set(hay.keys()));
  });
  it('ensayo de restauración: vuelve exactamente lo mismo', async () => {
    const antes = await foto(), { filas } = await reune(copiasLocales(base().cfg.copias), base().cfg.clave);
    expect(await restaura(filas)).toBe(filas.length);
    expect(await foto()).toEqual(antes);
  });
  it('lo que se pide para entrar y sigue sin aprobar no va en ninguna copia', async () => {
    const { db } = base(), p = ['solicitudes/x', 'secretos/sol-x'];
    for (const r of p) await db.doc(r).set({ sal: 'a', pin: 'b', nombre: 'Sin aprobar' });
    const l = (await leeTodo(db)).map(([r]) => r);
    for (const r of p) { expect(l).not.toContain(r); await db.doc(r).delete(); }
    expect(l.some((r) => r.startsWith('secretos/'))).toBe(true);
  });
  it('va cifrada: sin la clave, o tocada, no se abre', () => {
    const b = empaqueta([['a/b', { x: 'Secreto' }]], 'clave-buena');
    expect(Buffer.from(b).toString('latin1')).not.toContain('Secreto');
    expect(() => desempaqueta(b, 'otra')).toThrow();
    b[20]! ^= 1;
    expect(() => desempaqueta(b, 'clave-buena')).toThrow();
  });
  it('solo el jefe de proyecto: ni con todos los permisos ni con su mismo perfil se llega a ellas', async () => {
    const { db } = base(), ofi = await entra('oficina'), m = db.doc('aeropuertos/VGO/miembros/oficina'), antes = (await m.get()).data()!;
    await m.update({ perfil: 'jefe', permisos: [...PERMISOS] });
    await db.doc(`sesiones/${(await identifica(new Request('http://x', { headers: { authorization: `Bearer ${await ofi.token()}` } }))).id}`).set({ hasta: Date.now() + 600_000 });
    // Lo demás de dar permisos sigue siendo suyo.
    expect((await ofi.pide('persona/lista', { ap: 'VGO' })).estado).toBe(200);
    for (const q of ['copias/lista', 'copias/ahora', 'copias/descargar']) { const r = await ofi.pide(q, { ap: 'VGO' }); expect([q, r.estado, r.d.error, r.d.zip]).toEqual([q, 403, 'permiso', undefined]); }
    await m.set(antes);
  });
  it('y con su código', async () => {
    for (const q of ['copias/lista', 'copias/ahora', 'copias/descargar']) expect((await neus.pide(q, { ap: 'IBZ' })).estado).toBe(403);
    expect((await jefe.pide('copias/descargar', { ap: 'IBZ' })).d.error).toBe('segundo');
    await jefe.pide('segundo/confirmar', { codigo: codigoAhora() });
    const r = await jefe.pide('copias/descargar', { ap: 'IBZ' }), z = unzipSync(new Uint8Array(Buffer.from(r.d.zip, 'base64')));
    expect(Object.keys(z)).toContain('aeropuertos_IBZ_trabajos.json');
    expect(Object.keys(z).some((k) => /^(secretos|sesiones|dispositivos|invitaciones|intentos)/.test(k))).toBe(false);
    expect(strFromU8(z['aeropuertos_IBZ_trabajos.json']!)).toContain('Después de la copia');
    expect((await neus.pide('uso/ahora', { ap: 'IBZ' })).estado).toBe(403);
    // En local no hay nada que medir: se dice, y no pasa por un 0 %.
    expect((await jefe.pide('uso/ahora', { ap: 'IBZ' })).d.medidas.map((m: { mal: string }) => !!m.mal)).toEqual([true, true, true]);
    expect((await jefe.pide('copias/ahora', { ap: 'IBZ' })).estado).toBe(200);
    expect((await jefe.pide('copias/lista', { ap: 'IBZ' })).d.copias.length).toBeGreaterThan(2);
  });
  it('la app sabe cuándo fue la última, y avisa pasadas 26 horas', async () => {
    const c = (await getDoc(doc(neus.db, 'sistema/copias'))).data() as never;
    expect(copiaVieja(c, Date.now())).toBe(false);
    expect(copiaVieja(c, Date.now() + 27 * 3_600_000)).toBe(true);
    expect(copiaVieja(null, Date.now())).toBe(true);
  });
  it('si falla, queda dicho y la última buena se conserva', async () => {
    const mala = { ...copiasLocales(base().cfg.copias), pon: async () => { throw new Error('sin sitio'); } };
    await expect(copia(mala)).rejects.toThrow('sin sitio');
    const c = (await base().db.doc('sistema/copias').get()).data()!;
    expect(c.mal).toBeTruthy(); expect(c.en).toBeTruthy();
  });
});

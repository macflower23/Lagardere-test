import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { borra, gente } from '../../herramientas/semilla.ts';
import api from '../../src/servidor/api.ts';
import { base } from '../../src/servidor/base.ts';
import { permitida } from '../../src/servidor/carga.ts';
import { huella } from '../../src/servidor/claves.ts';
import { autoriza, solicita } from '../../src/servidor/solicitudes.ts';

const CLAVE = 'clave-de-carga-inventada-0123456789';
const pide = async (d: object, clave = CLAVE) => { const r = await api(new Request('http://x/api/carga', { method: 'POST', body: JSON.stringify(d), headers: { 'x-clave-carga': clave } })); return { estado: r.status, d: await r.json() }; };
beforeAll(async () => { await borra(); await gente(); process.env.CLAVE_CARGA = huella(CLAVE); });
afterAll(() => { delete process.env.CLAVE_CARGA; });

describe('la puerta de carga', () => {
  it('sin la clave, con otra o sin ponerla en el sitio, no existe', async () => {
    const r = (c: string) => new Request('http://x', { headers: { 'x-clave-carga': c } }), H = huella(CLAVE);
    expect((await pide({ que: 'cuenta', c: 'aeropuertos/VGO/trabajos' }, 'otra')).estado).not.toBe(200);
    expect(permitida(r(CLAVE), {})).toBe(false);
    expect(permitida(r(CLAVE), { CLAVE_CARGA: `${H.toUpperCase()}\n` })).toBe(true);
    // Con la huella, que es lo que hay en el sitio, no se entra.
    for (const c of ['otra', H, '']) expect(() => permitida(r(c), { CLAVE_CARGA: H })).toThrow('no coincide');
    expect(permitida(r(''), { CLAVE_CARGA: '' })).toBe(false);
    expect(permitida(r(CLAVE), { CLAVE_CARGA: CLAVE })).toBe(false);
  });
  it('no deja tocar permisos ni cuentas, ni leer lo reservado', async () => {
    for (const r of ['aeropuertos/VGO/miembros/iago', 'personas/iago', 'secretos/iago', 'aeropuertos/VGO/miembros', '../x']) expect((await pide({ que: 'fichas', l: [[r, { perfil: 'jefe' }]] })).estado).toBe(400);
    for (const c of ['secretos', 'personas', 'aeropuertos/VGO/importes', 'aeropuertos/VGO/reservado']) expect((await pide({ que: 'lee', c })).estado).toBe(400);
  });
  it('vacía los datos de un aeropuerto y deja a las personas', async () => {
    expect((await pide({ que: 'fichas', l: [['aeropuertos/VGO/tipos/tp-uno', { a: 1 }], ['aeropuertos/VGO/tipos/tp-uno/versiones/1', { a: 1 }], ['aeropuertos/IBZ/zonas/z-001', { a: 1 }]] })).d).toEqual({ puestas: 3 });
    while ((await pide({ que: 'vacia', ap: 'VGO' })).d.quedan);
    const { db } = base(), hay = async (r: string) => (await db.doc(r).get()).exists;
    expect([await hay('aeropuertos/VGO/tipos/tp-uno'), await hay('aeropuertos/VGO/tipos/tp-uno/versiones/1'), await hay('aeropuertos/IBZ/zonas/z-001'), await hay('aeropuertos/VGO/miembros/iago')]).toEqual([false, false, true, true]);
  });
  it('no cambia los permisos de quien ya está', async () => {
    const antes = (await base().db.doc('aeropuertos/VGO/miembros/iago').get()).data();
    await pide({ que: 'persona', p: { uid: 'iago', nombre: 'Iago', correo: 'iago@ejemplo.test', aps: ['VGO'], perfil: 'jefe' } });
    expect((await base().db.doc('aeropuertos/VGO/miembros/iago').get()).data()).toEqual(antes);
  });
  it('en la definitiva no borra ni pisa nada cuando ya ha entrado alguien del equipo', async () => {
    const { db, cfg } = base(), antes = cfg.entorno, r = 'aeropuertos/IBZ/zonas/z-001', i = db.doc('invitaciones/prueba');
    await pide({ que: 'fichas', l: [[r, { a: 1 }]] });
    try {
      cfg.entorno = 'produccion';
      await i.set({ uid: 'jefe', usada: true });
      expect((await pide({ que: 'fichas', l: [[r, { a: 2 }]] })).estado).toBe(200);
      await i.set({ uid: 'iago', usada: true });
      for (const d of [{ que: 'vacia', ap: 'IBZ' }, { que: 'fichas', l: [[r, { a: 3 }]] }, { que: 'vacia', ap: 'IBZ', confirma: 'otro' }]) expect((await pide(d)).estado).not.toBe(200);
      expect((await db.doc(r).get()).data()).toEqual({ a: 2 });
      expect((await pide({ que: 'fichas', l: [[r, { a: 4 }]], confirma: cfg.proyecto })).estado).toBe(200);
    } finally { cfg.entorno = antes; await i.delete(); }
  });
  it('en la definitiva, lo mismo en cuanto se aprueba un acceso; pedirlo no basta', async () => {
    const { cfg } = base(), antes = cfg.entorno, sol = await solicita({ nombre: 'Iago Pena', pin: '805317' }) as { id: string };
    try {
      cfg.entorno = 'produccion';
      expect((await pide({ que: 'vacia', ap: 'VGO' })).estado).toBe(200); // si no, cualquiera podría parar la carga
      await autoriza(sol.id, 'iago');
      expect((await pide({ que: 'vacia', ap: 'VGO' })).estado).not.toBe(200);
    } finally { cfg.entorno = antes; await base().db.doc('invitaciones/acceso-iago').delete(); }
  });
  it('una vez cerrada, no se abre ni con la clave', async () => {
    expect((await pide({ que: 'cierra' })).estado).toBe(200);
    for (const d of [{ que: 'vacia', ap: 'IBZ' }, { que: 'fichas', l: [], confirma: base().cfg.proyecto }, { que: 'cuenta', c: 'aeropuertos/VGO/trabajos' }]) expect((await pide(d)).estado).not.toBe(200);
    await base().db.doc('sistema/carga').delete();
  });
});

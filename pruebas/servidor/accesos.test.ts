import { signInWithEmailAndPassword, getAuth } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { borra, CLAVE, DISPOSITIVO, gente, PIN, trabajos } from '../../herramientas/semilla.ts';
import { base } from '../../src/servidor/base.ts';
import { codigoAhora, entra, pide, type Cliente } from './ayuda.ts';

let iago: Cliente, marta: Cliente, neus: Cliente, oficina: Cliente, visor: Cliente, jefe: Cliente;
beforeAll(async () => {
  await borra(); await gente(); await trabajos();
  await base().db.doc('aeropuertos/VGO/importes/t-persiana').set({ venta: 38720 });
  await base().db.doc('aeropuertos/VGO/historial/op-reservado').set({ trabajo: 't-persiana', modulo: 'incidencias', reservado: true, en: '2026-01-01' });
  [iago, marta, neus, oficina, visor, jefe] = await Promise.all(['iago', 'marta', 'neus', 'oficina', 'visor', 'jefe'].map(entra)) as [Cliente, Cliente, Cliente, Cliente, Cliente, Cliente];
});
const lee = (c: Cliente, ruta: string) => getDoc(doc(c.db, ruta)).then((d) => (d.exists() ? 'si' : 'vacio'), () => 'no');
const lista = (c: Cliente, ap: string, modulo: string) => getDocs(query(collection(c.db, `aeropuertos/${ap}/trabajos`), where('modulo', '==', modulo))).then((d) => d.size, () => 'no');

describe('lo que se puede leer', () => {
  it('cada cual, su aeropuerto y sus módulos', async () => {
    expect(await lista(iago, 'VGO', 'incidencias')).toBeGreaterThan(3);
    expect(await lista(iago, 'VGO', 'preventivos')).toBeGreaterThan(3);
    expect(await lista(iago, 'IBZ', 'vegetacion')).toBe('no');
    expect(await lista(marta, 'VGO', 'preventivos')).toBe('no');
    expect(await lista(marta, 'IBZ', 'vegetacion')).toBeGreaterThan(0);
    expect(await lista(marta, 'IBZ', 'limpieza')).toBe('no');
    expect(await lista(neus, 'VGO', 'incidencias')).toBe('no');
    expect(await lista(visor, 'VGO', 'incidencias')).toBeGreaterThan(3);
    expect(await getDocs(collection(iago.db, 'aeropuertos/VGO/trabajos')).then(() => 'si', () => 'no')).toBe('no'); // todo de golpe, tampoco
  });
  it('los importes, solo quien los tiene concedidos', async () => {
    for (const c of [iago, marta, neus, oficina, visor]) expect(await lee(c, 'aeropuertos/VGO/importes/t-persiana'), c.uid).toBe('no');
    expect(await lee(jefe, 'aeropuertos/VGO/importes/t-persiana')).toBe('si');
    expect(await lee(oficina, 'aeropuertos/VGO/historial/op-reservado')).toBe('no');
    expect(await lee(jefe, 'aeropuertos/VGO/historial/op-reservado')).toBe('si');
    expect(await lee(oficina, 'aeropuertos/VGO/historial/op-t-grifo-0')).toBe('si');
  });
  it('claves, invitaciones, móviles y registros no los lee nadie', async () => {
    for (const r of ['secretos/iago', 'secretos/jefe', `dispositivos/${DISPOSITIVO.id}`, 'invitaciones/x', 'intentos/x', 'sesiones/x', 'solicitudes/x', 'aeropuertos/VGO/privado/contadores', 'aeropuertos/VGO/registro/x', 'aeropuertos/VGO/archivos/x', 'personas/marta', 'otra/cosa'])
      for (const c of [iago, jefe]) expect(await lee(c, r), `${c.uid} ${r}`).toBe('no');
    expect(await lee(iago, 'personas/iago')).toBe('si');
  });
  it('sin sesión, nada', async () => {
    const { entrada } = await import('./sinsesion.ts');
    for (const r of ['aeropuertos/VGO', 'aeropuertos/VGO/trabajos/t-grifo', 'personas/iago', 'aeropuertos/VGO/miembros/iago']) expect(await getDoc(doc(entrada(), r)).then(() => 'si', () => 'no'), r).toBe('no');
  });
});
describe('desde el navegador no escribe nadie, ni el jefe', () => {
  it('ni trabajos, ni permisos, ni historial', async () => {
    for (const c of [iago, oficina, jefe]) {
      const no = (p: Promise<unknown>) => p.then(() => 'si', () => 'no');
      expect(await no(updateDoc(doc(c.db, 'aeropuertos/VGO/trabajos/t-grifo'), { titulo: 'x' }))).toBe('no');
      expect(await no(updateDoc(doc(c.db, `aeropuertos/VGO/miembros/${c.uid}`), { permisos: ['importes'] }))).toBe('no');
      expect(await no(setDoc(doc(c.db, 'aeropuertos/VGO/historial/x'), { a: 1 }))).toBe('no');
      expect(await no(setDoc(doc(c.db, `aeropuertos/IBZ/miembros/${c.uid}`), { activo: true }))).toBe('no');
    }
  });
});
describe('entrar', () => {
  const E = (c: object) => pide('entrar', { uid: 'iago', pin: PIN, dispositivo: DISPOSITIVO, ...c });
  it('hace falta un móvil autorizado, aunque el PIN sea bueno', async () => {
    expect((await E({ dispositivo: { id: 'otro-movil', secreto: 'x' } })).estado).toBe(403);
    expect((await E({ dispositivo: { ...DISPOSITIVO, secreto: 'x' } })).estado).toBe(403);
    expect((await E({ uid: 'jefe' })).estado).toBe(403);
    expect((await E({ uid: '../jefe' })).estado).toBe(401);
    expect((await E({})).d.token).toBeTruthy();
  });
  it('a los cinco fallos hay que esperar, y no bloquea a los demás', async () => {
    for (let i = 0; i < 5; i++) expect((await E({ pin: '111222' })).estado).toBe(401);
    const r = await E({});
    expect(r.estado).toBe(429);
    expect(r.d.segundos).toBeGreaterThan(200);
    expect((await E({ uid: 'neus' })).estado).toBe(200);
  });
  it('sin sesión o con una falsa, la API no responde', async () => {
    expect((await pide('operacion', { op: {} })).estado).toBe(401);
    expect((await pide('operacion', { op: {} }, 'inventado')).estado).toBe(401);
    for (const q of ['constructor', '__proto__', 'nada', '../entrar']) expect((await pide(q, {})).estado, q).toBe(404);
  });
});
describe('personas y permisos', () => {
  const alta = (c: object = {}) => ({ ap: 'VGO', miembro: { nombre: 'Uxía Rey', perfil: 'tecnico', modulos: ['incidencias'], permisos: ['trabajar'] }, ...c });
  it('solo quien da permisos, y confirmando el segundo paso', async () => {
    for (const c of [iago, oficina, visor]) for (const q of ['persona/lista', 'persona/guardar', 'persona/invitar', 'persona/baja']) expect((await c.pide(q, alta({ uid: 'marta' }))).d.error, `${c.uid} ${q}`).toBe('permiso');
    expect((await jefe.pide('persona/lista', { ap: 'VGO' })).d.error).toBe('segundo');
    expect((await jefe.pide('segundo/confirmar', { codigo: '000000' })).estado).toBe(400);
    const c = codigoAhora();
    expect((await jefe.pide('segundo/confirmar', { codigo: c })).estado).toBe(200);
    expect((await jefe.pide('segundo/confirmar', { codigo: c })).estado).toBe(400); // el mismo código no vale dos veces
    expect((await jefe.pide('persona/lista', { ap: 'VGO' })).d.personas).toHaveLength(5);
  });
  it('alta con invitación de un solo uso, entrada, y baja que corta al momento', async () => {
    const a = await jefe.pide('persona/guardar', alta()), uid = a.d.uid, codigo = a.d.invitacion;
    expect((await pide('invitacion/ver', { codigo })).d).toMatchObject({ nombre: 'Uxía Rey', acceso: 'pin' });
    expect((await pide('invitacion/aceptar', { codigo, pin: '123456' })).estado).toBe(400);
    const r = await pide('invitacion/aceptar', { codigo, pin: '805317' });
    expect(r.d.token).toBeTruthy();
    expect((await pide('invitacion/aceptar', { codigo, pin: '805317' })).estado).toBe(404);
    expect((await pide('entrar', { uid, pin: '805317', dispositivo: r.d.dispositivo })).estado).toBe(200);
    expect((await pide('entrar', { uid: 'iago', pin: PIN, dispositivo: r.d.dispositivo })).estado).toBe(403);

    const { conFicha } = await import('./sinsesion.ts'), u = await conFicha(r.d.token);
    expect((await pide('operacion', { op: { id: 'op-uxia-1', ap: 'VGO', trabajo: 't-luz', tipo: 'comentar', datos: { comentario: 'com-u1', texto: 'Voy' }, momento: new Date().toISOString() } }, u.token)).estado).toBe(200);
    expect((await jefe.pide('persona/baja', { ap: 'VGO', uid })).d.cuentaCerrada).toBe(true);
    // La sesión sigue abierta en su móvil, pero ya no sirve para nada.
    expect((await pide('operacion', { op: { id: 'op-uxia-2', ap: 'VGO', trabajo: 't-luz', tipo: 'comentar', datos: { comentario: 'com-u2', texto: 'Voy' }, momento: new Date().toISOString() } }, u.token)).estado).toBeOneOf([401, 403]);
    expect(await getDoc(doc(u.db, 'aeropuertos/VGO/trabajos/t-luz')).then(() => 'si', () => 'no')).toBe('no');
    expect((await pide('entrar', { uid, pin: '805317', dispositivo: r.d.dispositivo })).estado).toBe(403);
  });
  it('nadie se da permisos a sí mismo ni reparte los de otro aeropuerto', async () => {
    expect((await jefe.pide('persona/guardar', { ...alta(), uid: 'jefe' })).d.error).toBe('permiso');
    expect((await jefe.pide('persona/baja', { ap: 'VGO', uid: 'jefe' })).d.error).toBe('permiso');
    expect((await jefe.pide('persona/guardar', { ...alta(), uid: 'neus' })).d.error).toBe('noexiste');
    expect((await jefe.pide('persona/guardar', alta({ miembro: { nombre: 'X', perfil: 'tecnico', modulos: ['vegetacion'], permisos: [] } }))).d.error).toBe('datos');
    expect((await jefe.pide('persona/guardar', alta({ miembro: { nombre: 'X', perfil: 'oficina', modulos: ['incidencias'], permisos: ['aprobar'] }, correo: 'x@ejemplo.test' }))).d.error).toBe('datos');
  });
  it('la baja en un aeropuerto no quita el otro', async () => {
    expect((await jefe.pide('persona/baja', { ap: 'VGO', uid: 'marta' })).d.cuentaCerrada).toBe(false);
    expect(await lista(marta, 'VGO', 'incidencias')).toBe('no');
    expect(await lista(marta, 'IBZ', 'vegetacion')).toBeGreaterThan(0);
  });
  it('oficina elige contraseña con la invitación', async () => {
    const a = await jefe.pide('persona/guardar', { ap: 'VGO', correo: 'Nueva@Ejemplo.test', miembro: { nombre: 'Nueva', perfil: 'oficina', modulos: ['incidencias'], permisos: ['trabajar', 'planificar'] } });
    expect((await pide('invitacion/aceptar', { codigo: a.d.invitacion, clave: 'corta' })).estado).toBe(400);
    expect((await pide('invitacion/aceptar', { codigo: a.d.invitacion, clave: 'larga-de-verdad' })).d.acceso).toBe('correo');
    await signInWithEmailAndPassword(getAuth(visor.app), 'nueva@ejemplo.test', 'larga-de-verdad');
    await signInWithEmailAndPassword(getAuth(visor.app), 'visor@ejemplo.test', CLAVE);
  });
  it('pedir acceso no abre sesión ni admite cualquier cosa', async () => {
    expect((await pide('solicitud', { nombre: 'Eva', correo: 'eva@ejemplo.test' })).d).toEqual({ hecho: true });
    for (const c of [{ nombre: 'x'.repeat(99), correo: 'a@b.es' }, { nombre: 'Eva', correo: 'no' }, { nombre: { a: 1 } }, {}]) expect((await pide('solicitud', c)).estado).toBe(400);
    expect((await pide('solicitud', { nombre: 'x', correo: 'a@b.es', mas: 'x'.repeat(300_000) })).estado).toBe(400);
    expect((await jefe.pide('persona/lista', { ap: 'VGO' })).d.solicitudes).toHaveLength(1);
  });
});

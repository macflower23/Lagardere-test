import { EmailAuthProvider, getAuth, linkWithCredential, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { borra, CLAVE, DISPOSITIVO, gente, PIN, trabajos } from '../../herramientas/semilla.ts';
import { huella } from '../../src/servidor/claves.ts';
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
    for (const c of [iago, oficina, visor]) for (const q of ['persona/lista', 'persona/guardar', 'persona/movil', 'solicitud/descartar', 'persona/baja']) expect((await c.pide(q, alta({ uid: 'marta' }))).d.error, `${c.uid} ${q}`).toBe('permiso');
    expect((await jefe.pide('persona/lista', { ap: 'VGO' })).d.error).toBe('segundo');
    expect((await jefe.pide('segundo/confirmar', { codigo: '000000' })).estado).toBe(400);
    const c = codigoAhora();
    expect((await jefe.pide('segundo/confirmar', { codigo: c })).estado).toBe(200);
    expect((await jefe.pide('segundo/confirmar', { codigo: c })).estado).toBe(400); // el mismo código no vale dos veces
    expect((await jefe.pide('persona/lista', { ap: 'VGO' })).d.personas).toHaveLength(5);
  });
  it('el técnico pide acceso desde su móvil, la oficina lo aprueba, entra, y la baja corta al momento', async () => {
    expect((await pide('solicitud', { nombre: 'Uxía Rey', pin: '123456' })).estado).toBe(400);
    const sol = (await pide('solicitud', { nombre: 'Uxía Rey', pin: '805317' })).d, dispositivo = sol.dispositivo, mira = async (x: object = {}) => (await pide('solicitud/estado', { id: sol.id, dispositivo, ...x })).d;
    expect(sol.codigo).toMatch(/^\d{4}$/);
    // Mientras espera, ni entra ni cuenta nada a quien no trae su llave.
    expect((await pide('entrar', { uid: 'iago', pin: PIN, dispositivo })).estado).toBe(403);
    expect(await mira()).toEqual({ estado: 'espera' });
    expect(await mira({ dispositivo: { ...dispositivo, secreto: 'x' } })).toEqual({ estado: 'no' });
    // A la oficina le llega el nombre y el código, y nada del PIN ni de la llave.
    const vista = (await jefe.pide('persona/lista', { ap: 'VGO' })).d.solicitudes;
    expect(vista).toEqual([{ id: sol.id, nombre: 'Uxía Rey', en: expect.any(String), codigo: sol.codigo }]);
    expect(Object.keys((await base().db.doc(`solicitudes/${sol.id}`).get()).data()!).sort()).toEqual(['codigo', 'dispositivo', 'en', 'nombre']);
    expect((await jefe.pide('persona/guardar', alta({ solicitud: sol.id, codigo: sol.codigo, correo: 'u@ejemplo.test' }))).estado).toBe(400);
    expect((await jefe.pide('persona/guardar', { ...alta({ solicitud: sol.id, codigo: sol.codigo }), uid: 'iago' })).estado).toBe(400);

    const a = await jefe.pide('persona/guardar', alta({ solicitud: sol.id, codigo: sol.codigo })), uid = a.d.uid;
    expect(a.d).toEqual({ uid });
    expect(await mira()).toEqual({ estado: 'dada', uid, nombre: 'Uxía Rey', donde: 'Vigo' });
    expect((await jefe.pide('persona/guardar', alta({ solicitud: sol.id, codigo: sol.codigo }))).estado).toBe(404); // vale una vez
    expect((await base().db.doc(`secretos/sol-${sol.id}`).get()).exists).toBe(false);
    const r = await pide('entrar', { uid, pin: '805317', dispositivo });
    expect(r.d.token).toBeTruthy();
    expect((await pide('entrar', { uid: 'iago', pin: PIN, dispositivo })).estado).toBe(403);

    const { conFicha } = await import('./sinsesion.ts'), u = await conFicha(r.d.token);
    expect((await pide('operacion', { op: { id: 'op-uxia-1', ap: 'VGO', trabajo: 't-luz', tipo: 'comentar', datos: { comentario: 'com-u1', texto: 'Voy' }, momento: new Date().toISOString() } }, u.token)).estado).toBe(200);
    expect((await jefe.pide('persona/baja', { ap: 'VGO', uid })).d.cuentaCerrada).toBe(true);
    // La sesión sigue abierta en su móvil, pero ya no sirve para nada.
    expect((await pide('operacion', { op: { id: 'op-uxia-2', ap: 'VGO', trabajo: 't-luz', tipo: 'comentar', datos: { comentario: 'com-u2', texto: 'Voy' }, momento: new Date().toISOString() } }, u.token)).estado).toBeOneOf([401, 403]);
    expect(await getDoc(doc(u.db, 'aeropuertos/VGO/trabajos/t-luz')).then(() => 'si', () => 'no')).toBe('no');
    expect((await pide('entrar', { uid, pin: '805317', dispositivo })).estado).toBe(403);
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
  it('móvil nuevo o PIN olvidado: se aprueba para quien ya está, sin tocar sus permisos', async () => {
    const antes = (await base().db.doc('aeropuertos/IBZ/miembros/neus').get()).data(), sol = (await pide('solicitud', { nombre: 'Neus', pin: '730915' })).d, dispositivo = sol.dispositivo;
    expect((await jefe.pide('persona/movil', { ap: 'VGO', uid: 'neus', solicitud: sol.id, codigo: sol.codigo })).estado).toBe(404); // no es de Vigo
    expect((await jefe.pide('persona/movil', { ap: 'VGO', uid: 'oficina', solicitud: sol.id, codigo: sol.codigo })).estado).toBe(409); // entra con correo
    expect((await jefe.pide('persona/movil', { ap: 'IBZ', uid: 'neus', solicitud: 'x' })).estado).toBe(400);
    expect((await jefe.pide('persona/movil', { ap: 'IBZ', uid: 'neus', solicitud: sol.id, codigo: sol.codigo })).estado).toBe(200);
    expect((await pide('entrar', { uid: 'neus', pin: '730915', dispositivo })).estado).toBe(200);
    expect((await pide('entrar', { uid: 'neus', pin: PIN, dispositivo })).estado).toBe(401);
    expect((await base().db.doc('aeropuertos/IBZ/miembros/neus').get()).data()).toEqual(antes);
    // Otra persona en el mismo móvil: se suma, y la llave es la misma.
    const otra = (await pide('solicitud', { nombre: 'Iago', pin: '730916', dispositivo })).d;
    expect(otra.dispositivo).toEqual(dispositivo);
    expect((await jefe.pide('persona/movil', { ap: 'VGO', uid: 'iago', solicitud: otra.id, codigo: otra.codigo })).estado).toBe(200);
    for (const [uid, pin] of [['neus', '730915'], ['iago', '730916']]) expect((await pide('entrar', { uid, pin, dispositivo })).estado, uid).toBe(200);
  });
  it('un técnico que ya entra en otro aeropuerto no sale como persona nueva', async () => {
    const db = base().db, sol = (await pide('solicitud', { nombre: 'Neus', pin: '730917' })).d, da = (c: object = {}) => jefe.pide('persona/guardar', { ...alta({ solicitud: sol.id, codigo: sol.codigo }), uid: 'neus', ...c });
    const otros = async () => (await jefe.pide('persona/lista', { ap: 'VGO' })).d.otros;
    expect((await otros()).find((x: { uid: string }) => x.uid === 'neus')).toEqual({ uid: 'neus', nombre: 'Neus Ferrer', ap: 'IBZ' });
    // Quien no da permisos en el otro no lo ve ni puede tocarlo: le cambiaría el PIN allí.
    const pr = db.doc('personas/jefe'), mr = db.doc('aeropuertos/IBZ/miembros/jefe'), p = (await pr.get()).data()!, m = (await mr.get()).data()!;
    await pr.update({ direccion: false }); await mr.update({ permisos: ['trabajar'] });
    expect(await otros()).toEqual([]);
    expect((await da()).estado).toBe(400);
    await pr.set(p); await mr.set(m);
    // Entra también aquí: la misma persona, con su nombre de siempre y sin tocar lo del otro aeropuerto.
    const antes = (await db.doc('aeropuertos/IBZ/miembros/neus').get()).data(), nombre = (await db.doc('personas/neus').get()).data()!.nombre;
    expect((await da({ codigo: '0' })).estado).toBe(409);
    expect((await da({ miembro: { nombre: 'Otro nombre', perfil: 'tecnico', modulos: ['incidencias'], permisos: ['trabajar'] } })).d).toEqual({ uid: 'neus' });
    expect((await db.doc('personas/neus').get()).data()).toMatchObject({ nombre, aeropuertos: ['IBZ', 'VGO'] });
    expect((await db.doc('aeropuertos/VGO/miembros/neus').get()).data()).toMatchObject({ nombre, activo: true, modulos: ['incidencias'] });
    expect((await db.doc('aeropuertos/IBZ/miembros/neus').get()).data()).toEqual(antes);
    expect((await pide('entrar', { uid: 'neus', pin: '730917', dispositivo: sol.dispositivo })).estado).toBe(200);
    expect((await jefe.pide('persona/baja', { ap: 'VGO', uid: 'neus' })).d.cuentaCerrada).toBe(false);
  });
  it('descartar la de un móvil no deja nada, y el móvil se entera', async () => {
    const sol = (await pide('solicitud', { nombre: 'Nadie', pin: '730915' })).d;
    expect((await jefe.pide('solicitud/descartar', { ap: 'VGO', id: sol.id })).estado).toBe(200);
    expect((await pide('solicitud/estado', { id: sol.id, dispositivo: sol.dispositivo })).d).toEqual({ estado: 'no' });
    for (const r of [`solicitudes/${sol.id}`, `secretos/sol-${sol.id}`, `dispositivos/${sol.dispositivo.id}`]) expect((await base().db.doc(r).get()).exists, r).toBe(false);
  });
  it('la oficina pide acceso con su contraseña y entra con ella cuando se aprueba', async () => {
    const m = { nombre: 'Nueva', perfil: 'oficina', modulos: ['incidencias'], permisos: ['trabajar', 'planificar'] }, correo = 'nueva@ejemplo.test';
    expect((await pide('solicitud', { nombre: 'Nueva', correo, clave: 'corta' })).estado).toBe(400);
    expect((await pide('solicitud', { nombre: 'Nueva', correo: 'Nueva@Ejemplo.test', clave: 'larga-de-verdad' })).d).toEqual({ hecho: true });
    // Pedir no da nada: puede abrir su cuenta, pero no ve ningún aeropuerto.
    const c = getAuth(visor.app);
    await signInWithEmailAndPassword(c, correo, 'larga-de-verdad');
    expect(await lista(visor, 'VGO', 'incidencias')).toBe('no');
    expect((await pide('operacion', { op: { id: 'op-n-1', ap: 'VGO', trabajo: 't-luz', tipo: 'comentar', datos: { comentario: 'com-n1', texto: 'Voy' }, momento: new Date().toISOString() } }, await c.currentUser!.getIdToken())).estado).toBe(403);
    const s = (await jefe.pide('persona/lista', { ap: 'VGO' })).d.solicitudes.find((x: { correo: string }) => x.correo === correo);
    expect(s).toMatchObject({ nombre: 'Nueva', confirmado: false });
    // Sin confirmar el correo, solo a sabiendas.
    expect((await jefe.pide('persona/guardar', { ap: 'VGO', correo, miembro: m, solicitud: s.id })).estado).toBe(409);
    const a = await jefe.pide('persona/guardar', { ap: 'VGO', correo, miembro: m, solicitud: s.id, aSabiendas: true });
    expect(a.d).toEqual({ uid: c.currentUser!.uid });
    expect(await lista(visor, 'VGO', 'incidencias')).toBeGreaterThan(3);
    expect((await base().db.doc(`invitaciones/acceso-${a.d.uid}`).get()).data()).toMatchObject({ uid: a.d.uid, usada: true }); // la carga de datos ya no borra
    // Volver a pedirlo con ese correo no le cambia la contraseña a su dueño.
    expect((await pide('solicitud', { nombre: 'Otra', correo, clave: 'la-de-un-intruso' })).d).toEqual({ hecho: true });
    await expect(signInWithEmailAndPassword(c, correo, 'la-de-un-intruso')).rejects.toThrow();
    await signInWithEmailAndPassword(c, correo, 'larga-de-verdad');
    await jefe.pide('solicitud/descartar', { ap: 'VGO', id: s.id });
    await signInWithEmailAndPassword(c, correo, 'larga-de-verdad'); // descartar no borra a quien ya está dentro
    await signInWithEmailAndPassword(c, 'visor@ejemplo.test', CLAVE);
  });
  it('un alta directa no abre la puerta a quien se adelantó con el correo de otro', async () => {
    const correo = 'futura@ejemplo.test', m = { nombre: 'Futura', perfil: 'oficina', modulos: ['incidencias'], permisos: ['trabajar'] };
    await base().auth.createUser({ email: correo, password: 'la-de-un-intruso' });
    const a = await jefe.pide('persona/guardar', { ap: 'VGO', correo, miembro: m });
    expect(a.d.falta).toBe('correo');
    expect((await base().db.doc(`invitaciones/acceso-${a.d.uid}`).get()).exists).toBe(true);
    await expect(signInWithEmailAndPassword(getAuth(visor.app), correo, 'la-de-un-intruso')).rejects.toThrow();
    expect((await jefe.pide('persona/guardar', alta())).d.falta).toBe('movil');
  });
  it('la invitación del primer jefe de proyecto sigue valiendo, una sola vez', async () => {
    const { invita } = await import('../../src/servidor/sesion.ts'), codigo = await invita('oficina', 'carga');
    expect((await pide('invitacion/aceptar', { codigo, clave: 'corta' })).estado).toBe(400);
    expect((await pide('invitacion/aceptar', { codigo, clave: CLAVE })).d.acceso).toBe('correo');
    expect((await pide('invitacion/aceptar', { codigo, clave: CLAVE })).estado).toBe(404);
  });
  it('pedir acceso no abre sesión ni admite cualquier cosa', async () => {
    expect((await pide('solicitud', { nombre: 'Eva', correo: 'eva@ejemplo.test', clave: 'larga-de-verdad' })).d).toEqual({ hecho: true });
    for (const c of [{ nombre: 'x'.repeat(99), correo: 'a@b.es' }, { nombre: 'Eva', correo: 'no' }, { nombre: { a: 1 } }, { nombre: 'Eva', correo: 'a@b.es' }, { nombre: 'Eva', pin: 730915 }, {}]) expect((await pide('solicitud', { clave: 'x', ...c })).estado).toBe(400);
    expect((await pide('solicitud', { nombre: 'x', correo: 'a@b.es', mas: 'x'.repeat(300_000) })).estado).toBe(400);
    const l = (await jefe.pide('persona/lista', { ap: 'VGO' })).d.solicitudes;
    expect(l).toHaveLength(1);
    await jefe.pide('solicitud/descartar', { ap: 'VGO', id: l[0].id });
    await expect(base().auth.getUserByEmail('eva@ejemplo.test')).rejects.toThrow(); // y su cuenta se va con ella
  });
});
describe('colarse pidiendo acceso', () => {
  const OFI = { nombre: 'Ana', perfil: 'oficina', modulos: ['incidencias'], permisos: ['trabajar'] }, clave = 'la-de-su-duena', intruso = 'la-de-un-intruso', c = () => getAuth(visor.app);
  const de = async (correo: string) => (await jefe.pide('persona/lista', { ap: 'VGO' })).d.solicitudes.find((x: { correo?: string }) => x.correo === correo);
  const aprueba = (correo: string, solicitud: string) => jefe.pide('persona/guardar', { ap: 'VGO', correo, miembro: OFI, solicitud, aSabiendas: true });
  it('quien se adelanta con el correo de otra persona no entra cuando se la aprueba a ella', async () => {
    // Por su cuenta, por la propia solicitud, o repitiéndola detrás: en los tres casos la cuenta deja de ser suya.
    for (const [correo, antes, despues] of [['ana1@ejemplo.test', 'cuenta', ''], ['ana2@ejemplo.test', 'solicitud', ''], ['ana3@ejemplo.test', '', 'solicitud']] as const) {
      const pideElla = () => pide('solicitud', { nombre: 'Ana', correo, clave }), pideEl = () => pide('solicitud', { nombre: 'Ana', correo, clave: intruso });
      let suya = '';
      if (antes === 'cuenta') suya = (await base().auth.createUser({ email: correo, password: intruso, emailVerified: true })).uid;
      if (antes === 'solicitud') { await pideEl(); suya = (await base().auth.getUserByEmail(correo)).uid; }
      const r = await pideElla();
      expect(r.d).toEqual({ hecho: true }); // y no dice si ese correo ya tenía cuenta
      if (despues) await pideEl();
      const a = await aprueba(correo, (await de(correo)).id);
      expect(a.d.falta, correo).toBe('correo'); // la contraseña nueva se pone desde su buzón
      expect(a.d.uid).not.toBe(suya);
      await expect(signInWithEmailAndPassword(c(), correo, intruso), correo).rejects.toThrow();
    }
  });
  it('un técnico que se pone el correo de otro no se queda con sus permisos', async () => {
    const correo = 'futurojefe@ejemplo.test';
    await linkWithCredential(getAuth(iago.app).currentUser!, EmailAuthProvider.credential(correo, intruso));
    const antes = (await base().db.doc('aeropuertos/VGO/miembros/iago').get()).data();
    await pide('solicitud', { nombre: 'Ana', correo, clave });
    const s = await de(correo);
    expect((await aprueba(correo, s.id)).estado).toBe(409);
    expect((await jefe.pide('persona/guardar', { ap: 'VGO', correo, miembro: OFI })).estado).toBe(409);
    expect((await base().db.doc('aeropuertos/VGO/miembros/iago').get()).data()).toEqual(antes);
    await jefe.pide('solicitud/descartar', { ap: 'VGO', id: s.id });
    expect((await base().auth.getUser('iago')).uid).toBe('iago');
  });
  it('aprobar no cambia los permisos de quien ya está, ni los propios', async () => {
    for (const correo of ['oficina@ejemplo.test', 'jefe@ejemplo.test']) {
      const uid = correo.split('@')[0]!, antes = (await base().db.doc(`aeropuertos/VGO/miembros/${uid}`).get()).data();
      await pide('solicitud', { nombre: 'Quien sea', correo, clave: intruso });
      const s = await de(correo);
      expect(s.dentro).toBe(true);
      expect((await aprueba(correo, s.id)).estado).toBeOneOf([403, 409]);
      expect((await jefe.pide('persona/guardar', { ap: 'VGO', correo, miembro: OFI })).estado).toBeOneOf([403, 409]);
      expect((await base().db.doc(`aeropuertos/VGO/miembros/${uid}`).get()).data()).toEqual(antes);
      await jefe.pide('solicitud/descartar', { ap: 'VGO', id: s.id });
      await base().auth.getUser(uid);
    }
  });
  it('si el móvil vuelve a pedirlo, el número que vio la oficina ya no vale', async () => {
    const m = { nombre: 'Xoel Vidal', perfil: 'tecnico', modulos: ['incidencias'], permisos: ['trabajar'] }, uno = (await pide('solicitud', { nombre: 'Xoel Vidal', pin: '805317' })).d, dos = (await pide('solicitud', { nombre: 'Xoel Vidal', pin: '805318', dispositivo: uno.dispositivo })).d, da = (codigo?: string) => jefe.pide('persona/guardar', { ap: 'VGO', miembro: m, solicitud: dos.id, codigo });
    expect(dos.id).toBe(uno.id);
    if (uno.codigo !== dos.codigo) expect((await da(uno.codigo)).estado).toBe(409);
    expect((await da()).estado).toBe(409);
    expect((await jefe.pide('persona/movil', { ap: 'VGO', uid: 'iago', solicitud: dos.id })).estado).toBe(409);
    // Dos aprobaciones a la vez: una sola persona.
    const r = await Promise.all([da(dos.codigo), da(dos.codigo)]);
    expect(r.filter((x) => x.estado === 200)).toHaveLength(1);
    expect((await jefe.pide('persona/lista', { ap: 'VGO' })).d.personas.filter((x: { nombre: string }) => x.nombre === 'Xoel Vidal')).toHaveLength(1);
  });
  it('desde una misma conexión no se puede pedir sin parar', async () => {
    const { default: api } = await import('../../src/servidor/api.ts'), va = async (ip: string) => { const r = await api(new Request('http://x/api/solicitud', { method: 'POST', headers: { 'x-nf-client-connection-ip': ip }, body: JSON.stringify({ nombre: 'Pesado', pin: '805317', dispositivo }) })); return { e: r.status, d: await r.json() }; };
    let dispositivo: unknown;
    const uno = await va('192.0.2.1');
    dispositivo = uno.d.dispositivo;
    for (let i = 1; i < 30; i++) expect((await va('192.0.2.1')).e).toBe(200);
    expect((await va('192.0.2.1')).e).toBe(429);
    expect((await va('192.0.2.2')).e).toBe(200);
    // La que cuenta es la que ve el servidor, no la que diga quien llama. En IPv6, toda su red es una.
    const otra = async (ip: string, dice: string) => (await api(new Request('http://x/api/solicitud', { method: 'POST', headers: { 'x-nf-client-connection-ip': dice }, body: JSON.stringify({ nombre: 'Pesado', pin: '805317', dispositivo }) }), { ip })).status;
    expect(await otra('192.0.2.1', '192.0.2.77')).toBe(429);
    for (let i = 0; i < 30; i++) expect(await otra(`2001:db8:1:2::${i + 1}`, '')).toBe(200);
    expect(await otra('2001:db8:1:2::ff', '')).toBe(429);
    await jefe.pide('solicitud/descartar', { ap: 'VGO', id: uno.d.id });
  });
  it('desde un móvil del equipo no se llena la lista', async () => {
    const MOVIL = (await base().db.collection('dispositivos').get()).docs.find((x) => x.data().personas.includes('iago'))!, secreto = 'llave-de-prueba';
    const antes = MOVIL.data(), dispositivo = { id: MOVIL.id, secreto }, ids: string[] = [];
    await MOVIL.ref.update({ secreto: huella(secreto) });
    const va = (n: number) => pide('solicitud', { nombre: `Relleno ${n}`, pin: '805317', dispositivo });
    for (let i = 0; i < 5; i++) { const r = await va(i); expect(r.estado).toBe(200); ids.push(r.d.id); }
    expect((await va(5)).estado).toBe(503);
    expect((await va(0)).estado).toBe(200); // repetir la suya, sí
    for (const id of ids) await jefe.pide('solicitud/descartar', { ap: 'VGO', id });
    await MOVIL.ref.update({ secreto: antes.secreto });
  });
});

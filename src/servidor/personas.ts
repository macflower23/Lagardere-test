import { MODULOS, revisaMiembro, type Miembro, type Modulo } from '../comun/permisos.ts';
import type { Aeropuerto } from '../comun/tipos.ts';
import { base, ruta } from './base.ts';
import { azar } from './claves.ts';
import { Fallo } from './respuesta.ts';
import { exige, persona, type Sesion } from './sesion.ts';
import { autoriza, correoVale, deMovil, idDeCorreo, idVale, pendientes, quita, yaEntra } from './solicitudes.ts';

export const apVale = (v: unknown): string => (typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? v : (() => { throw new Fallo('datos', 'Aeropuerto no válido'); })());
const apunta = (ap: string, s: Sesion, que: string, sobre: string, detalle: unknown) =>
  base().db.doc(ruta.registro(ap, azar(12))).set({ que, sobre, detalle, por: s.uid, nombre: s.nombre, en: new Date().toISOString() });

export async function lista(s: Sesion, d: { ap?: unknown }) {
  const { db } = base(), ap = apVale(d.ap);
  await exige(s, ap, 'personas');
  const ms = (await db.collection(`aeropuertos/${ap}/miembros`).get()).docs;
  const ps = ms.length ? await db.getAll(...ms.map((m) => db.doc(ruta.persona(m.id)))) : [];
  return {
    personas: ms.map((m, i) => { const p = ps[i]!.data() ?? {}; return { uid: m.id, ...(m.data() as Miembro), acceso: p.acceso, correo: p.correo ?? '', segundo: !!p.segundo }; }),
    solicitudes: await pendientes(),
  };
}

/** Alta o cambio de permisos en un aeropuerto. */
export async function guarda(s: Sesion, d: { ap?: unknown; uid?: unknown; correo?: unknown; miembro?: Miembro; solicitud?: unknown; aSabiendas?: unknown }) {
  const { db, auth } = base(), ap = apVale(d.ap);
  await exige(s, ap, 'personas');
  const x = d.miembro, m: Miembro = { nombre: String(x?.nombre ?? '').trim(), perfil: x?.perfil as Miembro['perfil'], activo: true, modulos: x?.modulos ?? [], permisos: x?.permisos ?? [] };
  const mal = revisaMiembro(m);
  if (mal) throw new Fallo('datos', mal);
  const a = (await db.doc(ruta.aeropuerto(ap)).get()).data() as Aeropuerto | undefined;
  if (!a) throw new Fallo('noexiste', 'Ese aeropuerto no existe');
  if (m.modulos.some((k) => !a.modulos.includes(k))) throw new Fallo('datos', 'Ese módulo no está activo en este aeropuerto');
  let uid = typeof d.uid === 'string' ? d.uid : '';
  if (uid === s.uid) throw new Fallo('permiso', 'No puedes cambiar tus propios permisos. Que lo haga otra persona con ese permiso');
  if (uid && !(await db.doc(ruta.miembro(ap, uid)).get()).exists) throw new Fallo('noexiste', 'Esa persona no está en este aeropuerto');
  const sol = idVale(d.solicitud) ? d.solicitud : '', movil = await deMovil(sol);
  if (uid && movil) throw new Fallo('datos', 'Solicitud no válida');
  let nueva = false, sinConfirmar = false;
  if (!uid) {
    const correo = d.correo ? String(d.correo).trim().toLowerCase() : '';
    if (correo && !correoVale(correo)) throw new Fallo('datos', 'El correo no es válido');
    if (movil && correo) throw new Fallo('datos', 'Ha pedido entrar con PIN: déjalo sin correo');
    if (!correo && m.perfil !== 'tecnico') throw new Fallo('datos', 'La oficina entra con correo: escríbelo');
    const ya = correo ? await auth.getUserByEmail(correo).catch(() => null) : null;
    if (ya && (await db.doc(ruta.persona(ya.uid)).get()).exists) uid = ya.uid;
    else {
      const pidio = !!ya && sol === idDeCorreo(correo);
      sinConfirmar = pidio && !ya.emailVerified;
      // Cualquiera puede pedir acceso con el correo de otro: sin confirmar, solo entra si quien aprueba dice que sabe quién es.
      if (sinConfirmar && d.aSabiendas !== true) throw new Fallo('estado', 'Todavía no ha confirmado su correo. Comprueba antes que es quien dice ser');
      // Alta sin solicitud: si alguien había abierto cuenta con ese correo sin confirmarlo, su contraseña deja de valer.
      if (ya && !pidio && !ya.emailVerified) { await auth.updateUser(ya.uid, { password: azar(24) }); await auth.revokeRefreshTokens(ya.uid); }
      uid = ya?.uid ?? (await auth.createUser({ displayName: m.nombre, ...(correo && { email: correo, password: azar(24) }) })).uid;
      await db.doc(ruta.persona(uid)).set({ nombre: m.nombre, activa: true, acceso: correo ? 'correo' : 'pin', correo, aeropuertos: [] });
      nueva = !pidio;
    }
  }
  const pr = db.doc(ruta.persona(uid));
  await db.runTransaction(async (tx) => {
    const p = (await tx.get(pr)).data(), antes = (await tx.get(db.doc(ruta.miembro(ap, uid)))).data();
    if (!p) throw new Fallo('noexiste', 'Esa persona no existe');
    tx.set(db.doc(ruta.miembro(ap, uid)), { ...m, ...(antes?.sinAviso && { sinAviso: antes.sinAviso }) });
    tx.update(pr, { nombre: m.nombre, activa: true, aeropuertos: [...new Set([...(p.aeropuertos ?? []), ap])].sort() });
    tx.set(db.doc(ruta.registro(ap, azar(12))), { que: antes ? 'permisos' : 'alta', sobre: uid, detalle: { antes: antes ?? null, despues: m, ...(sinConfirmar && { sinConfirmar }) }, por: s.uid, nombre: s.nombre, en: new Date().toISOString() });
    if (!movil && (sol || (nueva && d.correo))) tx.set(...yaEntra(uid));
  });
  await auth.updateUser(uid, { disabled: false, displayName: m.nombre });
  if (movil) await autoriza(sol, uid); else if (sol) await quita(sol);
  // `correo`: hay que mandarle el mensaje para que ponga su contraseña. `movil`: le falta pedir acceso desde el suyo.
  return { uid, ...(nueva && !movil && { falta: d.correo ? 'correo' as const : 'movil' as const }) };
}
/** Móvil nuevo o PIN olvidado de alguien que ya está: vale el móvil desde el que lo pide, con el PIN que ha elegido. */
export async function autorizaMovil(s: Sesion, d: { ap?: unknown; uid?: unknown; solicitud?: unknown }) {
  const { db } = base(), ap = apVale(d.ap), uid = String(d.uid ?? '');
  await exige(s, ap, 'personas');
  if (!idVale(d.solicitud) || !(await deMovil(d.solicitud))) throw new Fallo('datos', 'Solicitud no válida');
  if (!/^[\w-]+$/.test(uid) || !(await db.doc(ruta.miembro(ap, uid)).get()).data()?.activo) throw new Fallo('noexiste', 'Esa persona no tiene acceso en este aeropuerto');
  if ((await persona(uid)).acceso !== 'pin') throw new Fallo('estado', 'Esa persona entra con su correo, no con PIN');
  await autoriza(d.solicitud, uid);
  await apunta(ap, s, 'movil', uid, null);
  return { hecho: true };
}
/** Quita el acceso en un aeropuerto. Si no le queda ninguno, se cierra también su cuenta. */
export async function baja(s: Sesion, d: { ap?: unknown; uid?: unknown }) {
  const { db, auth } = base(), ap = apVale(d.ap), uid = String(d.uid ?? '');
  await exige(s, ap, 'personas');
  if (uid === s.uid) throw new Fallo('permiso', 'No puedes darte de baja a ti');
  const fuera = await db.runTransaction(async (tx) => {
    const mr = db.doc(ruta.miembro(ap, uid || '-')), m = (await tx.get(mr)).data(), p = (await tx.get(db.doc(ruta.persona(uid || '-')))).data();
    if (!m || !p) throw new Fallo('noexiste', 'Esa persona no existe');
    const quedan = (p.aeropuertos as string[]).filter((x) => x !== ap);
    tx.update(mr, { activo: false });
    tx.update(db.doc(ruta.persona(uid)), { aeropuertos: quedan, activa: quedan.length > 0 });
    return !quedan.length;
  });
  if (fuera) { await auth.updateUser(uid, { disabled: true }); await auth.revokeRefreshTokens(uid); }
  await apunta(ap, s, 'baja', uid, null);
  return { cuentaCerrada: fuera };
}

export async function guardaAeropuerto(s: Sesion, d: { id?: unknown; nombre?: unknown; modulos?: unknown }) {
  const { db } = base(), p = await persona(s.uid), id = apVale(d.id), nombre = String(d.nombre ?? '').trim().slice(0, 40);
  if (!p.direccion) throw new Fallo('permiso', 'Solo dirección puede crear aeropuertos');
  if (!((await db.doc(ruta.sesion(s.id)).get()).data()?.hasta > Date.now())) throw new Fallo('segundo', 'Confirma que eres tú con el código');
  const mods = Array.isArray(d.modulos) ? d.modulos : [];
  if (!nombre || !mods.length || !mods.every((m) => MODULOS.includes(m))) throw new Fallo('datos', 'Falta el nombre o algún módulo');
  await db.doc(ruta.aeropuerto(id)).set({ id, nombre, modulos: mods as Modulo[] });
  await apunta(id, s, 'aeropuerto', id, { nombre, mods });
  return { id };
}

export async function descartaSolicitud(s: Sesion, d: { ap?: unknown; id?: unknown }) {
  await exige(s, apVale(d.ap), 'personas');
  if (!idVale(d.id)) throw new Fallo('datos', 'Solicitud no válida');
  await quita(d.id);
  return { hecho: true };
}

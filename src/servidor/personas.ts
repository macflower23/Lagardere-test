import { MODULOS, revisaMiembro, type Miembro, type Modulo } from '../comun/permisos.ts';
import type { Aeropuerto } from '../comun/tipos.ts';
import { base, ruta } from './base.ts';
import { azar, huella } from './claves.ts';
import { Fallo } from './respuesta.ts';
import { exige, invita, persona, type Sesion } from './sesion.ts';

const correoVale = (v: unknown): v is string => typeof v === 'string' && v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const apVale = (v: unknown): string => (typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? v : (() => { throw new Fallo('datos', 'Aeropuerto no válido'); })());
const apunta = (ap: string, s: Sesion, que: string, sobre: string, detalle: unknown) =>
  base().db.doc(ruta.registro(ap, azar(12))).set({ que, sobre, detalle, por: s.uid, nombre: s.nombre, en: new Date().toISOString() });

export async function lista(s: Sesion, d: { ap?: unknown }) {
  const { db } = base(), ap = apVale(d.ap);
  await exige(s, ap, 'personas');
  const ms = (await db.collection(`aeropuertos/${ap}/miembros`).get()).docs;
  const ps = ms.length ? await db.getAll(...ms.map((m) => db.doc(ruta.persona(m.id)))) : [];
  const sol = (await db.collection('solicitudes').orderBy('en').limit(50).get()).docs;
  return {
    personas: ms.map((m, i) => { const p = ps[i]!.data() ?? {}; return { uid: m.id, ...(m.data() as Miembro), acceso: p.acceso, correo: p.correo ?? '', segundo: !!p.segundo }; }),
    solicitudes: sol.map((x) => ({ id: x.id, ...x.data() })),
  };
}

/** Alta o cambio de permisos en un aeropuerto. */
export async function guarda(s: Sesion, d: { ap?: unknown; uid?: unknown; correo?: unknown; miembro?: Miembro; solicitud?: unknown }) {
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
  let nueva = false;
  if (!uid) {
    const correo = d.correo ? String(d.correo).trim().toLowerCase() : '';
    if (correo && !correoVale(correo)) throw new Fallo('datos', 'El correo no es válido');
    if (!correo && m.perfil !== 'tecnico') throw new Fallo('datos', 'La oficina entra con correo: escríbelo');
    const ya = correo ? await auth.getUserByEmail(correo).catch(() => null) : null;
    if (ya) uid = ya.uid;
    else {
      uid = (await auth.createUser({ displayName: m.nombre, ...(correo && { email: correo }) })).uid;
      await db.doc(ruta.persona(uid)).set({ nombre: m.nombre, activa: true, acceso: correo ? 'correo' : 'pin', correo, aeropuertos: [] });
      nueva = true;
    }
  }
  const pr = db.doc(ruta.persona(uid));
  await db.runTransaction(async (tx) => {
    const p = (await tx.get(pr)).data(), antes = (await tx.get(db.doc(ruta.miembro(ap, uid)))).data();
    if (!p) throw new Fallo('noexiste', 'Esa persona no existe');
    tx.set(db.doc(ruta.miembro(ap, uid)), { ...m, ...(antes?.sinAviso && { sinAviso: antes.sinAviso }) });
    tx.update(pr, { nombre: m.nombre, activa: true, aeropuertos: [...new Set([...(p.aeropuertos ?? []), ap])].sort() });
    tx.set(db.doc(ruta.registro(ap, azar(12))), { que: antes ? 'permisos' : 'alta', sobre: uid, detalle: { antes: antes ?? null, despues: m }, por: s.uid, nombre: s.nombre, en: new Date().toISOString() });
  });
  await auth.updateUser(uid, { disabled: false, displayName: m.nombre });
  if (/^[a-f0-9]{32}$/.test(String(d.solicitud ?? ''))) await quitaSolicitud(String(d.solicitud));
  return { uid, ...(nueva && { invitacion: await invita(uid, s.uid) }) };
}
export async function reinvita(s: Sesion, d: { ap?: unknown; uid?: unknown }) {
  const { db } = base(), ap = apVale(d.ap), uid = String(d.uid ?? '');
  await exige(s, ap, 'personas');
  if (!uid || !(await db.doc(ruta.miembro(ap, uid)).get()).data()?.activo) throw new Fallo('noexiste', 'Esa persona no tiene acceso en este aeropuerto');
  await apunta(ap, s, 'invitacion', uid, null);
  return { invitacion: await invita(uid, s.uid) };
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

/* ---------- Pedir acceso: no abre sesión ni crea cuenta ---------- */
export async function solicita(d: { nombre?: unknown; correo?: unknown }) {
  const { db } = base(), nombre = String(d.nombre ?? '').trim();
  if (!nombre || nombre.length > 60 || !correoVale(d.correo)) throw new Fallo('datos', 'Escribe tu nombre y un correo válido');
  const correo = d.correo.toLowerCase(), ref = db.doc(ruta.solicitud(huella(correo).slice(0, 32)));
  if (!(await ref.get()).exists && (await db.collection('solicitudes').count().get()).data().count >= 50) throw new Fallo('servicio', 'Ahora mismo no se admiten más solicitudes. Llama a la oficina');
  await ref.set({ nombre, correo, en: new Date().toISOString() });
  await cuentaSolicitudes();
  return { hecho: true };
}
/** Cuántas esperan. Sin nombres ni correos: esos solo los da la lista, con permiso y código. */
const cuentaSolicitudes = async () => { const { db } = base(); await db.doc('sistema/solicitudes').set({ n: (await db.collection('solicitudes').count().get()).data().count }); };
const quitaSolicitud = async (id: string) => { await base().db.doc(ruta.solicitud(id)).delete(); await cuentaSolicitudes(); };
export async function descartaSolicitud(s: Sesion, d: { ap?: unknown; id?: unknown }) {
  await exige(s, apVale(d.ap), 'personas');
  if (!/^[a-f0-9]{32}$/.test(String(d.id))) throw new Fallo('datos', 'Solicitud no válida');
  await quitaSolicitud(String(d.id));
  return { hecho: true };
}

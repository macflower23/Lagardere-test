import { MODULOS, puede, revisaMiembro, type Miembro, type Modulo } from '../comun/permisos.ts';
import type { Aeropuerto } from '../comun/tipos.ts';
import { base, ruta } from './base.ts';
import { azar } from './claves.ts';
import { Fallo } from './respuesta.ts';
import { exige, persona, type Sesion } from './sesion.ts';
import { autoriza, correoVale, cuentaDe, idDeCorreo, idVale, pendientes, quita, reserva, suelta, yaEntra, type Solicitud } from './solicitudes.ts';

export const apVale = (v: unknown): string => (typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? v : (() => { throw new Fallo('datos', 'Aeropuerto no válido'); })());
const apunta = (ap: string, s: Sesion, que: string, sobre: string, detalle: unknown) =>
  base().db.doc(ruta.registro(ap, azar(12))).set({ que, sobre, detalle, por: s.uid, nombre: s.nombre, en: new Date().toISOString() });

/** Técnicos con PIN que ya entran en otro aeropuerto y no en este: al pedir acceso, que no salgan como personas nuevas.
 *  Aprobar su móvil les cambia el PIN en todos los suyos, así que solo los ve quien da permisos en todos ellos. */
async function deOtros(s: Sesion, ap: string) {
  const { db } = base(), l = (await db.collection('personas').where('acceso', '==', 'pin').get()).docs.map((x) => ({ uid: x.id, ...(x.data() as { nombre: string; activa: boolean; aeropuertos?: string[] }) })).filter((p) => p.activa && p.aeropuertos?.length && !p.aeropuertos.includes(ap));
  const aps = [...new Set(l.flatMap((p) => p.aeropuertos!))], [yo, ...mios] = aps.length ? await db.getAll(db.doc(ruta.persona(s.uid)), ...aps.map((a) => db.doc(ruta.miembro(a, s.uid)))) : [];
  const los = aps.filter((_, i) => yo!.data()?.direccion || puede(mios[i]!.data() as Miembro | undefined, 'personas'));
  return l.filter((p) => p.aeropuertos!.every((a) => los.includes(a))).map((p) => ({ uid: p.uid, nombre: p.nombre, ap: p.aeropuertos![0]! }));
}

export async function lista(s: Sesion, d: { ap?: unknown }) {
  const { db } = base(), ap = apVale(d.ap);
  await exige(s, ap, 'personas');
  const ms = (await db.collection(`aeropuertos/${ap}/miembros`).get()).docs;
  const ps = ms.length ? await db.getAll(...ms.map((m) => db.doc(ruta.persona(m.id)))) : [];
  const solicitudes = await pendientes(ap);
  return {
    personas: ms.map((m, i) => { const p = ps[i]!.data() ?? {}; return { uid: m.id, ...(m.data() as Miembro), acceso: p.acceso, correo: p.correo ?? '', segundo: !!p.segundo }; }),
    solicitudes, otros: solicitudes.some((x) => 'codigo' in x) ? await deOtros(s, ap) : [],
  };
}

/** Alta o cambio de permisos en un aeropuerto. `uid` y `solicitud` a la vez: quien ya entra en otro aeropuerto con PIN y va a entrar también en este. */
export async function guarda(s: Sesion, d: { ap?: unknown; uid?: unknown; correo?: unknown; miembro?: Miembro; solicitud?: unknown; codigo?: unknown; aSabiendas?: unknown }) {
  const { db } = base(), ap = apVale(d.ap);
  await exige(s, ap, 'personas');
  const x = d.miembro, m: Miembro = { nombre: String(x?.nombre ?? '').trim(), perfil: x?.perfil as Miembro['perfil'], activo: true, modulos: x?.modulos ?? [], permisos: x?.permisos ?? [] };
  const mal = revisaMiembro(m);
  if (mal) throw new Fallo('datos', mal);
  const a = (await db.doc(ruta.aeropuerto(ap)).get()).data() as Aeropuerto | undefined;
  if (!a) throw new Fallo('noexiste', 'Ese aeropuerto no existe');
  if (m.modulos.some((k) => !a.modulos.includes(k))) throw new Fallo('datos', 'Ese módulo no está activo en este aeropuerto');
  const uid = typeof d.uid === 'string' ? d.uid : '', id = idVale(d.solicitud) ? d.solicitud : '';
  if (uid === s.uid) throw new Fallo('permiso', PROPIOS);
  const deFuera = uid && id ? (await deOtros(s, ap)).find((p) => p.uid === uid) : undefined;
  if (uid && id && !deFuera) throw new Fallo('datos', 'Solicitud no válida');
  if (deFuera) m.nombre = deFuera.nombre;
  if (uid && !id && !(await db.doc(ruta.miembro(ap, uid)).get()).exists) throw new Fallo('noexiste', 'Esa persona no está en este aeropuerto');
  const correo = !uid && d.correo ? String(d.correo).trim().toLowerCase() : '';
  if (correo && !correoVale(correo)) throw new Fallo('datos', 'El correo no es válido');
  if (!uid && !correo && m.perfil !== 'tecnico') throw new Fallo('datos', 'La oficina entra con correo: escríbelo');
  if (!id) return pone(s, ap, m, { uid, correo });
  const sol = await reserva(id, d.codigo);
  try {
    if (uid && !sol.dispositivo) throw new Fallo('datos', 'Solicitud no válida');
    if (sol.dispositivo ? correo : id !== idDeCorreo(correo)) throw new Fallo('datos', sol.dispositivo ? 'Ha pedido entrar con PIN: déjalo sin correo' : 'El correo tiene que ser el de la solicitud');
    return await pone(s, ap, m, { uid, correo, id, sol, aSabiendas: d.aSabiendas === true });
  } catch (e) { await suelta(id); throw e; }
}
const PROPIOS = 'No puedes cambiar tus propios permisos. Que lo haga otra persona con ese permiso';
/** `uid`: quien ya está. Sin él, es un alta: con `correo` o, si no lleva, para entrar con PIN. */
async function pone(s: Sesion, ap: string, m: Miembro, d: { uid: string; correo: string; id?: string; sol?: Solicitud & { uid: string }; aSabiendas?: boolean }) {
  const { db, auth } = base(), { correo, sol } = d, movil = !!sol?.dispositivo;
  let uid = d.uid, nueva = false, sinConfirmar = false;
  if (!uid) {
    const c = correo ? await cuentaDe(correo, sol) : { de: 'nadie' as const };
    if (c.de === 'otra') throw new Fallo('estado', `Ese correo lo tiene puesto la cuenta de ${c.nombre}. Aclaradlo antes de darle acceso`);
    if (c.de === 'persona') {
      uid = c.uid;
      if (uid === s.uid) throw new Fallo('permiso', PROPIOS);
      if ((await db.doc(ruta.miembro(ap, uid)).get()).data()?.activo) throw new Fallo('estado', 'Esa persona ya tiene acceso aquí. Cambia sus permisos en su ficha');
    } else {
      sinConfirmar = c.de === 'solicitud' && !c.confirmado;
      // Cualquiera puede pedir acceso con el correo de otro: sin confirmar, solo entra si quien aprueba dice que sabe quién es.
      if (sinConfirmar && !d.aSabiendas) throw new Fallo('estado', 'Todavía no ha confirmado su correo. Comprueba antes que es quien dice ser');
      if (c.de === 'solicitud') uid = c.uid;
      else {
        // Una cuenta que no se sabe quién abrió no se aprovecha: se tira, y la contraseña se pone desde el buzón.
        if (c.uid) await auth.deleteUser(c.uid);
        uid = sol?.uid ?? azar(20);
        await auth.createUser({ uid, displayName: m.nombre, ...(correo && { email: correo, password: azar(24) }) }).catch((e) => { if (e.code !== 'auth/uid-already-exists') throw e; });
        nueva = true;
      }
      const r = db.doc(ruta.persona(uid));
      if (!(await r.get()).exists) await r.set({ nombre: m.nombre, activa: true, acceso: correo ? 'correo' : 'pin', correo, aeropuertos: [] });
    }
  }
  const pr = db.doc(ruta.persona(uid));
  await db.runTransaction(async (tx) => {
    const p = (await tx.get(pr)).data(), antes = (await tx.get(db.doc(ruta.miembro(ap, uid)))).data();
    if (!p) throw new Fallo('noexiste', 'Esa persona no existe');
    tx.set(db.doc(ruta.miembro(ap, uid)), { ...m, ...(antes?.sinAviso && { sinAviso: antes.sinAviso }) });
    tx.update(pr, { nombre: m.nombre, activa: true, aeropuertos: [...new Set([...(p.aeropuertos ?? []), ap])].sort() });
    tx.set(db.doc(ruta.registro(ap, azar(12))), { que: antes ? 'permisos' : 'alta', sobre: uid, detalle: { antes: antes ?? null, despues: m, ...(sinConfirmar && { sinConfirmar }) }, por: s.uid, nombre: s.nombre, en: new Date().toISOString() });
    if (correo && (sol || nueva)) tx.set(...yaEntra(uid));
  });
  await auth.updateUser(uid, { disabled: false, displayName: m.nombre });
  if (d.id) await (movil ? autoriza(d.id, uid) : quita(d.id));
  // `correo`: hay que mandarle el mensaje para que ponga su contraseña. `movil`: le falta pedir acceso desde el suyo.
  return { uid, ...(nueva && !movil && { falta: correo ? 'correo' as const : 'movil' as const }) };
}
/** Móvil nuevo o PIN olvidado de alguien que ya está: vale el móvil desde el que lo pide, con el PIN que ha elegido. */
export async function autorizaMovil(s: Sesion, d: { ap?: unknown; uid?: unknown; solicitud?: unknown; codigo?: unknown }) {
  const { db } = base(), ap = apVale(d.ap), uid = String(d.uid ?? ''), id = d.solicitud;
  await exige(s, ap, 'personas');
  if (!idVale(id)) throw new Fallo('datos', 'Solicitud no válida');
  if (!/^[\w-]+$/.test(uid) || !(await db.doc(ruta.miembro(ap, uid)).get()).data()?.activo) throw new Fallo('noexiste', 'Esa persona no tiene acceso en este aeropuerto');
  if ((await persona(uid)).acceso !== 'pin') throw new Fallo('estado', 'Esa persona entra con su correo, no con PIN');
  const sol = await reserva(id, d.codigo);
  try { if (!sol.dispositivo) throw new Fallo('datos', 'Solicitud no válida'); await autoriza(id, uid); } catch (e) { await suelta(id); throw e; }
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
  await reserva(d.id, null);
  await quita(d.id);
  return { hecho: true };
}

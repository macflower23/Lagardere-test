// Pedir acceso desde la entrada. No abre sesión ni da permisos: solo espera a que la oficina lo apruebe.
// La oficina pide con su correo y su contraseña; el técnico, con su nombre, su PIN y el móvil que tiene en la mano.
import { randomInt } from 'node:crypto';
import { base, ruta } from './base.ts';
import { azar, guardaPin, huella, iguales, pinFlojo } from './claves.ts';
import { Fallo } from './respuesta.ts';
import type { Dispositivo } from './sesion.ts';

/** Sin PIN ni llaves: eso va aparte, en `secretos`, que no lee nadie ni sale en la copia que se descarga.
 *  `cuenta`: la que se abrió con esta solicitud, y solo si nadie más ha pedido con ese correo. `uid` y `tomada`: mientras se atiende. */
export interface Solicitud { nombre: string; en: string; correo?: string; cuenta?: string; dispositivo?: string; codigo?: string; uid?: string; tomada?: number }
const TOPE = 50, POR_MOVIL = 5, DIAS = 14, HORA = 3_600_000, POR_HORA = 30, OCUPADA = 60_000, texto = (v: unknown, max = 200) => (typeof v === 'string' && v.length <= max ? v : '');
export const correoVale = (v: unknown): v is string => typeof v === 'string' && v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const idVale = (v: unknown): v is string => /^[a-f0-9]{32}$/.test(String(v));
/** La del correo sale del propio correo: así se sabe si una solicitud es de verdad la suya. */
export const idDeCorreo = (correo: string) => huella(correo).slice(0, 32);
const secreta = (id: string) => base().db.doc(ruta.secreto(`sol-${id}`));

/** Señal de que esta persona ya puede entrar. La mira la carga de datos (`sinNadie`) para no borrar lo que el equipo haya apuntado. */
export const yaEntra = (uid: string) => [base().db.doc(ruta.invitacion(`acceso-${uid}`)), { uid, usada: true, en: new Date().toISOString() }] as const;
/** Cuántas esperan. Sin nombres ni correos: esos solo los da la lista, con permiso y código. */
const cuenta = async () => { const { db } = base(); await db.doc('sistema/solicitudes').set({ n: (await db.collection('solicitudes').count().get()).data().count }); };
/** Por conexión y hora. Un equipo entero en la misma red cabe de sobra; un programa que pide sin parar, no. */
async function limita(ip: string) {
  const { db, cfg } = base();
  if (!ip && cfg.entorno === 'local') return;
  // En IPv6 cada casa tiene millones de direcciones: cuenta la red, que son los cuatro primeros grupos.
  const ref = db.doc(ruta.intento(huella(`solicita|${ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip}`)));
  const pasa = await db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data(), ya = Date.now(), seguida = !!d && d.en > ya - HORA;
    if (seguida && d.n >= POR_HORA) return false;
    tx.set(ref, seguida ? { n: d.n + 1, en: d.en, hasta: 0 } : { n: 1, en: ya, hasta: 0 });
    return true;
  });
  if (!pasa) throw new Fallo('espera', 'Demasiadas solicitudes seguidas. Prueba dentro de una hora o llama a la oficina');
}
/** Un móvil que ya usa el equipo puede pedir aunque alguien llene la lista, así siempre se puede cambiar el PIN. Pero no llenarla él. */
async function cabeDeMovil(id: string, movil: string) {
  const l = (await base().db.collection('solicitudes').where('dispositivo', '==', movil).limit(POR_MOVIL + 1).get()).docs;
  if (l.length >= POR_MOVIL && !l.some((x) => x.id === id)) throw new Fallo('servicio', 'Desde este móvil ya hay varias solicitudes. Llama a la oficina para que las atienda');
}
/** Hay sitio para una más. Si está lleno, primero se van las que nadie ha atendido en dos semanas. */
async function cabe(id: string) {
  const { db } = base(), c = db.collection('solicitudes');
  if ((await db.doc(ruta.solicitud(id)).get()).exists || (await c.count().get()).data().count < TOPE) return;
  const viejas = (await c.where('en', '<', new Date(Date.now() - DIAS * 24 * HORA).toISOString()).limit(10).get()).docs;
  for (const x of viejas) await quita(x.id);
  if (!viejas.length) throw new Fallo('servicio', 'Ahora mismo no se admiten más solicitudes. Llama a la oficina');
}
async function llave(d: unknown): Promise<(Dispositivo & { personas: string[]; dada?: { solicitud: string; uid: string } }) | null> {
  const x = d as Partial<Dispositivo> | undefined, id = texto(x?.id, 64), secreto = texto(x?.secreto);
  if (!/^[\w-]+$/.test(id)) return null;
  const a = (await base().db.doc(ruta.dispositivo(id)).get()).data();
  return a && iguales(a.secreto, huella(secreto)) ? { id, secreto, personas: a.personas, dada: a.dada } : null;
}

const ocupada = (s?: Solicitud) => (s?.tomada ?? 0) > Date.now() - OCUPADA;

export async function solicita(d: { nombre?: unknown; correo?: unknown; clave?: unknown; pin?: unknown; dispositivo?: unknown }, ip = '') {
  const { db, auth, cfg } = base(), nombre = String(d.nombre ?? '').trim(), en = new Date().toISOString();
  if (typeof d.nombre !== 'string' || !nombre || nombre.length > 60) throw new Fallo('datos', 'Escribe tu nombre y apellidos');
  if (d.pin !== undefined) {
    const pin = texto(d.pin, 6), flojo = pinFlojo(pin);
    if (flojo) throw new Fallo('datos', flojo);
    await limita(ip);
    // Un móvil que ya tiene llave la conserva; uno nuevo recibe la suya, que no abre nada hasta que se aprueba.
    const ya = await llave(d.dispositivo), dis: Dispositivo = ya ? { id: ya.id, secreto: ya.secreto } : { id: azar(12), secreto: azar(32) };
    const id = huella(`${dis.id}|${nombre.toLowerCase()}`).slice(0, 32), codigo = String(randomInt(1000, 10_000)), ref = db.doc(ruta.solicitud(id)), guardado = await guardaPin(pin, cfg.clave);
    await (ya?.personas.length ? cabeDeMovil(id, ya.id) : cabe(id));
    await db.runTransaction(async (tx) => {
      const antes = (await tx.get(ref)).data() as Solicitud | undefined;
      if (ocupada(antes)) throw new Fallo('estado', 'La oficina la está mirando ahora mismo. Espera un minuto');
      if (!ya) tx.set(db.doc(ruta.dispositivo(dis.id)), { secreto: huella(dis.secreto), personas: [], en });
      tx.set(secreta(id), guardado);
      tx.set(ref, { nombre, en, dispositivo: dis.id, codigo, ...(antes?.uid && { uid: antes.uid }) } satisfies Solicitud);
    });
    await cuenta();
    return { id, codigo, dispositivo: dis };
  }
  if (!correoVale(d.correo)) throw new Fallo('datos', 'Escribe un correo válido');
  const correo = d.correo.trim().toLowerCase(), clave = texto(d.clave), id = idDeCorreo(correo), ref = db.doc(ruta.solicitud(id));
  if (clave.length < 10) throw new Fallo('datos', 'La contraseña necesita al menos 10 caracteres');
  await limita(ip);
  await cabe(id);
  // Si el correo ya tiene cuenta, su contraseña no se toca: si no, cualquiera podría cambiársela a otro.
  const nueva = await auth.createUser({ email: correo, password: clave, displayName: nombre }).then((u) => u.uid, (e) => { if (e.code === 'auth/email-already-exists') return ''; if (e.code === 'auth/invalid-email') throw new Fallo('datos', 'Escribe un correo válido'); throw e; });
  await db.runTransaction(async (tx) => {
    const antes = (await tx.get(ref)).data() as Solicitud | undefined;
    // Pedida dos veces con el mismo correo ya no se sabe de quién es la cuenta: al aprobarla se pone una contraseña nueva desde su buzón.
    if (antes) tx.update(ref, { cuenta: '' }); else tx.set(ref, { nombre, correo, en, cuenta: nueva } satisfies Solicitud);
  });
  await cuenta();
  // No se dice si ese correo ya tenía cuenta.
  return { hecho: true };
}
/** El móvil pregunta por la suya. Solo contesta a quien trae su llave. */
export async function estado(d: { id?: unknown; dispositivo?: unknown }) {
  const { db } = base(), dis = await llave(d.dispositivo), id = String(d.id ?? '');
  if (!dis || !idVale(id)) return { estado: 'no' as const };
  if ((await db.doc(ruta.solicitud(id)).get()).data()?.dispositivo === dis.id) return { estado: 'espera' as const };
  if (dis.dada?.solicitud !== id || !dis.personas.includes(dis.dada.uid)) return { estado: 'no' as const };
  const p = (await db.doc(ruta.persona(dis.dada.uid)).get()).data(), aps: string[] = p?.aeropuertos ?? [], l = aps.length ? await db.getAll(...aps.map((a) => db.doc(ruta.aeropuerto(a)))) : [];
  // `donde`: para distinguir en el móvil a dos personas con el mismo nombre.
  return { estado: 'dada' as const, uid: dis.dada.uid, nombre: String(p?.nombre ?? ''), donde: l.map((a, i) => String(a.data()?.nombre ?? aps[i])).join(' y ') };
}

/** De quién es la cuenta que hay con ese correo: de una persona de la app, de quien hizo la solicitud, o de nadie que se sepa. */
export async function cuentaDe(correo: string, sol?: Solicitud) {
  const { db, auth } = base(), u = await auth.getUserByEmail(correo).catch((e) => { if (e.code === 'auth/user-not-found') return null; throw e; });
  if (!u) return { de: 'nadie' as const };
  const p = (await db.doc(ruta.persona(u.uid)).get()).data();
  // Cada cual puede ponerse en su cuenta el correo que quiera: solo vale el que consta en su ficha.
  if (p) return String(p.correo ?? '').toLowerCase() === correo ? { de: 'persona' as const, uid: u.uid } : { de: 'otra' as const, uid: u.uid, nombre: String(p.nombre) };
  return sol?.cuenta === u.uid ? { de: 'solicitud' as const, uid: u.uid, confirmado: u.emailVerified } : { de: 'nadie' as const, uid: u.uid };
}
/** Lo que ve la oficina. `confirmado: false`: puede que el correo no sea de quien lo escribió. `dentro`: ya tiene acceso en ese aeropuerto. */
export async function pendientes(ap: string) {
  const { db } = base(), l = (await db.collection('solicitudes').orderBy('en').limit(TOPE).get()).docs;
  return Promise.all(l.map(async (x) => {
    const { nombre, en, correo, codigo, ...s } = x.data() as Solicitud, uno = { id: x.id, nombre, en };
    if (!correo) return { ...uno, codigo };
    const c = await cuentaDe(correo, { nombre, en, ...s }), dentro = c.de === 'persona' && !!(await db.doc(ruta.miembro(ap, c.uid)).get()).data()?.activo;
    return { ...uno, correo, confirmado: c.de !== 'solicitud' || c.confirmado, ...(dentro && { dentro }) };
  }));
}
/** La aparta un minuto para quien la atiende, así no se aprueba dos veces ni se descarta a medias.
 *  `codigo`: el número que está viendo la oficina; si el móvil lo ha vuelto a pedir, ya es otro. `null`, para descartar. */
export async function reserva(id: string, codigo: unknown): Promise<Solicitud & { uid: string }> {
  const { db } = base(), ref = db.doc(ruta.solicitud(id));
  return db.runTransaction(async (tx) => {
    const s = (await tx.get(ref)).data() as Solicitud | undefined;
    if (!s) throw new Fallo('noexiste', 'Esa solicitud ya no está. Puede que la haya atendido otra persona');
    if (ocupada(s)) throw new Fallo('estado', 'Otra persona la está atendiendo. Prueba en un minuto');
    if (codigo !== null && s.dispositivo && codigo !== s.codigo) throw new Fallo('estado', 'Lo ha vuelto a pedir y su número ha cambiado. Cierra, mira el nuevo y compruébalo');
    // Si algo se corta a medias, al repetirlo sigue con la misma persona en vez de crear otra.
    const uid = s.uid ?? azar(20);
    tx.update(ref, { tomada: Date.now(), uid });
    return { ...s, uid };
  });
}
export const suelta = (id: string) => base().db.doc(ruta.solicitud(id)).update({ tomada: 0 }).catch(() => {});
/** Autoriza el móvil que lo pidió y pone el PIN que eligió. Todo o nada, y una sola vez. Antes hay que reservarla. */
export async function autoriza(id: string, uid: string) {
  const { db } = base(), ref = db.doc(ruta.solicitud(id));
  await db.runTransaction(async (tx) => {
    const s = (await tx.get(ref)).data() as Solicitud | undefined, x = (await tx.get(secreta(id))).data(), dr = s?.dispositivo ? db.doc(ruta.dispositivo(s.dispositivo)) : null, a = dr && (await tx.get(dr)).data();
    if (!s || !x || !dr || !a) throw new Fallo('noexiste', 'Esa solicitud ya no está. Puede que la haya atendido otra persona');
    tx.set(db.doc(ruta.secreto(uid)), { sal: x.sal, pin: x.pin }, { merge: true });
    tx.update(dr, { personas: [...new Set([...a.personas, uid])], dada: { solicitud: id, uid } });
    tx.delete(db.doc(ruta.intento(huella(`pin|${uid}|${s.dispositivo}`))));
    tx.set(...yaEntra(uid));
    tx.delete(ref); tx.delete(secreta(id));
  });
  await cuenta();
}
/** La quita, y con ella lo que se creó al pedirla y no ha llegado a usarse. */
export async function quita(id: string) {
  const { db, auth } = base(), ref = db.doc(ruta.solicitud(id)), s = (await ref.get()).data() as Solicitud | undefined;
  if (s?.correo) {
    const c = await cuentaDe(s.correo, s);
    if (c.uid && (c.de === 'solicitud' || c.de === 'nadie')) await auth.deleteUser(c.uid);
  }
  if (s?.dispositivo) {
    const dr = db.doc(ruta.dispositivo(s.dispositivo));
    await db.runTransaction(async (tx) => { if ((await tx.get(dr)).data()?.personas.length === 0) tx.delete(dr); });
  }
  await Promise.all([ref.delete(), secreta(id).delete()]);
  await cuenta();
}

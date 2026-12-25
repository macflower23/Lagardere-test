// Pedir acceso desde la entrada. No abre sesión ni da permisos: solo espera a que la oficina lo apruebe.
// La oficina pide con su correo y su contraseña; el técnico, con su nombre, su PIN y el móvil que tiene en la mano.
import { randomInt } from 'node:crypto';
import { base, ruta } from './base.ts';
import { azar, guardaPin, huella, iguales, pinFlojo } from './claves.ts';
import { Fallo } from './respuesta.ts';
import type { Dispositivo } from './sesion.ts';

/** Sin PIN ni llaves: eso va aparte, en `secretos`, que no lee nadie ni entra en las copias. */
export interface Solicitud { nombre: string; en: string; correo?: string; dispositivo?: string; codigo?: string }
const TOPE = 50, texto = (v: unknown, max = 200) => (typeof v === 'string' && v.length <= max ? v : '');
export const correoVale = (v: unknown): v is string => typeof v === 'string' && v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const idVale = (v: unknown): v is string => /^[a-f0-9]{32}$/.test(String(v));
/** La del correo sale del propio correo: así se sabe si una solicitud es de verdad la suya. */
export const idDeCorreo = (correo: string) => huella(correo).slice(0, 32);
const secreta = (id: string) => base().db.doc(ruta.secreto(`sol-${id}`));

/** Señal de que esta persona ya puede entrar. La mira la carga de datos (`sinNadie`) para no borrar lo que el equipo haya apuntado. */
export const yaEntra = (uid: string) => [base().db.doc(ruta.invitacion(`acceso-${uid}`)), { uid, usada: true, en: new Date().toISOString() }] as const;
/** Cuántas esperan. Sin nombres ni correos: esos solo los da la lista, con permiso y código. */
const cuenta = async () => { const { db } = base(); await db.doc('sistema/solicitudes').set({ n: (await db.collection('solicitudes').count().get()).data().count }); };
async function cabe(id: string) {
  const { db } = base();
  if (!(await db.doc(ruta.solicitud(id)).get()).exists && (await db.collection('solicitudes').count().get()).data().count >= TOPE) throw new Fallo('servicio', 'Ahora mismo no se admiten más solicitudes. Llama a la oficina');
}
async function llave(d: unknown): Promise<(Dispositivo & { personas: string[]; dada?: { solicitud: string; uid: string } }) | null> {
  const x = d as Partial<Dispositivo> | undefined, id = texto(x?.id, 64), secreto = texto(x?.secreto);
  if (!/^[\w-]+$/.test(id)) return null;
  const a = (await base().db.doc(ruta.dispositivo(id)).get()).data();
  return a && iguales(a.secreto, huella(secreto)) ? { id, secreto, personas: a.personas, dada: a.dada } : null;
}

export async function solicita(d: { nombre?: unknown; correo?: unknown; clave?: unknown; pin?: unknown; dispositivo?: unknown }) {
  const { db, auth, cfg } = base(), nombre = String(d.nombre ?? '').trim(), en = new Date().toISOString();
  if (typeof d.nombre !== 'string' || !nombre || nombre.length > 60) throw new Fallo('datos', 'Escribe tu nombre y apellidos');
  if (d.pin !== undefined) {
    const pin = texto(d.pin, 6), flojo = pinFlojo(pin);
    if (flojo) throw new Fallo('datos', flojo);
    // Un móvil que ya tiene llave la conserva; uno nuevo recibe la suya, que no abre nada hasta que se aprueba.
    const ya = await llave(d.dispositivo), dis: Dispositivo = ya ? { id: ya.id, secreto: ya.secreto } : { id: azar(12), secreto: azar(32) };
    const id = huella(`${dis.id}|${nombre.toLowerCase()}`).slice(0, 32), codigo = String(randomInt(1000, 10_000));
    await cabe(id);
    const lote = db.batch();
    if (!ya) lote.set(db.doc(ruta.dispositivo(dis.id)), { secreto: huella(dis.secreto), personas: [], en });
    lote.set(secreta(id), await guardaPin(pin, cfg.clave));
    lote.set(db.doc(ruta.solicitud(id)), { nombre, en, dispositivo: dis.id, codigo } satisfies Solicitud);
    await lote.commit();
    await cuenta();
    return { id, codigo, dispositivo: dis };
  }
  if (!correoVale(d.correo)) throw new Fallo('datos', 'Escribe un correo válido');
  const correo = d.correo.trim().toLowerCase(), clave = texto(d.clave), id = idDeCorreo(correo), ref = db.doc(ruta.solicitud(id));
  if (clave.length < 10) throw new Fallo('datos', 'La contraseña necesita al menos 10 caracteres');
  await cabe(id);
  // Si el correo ya tiene cuenta, su contraseña no se toca: si no, cualquiera podría cambiársela a otro.
  const ya = await auth.createUser({ email: correo, password: clave, displayName: nombre }).then(() => false, (e) => { if (e.code === 'auth/email-already-exists') return true; if (e.code === 'auth/invalid-email') throw new Fallo('datos', 'Escribe un correo válido'); throw e; });
  if (!(await ref.get()).exists) await ref.set({ nombre, correo, en } satisfies Solicitud);
  await cuenta();
  return { ya };
}
/** El móvil pregunta por la suya. Solo contesta a quien trae su llave. */
export async function estado(d: { id?: unknown; dispositivo?: unknown }) {
  const { db } = base(), dis = await llave(d.dispositivo), id = String(d.id ?? '');
  if (!dis || !idVale(id)) return { estado: 'no' as const };
  if ((await db.doc(ruta.solicitud(id)).get()).data()?.dispositivo === dis.id) return { estado: 'espera' as const };
  if (dis.dada?.solicitud !== id || !dis.personas.includes(dis.dada.uid)) return { estado: 'no' as const };
  return { estado: 'dada' as const, uid: dis.dada.uid, nombre: String((await db.doc(ruta.persona(dis.dada.uid)).get()).data()?.nombre ?? '') };
}

/** Lo que ve la oficina. `confirmado`: el correo es de verdad de quien lo escribió. */
export async function pendientes() {
  const { db, auth } = base(), l = (await db.collection('solicitudes').orderBy('en').limit(TOPE).get()).docs.map((x) => ({ id: x.id, ...(x.data() as Solicitud) }));
  const correos = l.flatMap((x) => (x.correo ? [{ email: x.correo }] : [])), cuentas = correos.length ? (await auth.getUsers(correos)).users : [];
  const fichas = cuentas.length ? await db.getAll(...cuentas.map((u) => db.doc(ruta.persona(u.uid)))) : [], fiable = new Set(cuentas.filter((u, i) => u.emailVerified || fichas[i]!.exists).map((u) => u.email));
  return l.map(({ id, nombre, en, correo, codigo }) => ({ id, nombre, en, ...(correo ? { correo, confirmado: fiable.has(correo) } : { codigo }) }));
}
export async function deMovil(id: unknown): Promise<boolean> {
  if (!idVale(id)) return false;
  const s = (await base().db.doc(ruta.solicitud(id)).get()).data() as Solicitud | undefined;
  if (!s) throw new Fallo('noexiste', 'Esa solicitud ya no está. Puede que la haya atendido otra persona');
  return !!s.dispositivo;
}
/** Autoriza el móvil que lo pidió y pone el PIN que eligió. Todo o nada, y una sola vez. */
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
    const u = await auth.getUserByEmail(s.correo).catch(() => null);
    if (u && !(await db.doc(ruta.persona(u.uid)).get()).exists) await auth.deleteUser(u.uid);
  }
  if (s?.dispositivo) {
    const dr = db.doc(ruta.dispositivo(s.dispositivo));
    await db.runTransaction(async (tx) => { if ((await tx.get(dr)).data()?.personas.length === 0) tx.delete(dr); });
  }
  await Promise.all([ref.delete(), secreta(id).delete()]);
  await cuenta();
}

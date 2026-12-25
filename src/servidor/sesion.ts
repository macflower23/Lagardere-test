import { puede, SENSIBLES, type Miembro, type Permiso } from '../comun/permisos.ts';
import { base, ruta } from './base.ts';
import { azar, cifra, compruebaCodigo, compruebaPin, descifra, guardaPin, huella, iguales, pinFlojo, secretoNuevo } from './claves.ts';
import { Fallo } from './respuesta.ts';

export interface Sesion { uid: string; nombre: string; id: string }
interface Persona { nombre: string; activa: boolean; acceso: 'pin' | 'correo'; correo?: string; direccion?: boolean; segundo?: boolean }

export async function identifica(r: Request): Promise<Sesion> {
  const { auth } = base(), t = r.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!t) throw new Fallo('sesion', 'Vuelve a entrar');
  const d = await auth.verifyIdToken(t).catch(() => { throw new Fallo('sesion', 'La sesión ha caducado. Vuelve a entrar'); });
  return { uid: d.uid, nombre: String(d.name ?? ''), id: `${d.uid}_${d.auth_time}` };
}
export async function persona(uid: string): Promise<Persona> {
  const p = (await base().db.doc(ruta.persona(uid)).get()).data() as Persona | undefined;
  if (!p?.activa) throw new Fallo('permiso', 'Tu acceso está dado de baja');
  return p;
}
/** Los permisos se leen de la base en cada petición: una baja corta al momento. */
export async function exige(s: Sesion, ap: string, p: Permiso): Promise<Miembro> {
  const { db } = base(), sensible = SENSIBLES.includes(p);
  const refs = [db.doc(ruta.miembro(ap, s.uid)), db.doc(ruta.persona(s.uid)), ...(sensible ? [db.doc(ruta.sesion(s.id))] : [])];
  const [m, per, ses] = await db.getAll(...refs);
  const mi = m!.data() as Miembro | undefined, pe = per!.data() as Persona | undefined;
  if (!pe?.activa || !(puede(mi, p) || (p === 'personas' && pe.direccion))) throw new Fallo('permiso', 'No tienes permiso para hacer esto');
  if (sensible && !((ses?.data()?.hasta ?? 0) > Date.now())) throw new Fallo('segundo', 'Confirma que eres tú con el código');
  return mi ?? { nombre: pe.nombre, perfil: 'jefe', activo: true, modulos: [], permisos: [] };
}

/* ---------- Intentos: por persona y móvil, para que nadie pueda bloquear a los demás ---------- */
async function gasta(clave: string) {
  const { db } = base(), ref = db.doc(ruta.intento(huella(clave)));
  const espera = await db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() ?? { n: 0, hasta: 0 }, ya = Date.now();
    if (d.hasta > ya) return Math.ceil((d.hasta - ya) / 1000);
    const n = (d.en ?? 0) < ya - 86_400_000 ? 1 : d.n + 1;
    // Cada cinco fallos se espera más: 5 minutos, 30, 2 horas…
    const pausa = n % 5 === 0 ? [5, 30, 120][Math.min(n / 5, 3) - 1]! * 60_000 : 0;
    tx.set(ref, { n, en: ya, hasta: pausa ? ya + pausa : 0 });
    return 0;
  });
  if (espera) throw new Fallo('espera', `Demasiados intentos. Espera ${espera > 60 ? `${Math.ceil(espera / 60)} minutos` : `${espera} segundos`}`, { segundos: espera });
  return () => ref.delete();
}

/* ---------- Entrar con PIN en un móvil autorizado ---------- */
export interface Dispositivo { id: string; secreto: string }
const texto = (v: unknown, max = 200) => (typeof v === 'string' && v.length <= max ? v : '');

const ficha = async (uid: string) => {
  const { auth } = base();
  return auth.createCustomToken(uid);
};
export async function entrar(d: { uid?: unknown; pin?: unknown; dispositivo?: Partial<Dispositivo> }) {
  const { db, cfg } = base(), uid = texto(d.uid, 64), id = texto(d.dispositivo?.id, 64), sec = texto(d.dispositivo?.secreto);
  const mal = () => new Fallo('sesion', 'El PIN no es correcto');
  if (!/^[\w-]+$/.test(uid) || !/^[\w-]+$/.test(id)) throw mal();
  const [dis, s, p] = await db.getAll(db.doc(ruta.dispositivo(id)), db.doc(ruta.secreto(uid)), db.doc(ruta.persona(uid)));
  if (!dis!.exists || !iguales(dis!.data()!.secreto, huella(sec)) || !dis!.data()!.personas.includes(uid))
    throw new Fallo('permiso', 'Este móvil no está autorizado. Pide acceso desde la entrada');
  const libera = await gasta(`pin|${uid}|${id}`);
  if (!s!.data()?.pin || !(await compruebaPin(texto(d.pin, 6), s!.data() as { sal: string; pin: string }, cfg.clave))) throw mal();
  if (!p!.data()?.activa) throw new Fallo('permiso', 'Tu acceso está dado de baja');
  await libera();
  return { token: await ficha(uid) };
}

/* ---------- Invitación de un solo uso: solo para el primer jefe de proyecto, al montar la app ---------- */
export async function invita(uid: string, por: string) {
  const { db } = base(), codigo = azar(18);
  await db.doc(ruta.invitacion(huella(codigo))).set({ uid, por, en: new Date().toISOString(), caduca: Date.now() + 7 * 86_400_000, usada: false });
  return codigo;
}
async function invitacion(codigo: unknown) {
  const { db } = base(), ref = db.doc(ruta.invitacion(huella(texto(codigo, 64)))), i = (await ref.get()).data();
  if (!i || i.usada || i.caduca < Date.now()) throw new Fallo('noexiste', 'Esta invitación ya se ha usado o ha caducado. Pide acceso desde la entrada');
  return { ref, uid: i.uid as string, p: await persona(i.uid) };
}
export async function veInvitacion(d: { codigo?: unknown }) {
  const { p } = await invitacion(d.codigo);
  return { nombre: p.nombre, acceso: p.acceso, correo: p.correo };
}
export async function aceptaInvitacion(d: { codigo?: unknown; pin?: unknown; clave?: unknown; dispositivo?: Partial<Dispositivo> }) {
  const { db, cfg, auth } = base(), { ref, uid, p } = await invitacion(d.codigo);
  const pin = texto(d.pin, 6), clave = texto(d.clave);
  if (p.acceso === 'pin') { const f = pinFlojo(pin); if (f) throw new Fallo('datos', f); }
  else if (clave.length < 10) throw new Fallo('datos', 'La contraseña necesita al menos 10 caracteres');
  // Un móvil compartido suma personas; uno nuevo recibe su propia llave.
  let dis: Dispositivo = { id: texto(d.dispositivo?.id, 64), secreto: texto(d.dispositivo?.secreto) };
  const ya = /^[\w-]+$/.test(dis.id) ? (await db.doc(ruta.dispositivo(dis.id)).get()).data() : undefined;
  if (!ya || !iguales(ya.secreto, huella(dis.secreto))) dis = { id: azar(12), secreto: azar(32) };
  const nuevo = p.acceso === 'pin' ? await guardaPin(pin, cfg.clave) : null;
  await db.runTransaction(async (tx) => {
    const [i, a] = [(await tx.get(ref)).data(), (await tx.get(db.doc(ruta.dispositivo(dis.id)))).data()];
    if (i?.usada) throw new Fallo('noexiste', 'Esta invitación ya se ha usado');
    tx.update(ref, { usada: true, usadaEn: new Date().toISOString() });
    if (nuevo) {
      tx.set(db.doc(ruta.secreto(uid)), nuevo, { merge: true });
      tx.set(db.doc(ruta.dispositivo(dis.id)), { secreto: huella(dis.secreto), personas: [...new Set([...(a?.personas ?? []), uid])], en: new Date().toISOString() });
    }
  });
  if (p.acceso === 'correo') { await auth.updateUser(uid, { password: clave }); return { acceso: 'correo' as const, correo: p.correo }; }
  return { acceso: 'pin' as const, uid, nombre: p.nombre, dispositivo: dis, token: await ficha(uid) };
}

/* ---------- Segundo paso para aprobar, emitir y dar permisos ---------- */
export async function preparaSegundo(s: Sesion) {
  const { db, cfg } = base(), p = await persona(s.uid);
  if (p.segundo) throw new Fallo('estado', 'El segundo paso ya está activado');
  const secreto = secretoNuevo();
  await db.doc(ruta.secreto(s.uid)).set({ totpNuevo: cifra(secreto, cfg.clave) }, { merge: true });
  return { secreto, enlace: `otpauth://totp/Saidres:${encodeURIComponent(p.nombre)}?secret=${secreto}&issuer=Saidres` };
}
export async function confirmaSegundo(s: Sesion, d: { codigo?: unknown }) {
  const { db, cfg } = base(), ref = db.doc(ruta.secreto(s.uid)), p = await persona(s.uid);
  const libera = await gasta(`segundo|${s.uid}|${s.id}`);
  await db.runTransaction(async (tx) => {
    const x = (await tx.get(ref)).data(), guardado = p.segundo ? x?.totp : x?.totpNuevo;
    if (!guardado) throw new Fallo('estado', 'Activa antes el segundo paso');
    const paso = compruebaCodigo(descifra(guardado, cfg.clave), texto(d.codigo, 6), x?.paso ?? 0);
    if (paso === null) throw new Fallo('datos', 'El código no es correcto o ya se ha usado');
    tx.set(ref, { totp: guardado, totpNuevo: null, paso }, { merge: true });
    if (!p.segundo) tx.update(db.doc(ruta.persona(s.uid)), { segundo: true });
    tx.set(db.doc(ruta.sesion(s.id)), { uid: s.uid, hasta: Date.now() + 12 * 3_600_000 });
  });
  await libera();
  return { hecho: true };
}

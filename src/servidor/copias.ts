// Copia de seguridad de toda la base, cifrada y fuera de Google. El historial solo crece: los domingos
// va entero y el resto de días, lo nuevo desde esa copia. Todo lo demás va entero cada noche.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CollectionReference, Firestore, Query } from 'firebase-admin/firestore';
import { gunzipSync, gzipSync, strToU8, zipSync } from 'fflate';
import { diaDe, diaSemana, sumaDias } from '../comun/fechas.ts';
import type { Copias } from '../comun/tipos.ts';
import { base } from './base.ts';
import { cajonNetlify, copiasNube } from './nube.ts';
import { apVale } from './personas.ts';
import { Fallo } from './respuesta.ts';
import { exige, persona, type Sesion } from './sesion.ts';

export interface AlmacenCopias { pon(n: string, b: Uint8Array): Promise<void>; lee(n: string): Promise<Uint8Array>; lista(): Promise<{ nombre: string; bytes: number }[]>; quita(n: string): Promise<void> }
export type Fila = [ruta: string, datos: Record<string, unknown>];
const ESTADO = 'sistema/copias';
export const NOMBRE_COPIA = /^(completa|diaria)-\d{4}-\d{2}-\d{2}T\d{6}\.copia$/;
/** Claves y accesos: van en la copia cifrada y nunca en el archivo que se descarga. */
const PRIVADAS = ['secretos', 'sesiones', 'intentos', 'dispositivos', 'invitaciones'];
/** Lo que se pide para entrar y nadie ha aprobado todavía no va en ninguna: si se pierde, se vuelve a pedir. */
const PENDIENTE = /^(solicitudes\/|secretos\/sol-)/;
const SEMANAS = 14, DIARIAS = 14;

export function copiasLocales(carpeta: string): AlmacenCopias {
  const de = (n: string) => { if (!NOMBRE_COPIA.test(n)) throw new Fallo('datos', 'Copia no válida'); return join(carpeta, n); };
  return {
    async pon(n, b) { const p = de(n); await mkdir(carpeta, { recursive: true }); await writeFile(`${p}.parte`, b); await rename(`${p}.parte`, p); },
    lee: async (n) => new Uint8Array(await readFile(de(n)).catch(() => { throw new Fallo('noexiste', 'Esa copia no está'); })),
    async lista() { const l = (await readdir(carpeta).catch(() => [] as string[])).filter((n) => NOMBRE_COPIA.test(n)); return Promise.all(l.map(async (nombre) => ({ nombre, bytes: (await stat(join(carpeta, nombre))).size }))); },
    quita: (n) => rm(de(n)),
  };
}
function almacen(): AlmacenCopias {
  const { cfg } = base();
  return cfg.entorno === 'local' ? copiasLocales(cfg.copias) : copiasNube(cajonNetlify);
}

/* ---------- Leer y guardar ---------- */
/** Solo texto, números, listas y fichas. Si algún día se guarda otra cosa, la copia falla en vez de perderla. */
function revisa(v: unknown, donde: string): void {
  if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) return;
  if (Array.isArray(v)) return v.forEach((x) => revisa(x, donde));
  if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.values(v).forEach((x) => revisa(x, donde));
  throw new Error(`Dato que no se sabe copiar en ${donde}`);
}
async function todos(q: Query): Promise<Fila[]> {
  const l: Fila[] = [];
  for (let ult: FirebaseFirestore.QueryDocumentSnapshot | undefined; ;) {
    const d = (await (ult ? q.startAfter(ult) : q).limit(2000).get()).docs;
    for (const x of d) { const v = x.data(); revisa(v, x.ref.path); l.push([x.ref.path, v]); }
    if (d.length < 2000) return l;
    ult = d.at(-1);
  }
}
/** Las colecciones que cuelgan de una ficha se buscan por su nombre en toda la base: una lectura por ficha guardada y ninguna de más. */
const DENTRO = ['avisos', 'formas', 'versiones', 'emisiones'];
export async function leeTodo(db: Firestore, desde = ''): Promise<Fila[]> {
  const l: Fila[] = [], de = async (c: CollectionReference) => l.push(...(await todos(c.id === 'historial' && desde ? c.orderBy('en').startAt(desde) : c.orderBy('__name__'))));
  for (const c of await db.listCollections()) {
    await de(c);
    if (c.id === 'aeropuertos') for (const a of await c.listDocuments()) await Promise.all((await a.listCollections()).map(de));
  }
  for (const g of DENTRO) l.push(...(await todos(db.collectionGroup(g))).filter(([r]) => r.split('/').length > 4 || g === 'avisos'));
  return l.filter(([r]) => !PENDIENTE.test(r));
}
const llave = (clave: string) => createHash('sha256').update(`copia:${clave}`).digest();
export function empaqueta(l: Fila[], clave: string): Uint8Array {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', llave(clave), iv);
  return new Uint8Array(Buffer.concat([iv, c.update(gzipSync(strToU8(l.map((f) => JSON.stringify(f)).join('\n')))), c.final(), c.getAuthTag()]));
}
export function desempaqueta(b: Uint8Array, clave: string): Fila[] {
  const x = Buffer.from(b), d = createDecipheriv('aes-256-gcm', llave(clave), x.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(x.subarray(-16));
  const t = Buffer.from(gunzipSync(new Uint8Array(Buffer.concat([d.update(x.subarray(12, -16)), d.final()])))).toString('utf8');
  return t ? t.split('\n').map((f) => JSON.parse(f) as Fila) : [];
}
const hora = (n: string) => n.replace(/^\w+-|\.copia$/g, '');
const porHora = (l: { nombre: string; bytes: number }[]) => l.sort((a, b) => hora(b.nombre).localeCompare(hora(a.nombre)));

/** Hace la copia y la vuelve a leer: solo cuenta si se puede abrir y tiene lo mismo. */
export async function copia(a = almacen()): Promise<Copias> {
  const { db, cfg } = base(), en = new Date().toISOString(), er = db.doc(ESTADO), antes = (await er.get()).data() as Copias | undefined;
  try {
    const completa = !antes?.completa || diaSemana(diaDe(en)) === 7 && diaDe(antes.completa) < diaDe(en) || antes.completa < `${sumaDias(diaDe(en), -7)}T00`;
    const l = (await leeTodo(db, completa ? '' : antes!.completa)).filter(([r]) => r !== ESTADO), nombre = `${completa ? 'completa' : 'diaria'}-${en.slice(0, 19).replace(/:/g, '')}.copia`, b = empaqueta(l, cfg.clave);
    await a.pon(nombre, b);
    if (desempaqueta(await a.lee(nombre), cfg.clave).length !== l.length) throw new Error('La copia no se puede volver a leer');
    const n: Copias = { en, completa: completa ? en : antes!.completa, fichas: l.length, bytes: b.length, mal: '' };
    await er.set(n);
    const cs = porHora(await a.lista()), sobran = [...cs.filter((x) => x.nombre.startsWith('completa')).slice(SEMANAS), ...cs.filter((x) => x.nombre.startsWith('diaria')).slice(DIARIAS)];
    for (const x of sobran) await a.quita(x.nombre);
    return n;
  } catch (e) {
    await er.set({ ...(antes ?? { en: '', completa: '', fichas: 0, bytes: 0 }), mal: en });
    throw e;
  }
}
/** Junta la última copia con el historial de la completa en que se apoya. */
export async function reune(a: AlmacenCopias, clave: string, nombre?: string): Promise<{ nombre: string; filas: Fila[] }> {
  const cs = porHora(await a.lista()), x = nombre ? cs.find((c) => c.nombre === nombre) : cs[0];
  if (!x) throw new Fallo('noexiste', 'Todavía no hay ninguna copia');
  const m = new Map(desempaqueta(await a.lee(x.nombre), clave));
  if (x.nombre.startsWith('diaria')) {
    const c = cs.find((y) => y.nombre.startsWith('completa') && hora(y.nombre) < hora(x.nombre));
    if (!c) throw new Fallo('noexiste', 'Falta la copia completa en la que se apoya');
    for (const [r, v] of desempaqueta(await a.lee(c.nombre), clave)) if (r.includes('/historial/') && !m.has(r)) m.set(r, v);
  }
  return { nombre: x.nombre, filas: [...m] };
}

/* ---------- Desde la app ---------- */
/** Lleva los importes y los datos de todos los aeropuertos: solo el jefe de proyecto. El perfil no basta, porque lo reparte cualquiera que dé permisos. */
async function soloJefe(s: Sesion, ap: unknown) {
  if (!(await persona(s.uid)).direccion) throw new Fallo('permiso', 'Las copias son solo para el jefe de proyecto');
  await exige(s, apVale(ap), 'personas');
}
export async function lista(s: Sesion, d: { ap?: unknown }) {
  await soloJefe(s, d.ap);
  return { copias: porHora(await almacen().lista()).map((x) => ({ ...x, completa: x.nombre.startsWith('completa') })) };
}
export async function ahora(s: Sesion, d: { ap?: unknown }) {
  await soloJefe(s, d.ap);
  return copia();
}
/** Un zip con un archivo por colección, que se abre sin la app y sin claves. */
export async function descarga(s: Sesion, d: { ap?: unknown }) {
  await soloJefe(s, d.ap);
  const { nombre, filas } = await reune(almacen(), base().cfg.clave), g: Record<string, Record<string, unknown>> = {};
  for (const [r, v] of filas) if (!PRIVADAS.includes(r.split('/')[0]!)) (g[r.split('/').slice(0, -1).join('_')] ??= {})[r] = v;
  return { nombre: `Copia ${hora(nombre).slice(0, 10)}.zip`, zip: Buffer.from(zipSync(Object.fromEntries(Object.entries(g).map(([k, v]) => [`${k}.json`, strToU8(JSON.stringify(v, null, 1))])))).toString('base64') };
}

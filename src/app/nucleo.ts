// Estado de la app: quién ha entrado, qué ve y qué tiene pendiente de enviar.
import { onAuthStateChanged, signInWithCustomToken, signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { collection, disableNetwork, doc, enableNetwork, limit, onSnapshot, orderBy, query, where, type Query } from 'firebase/firestore';
import { useSyncExternalStore } from 'react';
import { hoy, sumaDias, type Dia } from '../comun/fechas.ts';
import { aplica, conPendientes, ErrorOp, type Datos, type EstadoAMano, type Operacion, type Quien, type TipoOp } from '../comun/operaciones.ts';
import { puede, type Miembro, type Modulo, type Permiso } from '../comun/permisos.ts';
import type { Aviso } from '../comun/avisos.ts';
import type { Aeropuerto, Trabajo } from '../comun/tipos.ts';
import { CFG_VEG, conTrabajos, type CfgVeg, type Zona } from '../comun/vegetacion.ts';
import { enviar, FalloApi, pide } from './api.ts';
import { Cola, type Archivo, type Envio } from './cola.ts';
import { auth, confirmaCorreo, db, olvida } from './firebase.ts';
import type { Icono } from './iconos.tsx';

export interface Yo { uid: string; nombre: string; acceso: 'pin' | 'correo'; aeropuertos: string[]; segundo?: boolean; direccion?: boolean }
export interface Compa extends Miembro { uid: string }
export interface Toast { id: number; texto: string; icono: Icono; accion?: { nombre: string; haz: () => void; /** El trabajo del que se habla: al deshacer con el teclado, el foco va a su tarjeta */ id?: string; /** Lo que se deshace, si son varios: «4 trabajos» */ que?: string; /** Afecta a varios: da más tiempo a mirar el resultado antes de decidir */ larga?: boolean }; fijo?: boolean }
export type Tema = 'auto' | 'claro' | 'oscuro';
export interface Estado {
  fase: 'arranque' | 'fuera' | 'dentro' | 'sinacceso';
  yo: Yo | null;
  ap: string;
  aeropuertos: Record<string, Aeropuerto>;
  fichas: Record<string, Miembro>;
  equipo: Compa[];
  crudos: Record<string, Trabajo>;
  carga: 'cargando' | 'lista' | 'error';
  /** De qué módulos de este aeropuerto se tiene la lista entera, venga del servidor o de la memoria. Lo creado aquí o abierto suelto no cuenta */
  leidos: Modulo[];
  /** El plano del aeropuerto: null mientras se lee o si no tiene vegetación */
  zonas: Zona[] | null;
  cfgVeg: CfgVeg;
  /** Trabajos buscados que no existen o no se pueden ver */
  faltan: string[];
  avisos: (Aviso & { id: string })[];
  /** De los «Te asignan» sin ver cuyo trabajo no está cargado: ¿sigue siendo tuyo? Sin apuntar, aún no se sabe */
  sigueMio: Record<string, boolean>;
  envios: Envio[];
  confirmados: { op: Operacion; version: number }[];
  hoy: Dia;
  enLinea: boolean;
  /** Hay red, pero lo que se ve del aeropuerto lleva un rato saliendo de la memoria: el servidor no contesta */
  memoria: boolean;
  /** Última vez que el servidor ha dicho cómo están los trabajos */
  visto: string;
  tema: Tema;
  toast: Toast | null;
  segundo: { alta: boolean; fin: (ok: boolean) => void } | null;
  /** Sube al pulsar «Reintentar»: lo que lee cada pantalla por su cuenta también se vuelve a pedir */
  vuelta: number;
}
export const guarda = { lee: (k: string) => { try { return localStorage.getItem(`saidres-${k}`); } catch { return null; } }, pon: (k: string, v: string) => { try { localStorage.setItem(`saidres-${k}`, v); } catch { /* sin sitio: no es grave */ } } };
/** El aeropuerto que se ve es de cada pestaña: recargar una no la lleva al de otra. Una nueva abre en el último elegido. */
const suyo = { lee: () => { try { return sessionStorage.getItem('saidres-ap'); } catch { return null; } }, pon: (ap: string) => { try { sessionStorage.setItem('saidres-ap', ap); } catch { /* sin almacén, el último elegido */ } } };

let e: Estado = {
  fase: 'arranque', yo: null, ap: suyo.lee() || guarda.lee('ap') || '', aeropuertos: {}, fichas: {}, equipo: [], crudos: {}, carga: 'cargando', leidos: [], zonas: null, cfgVeg: CFG_VEG, faltan: [], avisos: [], sigueMio: {}, envios: [], confirmados: [],
  hoy: hoy(), enLinea: navigator.onLine, memoria: false, visto: '', tema: (guarda.lee('tema') as Tema) ?? 'auto', toast: null, segundo: null, vuelta: 0,
};
const oyen = new Set<() => void>();
export function pon(c: Partial<Estado>) { e = { ...e, ...c }; for (const f of oyen) f(); }
export const lee = () => e;
/** Avisa de cada cambio, fuera de una pantalla. */
export const oye = (f: () => void) => { oyen.add(f); };
export const useEstado = () => useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f); }, lee);

/* ---------- Avisos breves ---------- */
let reloj: ReturnType<typeof setTimeout>, cuenta = () => {};
/** `fijo`: no se va solo, hasta que se toca o sale otro. */
export function di(texto: string, icono: Icono = 'ok', accion?: Toast['accion'], fijo = false) {
  clearTimeout(reloj);
  const id = Date.now() + Math.random();
  pon({ toast: { id, texto, icono, ...(accion && { accion }), ...(fijo && { fijo }) } });
  cuenta = () => { clearTimeout(reloj); if (!fijo) reloj = setTimeout(() => lee().toast?.id === id && pon({ toast: null }), accion ? (accion.larga ? 15_000 : 6000) : Math.max(icono === 'alerta' ? 6000 : 2800, texto.length * 70)); };
  cuenta();
}
/** Con el ratón o el foco encima el aviso espera; al quitarlo vuelve a contar. */
export const paraToast = () => clearTimeout(reloj);
export const sigueToast = () => cuenta();
export const callaToast = () => pon({ toast: null });

/* ---------- Tema ---------- */
const oscuro = matchMedia('(prefers-color-scheme:dark)');
function pinta() {
  const t = e.tema === 'auto' ? (oscuro.matches ? 'oscuro' : 'claro') : e.tema;
  document.documentElement.dataset.tema = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'oscuro' ? '#101D17' : '#FFFFFF');
}
oscuro.addEventListener('change', pinta);
export function ponTema(tema: Tema) { guarda.pon('tema', tema); pon({ tema }); pinta(); }
pinta();

/* ---------- Permisos y vista ---------- */
export const ficha = (s: Estado = e): Miembro | null => s.fichas[s.ap] ?? null;
export const puedo = (p: Permiso, s: Estado = e) => puede(ficha(s), p);
/** El jefe de proyecto que montó la app. No es el perfil: ese lo reparte cualquiera que dé permisos. */
export const manda = (s: Estado = e) => !!s.yo?.direccion;
export const quien = (s: Estado = e): Quien => ({ uid: s.yo?.uid ?? '', nombre: ficha(s)?.nombre ?? s.yo?.nombre ?? '', miembro: ficha(s) });

export interface Vista extends Trabajo { porEnviar: number; rechazados: number }
let memo: { claves: unknown[]; v: Vista[]; bajas: Vista[] } = { claves: [], v: [], bajas: [] };
/** Lo guardado en el servidor con lo pendiente de enviar aplicado encima. */
export function trabajos(s: Estado = e): Vista[] {
  const claves = [s.crudos, s.envios, s.confirmados, s.fichas, s.ap];
  if (claves.every((c, i) => c === memo.claves[i])) return memo.v;
  const q = quien(s), por: Record<string, { ops: Operacion[]; n: number; mal: number }> = {};
  const de = (id: string) => (por[id] ??= { ops: [], n: 0, mal: 0 });
  for (const c of s.confirmados) if (c.op.ap === s.ap && (s.crudos[c.op.trabajo]?.version ?? 0) < c.version) de(c.op.trabajo).ops.push(c.op);
  for (const x of s.envios) if (x.op.ap === s.ap) { const d = de(x.op.trabajo); d.ops.push(x.op); d.n++; if (x.estado === 'rechazado') d.mal++; }
  const v: Vista[] = [], bajas: Vista[] = [];
  for (const id of new Set([...Object.keys(s.crudos), ...Object.keys(por)])) {
    const p = por[id], t = p ? conPendientes(s.crudos[id] ?? null, p.ops, q) : s.crudos[id]!;
    if (t) (t.baja ? bajas : v).push({ ...t, porEnviar: p?.n ?? 0, rechazados: p?.mal ?? 0 });
  }
  memo = { claves, v, bajas };
  return v;
}
let memoZ: { claves: unknown[]; v: Zona[] | null } = { claves: [], v: null };
/** Las zonas con lo que se acaba de hacer, esté enviado o no. */
export function zonas(s: Estado = e): Zona[] | null {
  const T = trabajos(s), claves = [s.zonas, T];
  if (!claves.every((c, i) => c === memoZ.claves[i])) memoZ = { claves, v: s.zonas && conTrabajos(s.zonas, T).filter((z) => !z.baja).sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true })) };
  return memoZ.v;
}
/** Este aeropuerto (o ese módulo) no se ha leído nunca en este aparato: no hay cifra que dar, ni siquiera un cero, aunque se haya creado algo aquí. */
export const sinLeer = (s: Estado = e, mod?: Modulo) => { const M = ficha(s)?.modulos ?? []; return s.carga !== 'cargando' && (mod ? M.includes(mod) && !s.leidos.includes(mod) : M.length > 0 && !M.some((x) => s.leidos.includes(x))); };
/** Lo creado en este aparato que aún no viene en ninguna lista leída. */
export const deAqui = (s: Estado = e, mod?: Modulo) => trabajos(s).filter((t) => !s.crudos[t.id] && (!mod || t.modulo === mod));
export const zona = (id: string, s: Estado = e) => zonas(s)?.find((z) => z.id === id);
export const trabajo = (id: string, s: Estado = e) => trabajos(s).find((t) => t.id === id);
/** Lo dado de baja no sale en ninguna lista, pero se puede ver y recuperar. */
export const trabajoDeBaja = (id: string, s: Estado = e) => { trabajos(s); return memo.bajas.find((t) => t.id === id); };

/* ---------- De qué aeropuerto es cada trabajo ---------- */
// Se puede cambiar de aeropuerto con algo a medio guardar: cada cosa va al suyo, no al que se esté viendo.
const deAp = new Map<string, string>(), dejados = new Map<string, { crudos: Record<string, Trabajo>; conf: Estado['confirmados'] }>();
/** Lo llama quien lee trabajos: de qué aeropuerto son. */
export function apunta(ap: string, ids: Iterable<string>) { for (const id of ids) deAp.set(id, ap); }
/** El aeropuerto de un trabajo. De lo que no se sabe, el que se está viendo ahora: hay que preguntarlo al empezar, antes de esperar a nada. */
export const apDe = (id: string) => deAp.get(id) ?? e.ap;
const dejado = (ap: string) => dejados.get(ap) ?? dejados.set(ap, { crudos: {}, conf: [] }).get(ap)!;
/** Al irse de un aeropuerto se guarda cómo estaba, para acabar lo que estuviera a medias y para seguir viéndolo igual al volver. */
function deja(ap: string) { Object.assign(dejado(ap).crudos, e.crudos); for (const c of e.confirmados) dejado(c.op.ap).conf.push(c); }
/** Un trabajo de cualquier aeropuerto, con lo pendiente encima. */
export function trabajoEn(id: string, ap = apDe(id)): Vista | null {
  const aqui = ap === e.ap ? (trabajo(id) ?? trabajoDeBaja(id)) : undefined;
  if (aqui) return aqui;
  const d = dejados.get(ap), era = d?.crudos[id] ?? null, E = e.envios.filter((x) => x.op.ap === ap && x.op.trabajo === id);
  const t = conPendientes(era, [...[...(d?.conf ?? []), ...e.confirmados].filter((c) => c.op.ap === ap && c.op.trabajo === id && c.version > (era?.version ?? 0)).map((c) => c.op), ...E.map((x) => x.op)], quien({ ...e, ap }));
  return t && { ...t, porEnviar: E.length, rechazados: E.filter((x) => x.estado === 'rechazado').length };
}

/* ---------- Escribir: todo pasa por la cola ---------- */
let cola: Cola | null = null;
export const nuevoId = () => crypto.randomUUID();
/** Devuelve el identificador del envío, o null si no se puede hacer (y lo dice). Va al aeropuerto del trabajo; al crear uno después de esperar a algo, hay que decir cuál (`ap`). */
export async function opera<T extends TipoOp>(tipo: T, idTrabajo: string, datos: Datos[T], archivo?: Archivo, ap = apDe(idTrabajo)): Promise<string | null> {
  const op = { id: nuevoId(), ap, trabajo: idTrabajo, tipo, datos, momento: new Date().toISOString() } as unknown as Operacion;
  try {
    const t = trabajoEn(idTrabajo, ap), r = aplica(t, op, quien({ ...e, ap }), op.momento);
    if (t && r.trabajo === t && !r.cambios.length) return op.id;
    if (!cola) throw new Error('Vuelve a entrar');
    deAp.set(idTrabajo, ap);
    await cola.mete(op, archivo, r.trabajo.modulo, { titulo: r.trabajo.titulo, ...(r.trabajo.numero && { numero: r.trabajo.numero }) });
    if (tipo === 'crear') diSiNo(op.id);
    return op.id;
  } catch (x) {
    di(x instanceof ErrorOp ? x.message : 'No se ha podido guardar en el móvil. Libera espacio y repite', 'alerta');
    return null;
  }
}
/** Quita lo de completar. Si ya había salido, lo reabre y lo deja como estaba (`era`): estado, motivo, técnicos y día apuntado. */
export async function deshaz(idOp: string, idTrabajo: string, era: Vista) {
  if (await cola?.retira(idOp)) return;
  if ((await opera('reabrir', idTrabajo, { motivo: 'Deshacer', deshacer: { hecho: era.hecho ?? '', libre: !Object.keys(era.tecnicos).length } })) && (era.motivo || era.estado !== 'previsto')) await opera('estado', idTrabajo, { estado: era.estado as EstadoAMano, antes: 'previsto', ...(era.motivo && { motivo: era.motivo }) });
}
/** Hay red y aun así algo no ha salido a la primera: no hay salida a Internet o el servidor no puede. */
export const atascado = (s: Estado = e) => s.enLinea && s.envios.some((x) => x.estado === 'espera' && x.intentos > 0);
/** ¿Sale ya lo que se guarda? Si no, se dice que se enviará solo. */
export const conRed = (s: Estado = e) => s.enLinea && !atascado(s);
/** Espera un momento a que un envío llegue, para no decir «enviado» de algo que sigue aquí. `mal`: el servidor no lo ha querido. */
export function haSalido(idOp: string, ms = 6000): Promise<'si' | 'no' | 'mal'> {
  return new Promise((fin) => {
    const mira = () => { const x = e.envios.find((y) => y.op.id === idOp); if (!x) acaba('si'); else if (x.estado === 'rechazado') acaba('mal'); else if (!conRed()) acaba('no'); }, acaba = (r: 'si' | 'no' | 'mal') => { clearTimeout(t); oyen.delete(mira); fin(r); }, t = setTimeout(() => acaba('no'), ms);
    oyen.add(mira); mira();
  });
}
/** Lo nuevo se da por creado al momento: si el servidor no lo quiere, se corrige en cuanto contesta. */
export const diSiNo = (idOp: string) => void haSalido(idOp, 30_000).then((r) => r === 'mal' && di('No se ha aceptado. Míralo en Envíos', 'alerta'));
export const reintenta = (idTrabajo?: string) => cola?.reintenta(idTrabajo);
/** En un choque: poner lo mío, sabiendo ya lo que hay. */
export const ponLoMio = (x: Envio) => cola?.reintenta(x.op.trabajo, (op) => {
  if (op.id !== x.op.id || !x.conflictos) return op;
  const actual = x.conflictos[0]?.actual;
  if (op.tipo === 'editar' || op.tipo === 'parte') return { ...op, datos: { ...op.datos, antes: { ...op.datos.antes, ...Object.fromEntries(x.conflictos.map((c) => [c.campo, c.actual])) } } } as Operacion;
  if (op.tipo === 'estado') return { ...op, datos: { ...op.datos, antes: actual as never } };
  if (op.tipo === 'tabla') { const c = { ...op.datos.cambios }; for (const x2 of x.conflictos) if (c[x2.campo]) c[x2.campo] = { ...c[x2.campo]!, antes: x2.actual as number | string | null }; return { ...op, datos: { ...op.datos, cambios: c } }; }
  if (op.tipo === 'pintar') return { ...op, datos: { ...op.datos, antes: String(actual ?? '') } };
  if (op.tipo === 'responder') return { ...op, datos: { ...op.datos, antes: actual as number | string | null } };
  return op;
});
export const descarta = (x: Envio) => cola?.retira(x.op.id);
export const fotoLocal = (archivo: string) => cola?.archivo(archivo) ?? Promise.resolve(undefined);

/* ---------- Leer ---------- */
const sueltos = new Set<string>();
let uneSuelto: (id: string, ya?: Trabajo) => void = () => {};
/** Deja a mano un trabajo que ya se ha leído en otra lista, para poder cambiarlo. Ahí se queda, lleguen las listas que lleguen, hasta que conteste su propia lectura. */
export function conoce(t: Trabajo) { const ap = apDe(t.id); if (ap !== e.ap) { dejado(ap).crudos[t.id] ??= t; return; } uneSuelto(t.id, e.crudos[t.id] ? undefined : t); }
/** Trae un trabajo que no está entre los recientes: del histórico, de un aviso o de un enlace. */
export const trae = (id: string) => uneSuelto(id);
/** Lo abierto que se lleva encima: hasta dentro de estos días. Las incidencias y los avisos de más adelante los trae `usaLejanas` (vivo.ts). */
export const HORIZONTE = 14;
export const ATRAS = 7;
/** Lo abierto de más allá del horizonte, tal cual lo da el servidor. Va aparte de lo que trae cada lista, para que ninguna lo quite al contestar. */
let lejanas: Record<string, Trabajo> = {}, junta = () => {};
export function ponLejanas(ap: string, l: Trabajo[]) { if (ap !== e.ap) return; lejanas = Object.fromEntries(l.map((t) => [t.id, t])); apunta(ap, Object.keys(lejanas)); junta(); }
/** Lo que se espera al servidor antes de decir que algo no llega. */
export const ESPERA = 10_000;
let cortes: (() => void)[] = [], cortesAp: (() => void)[] = [], claveAp = '';
const corta = (l: (() => void)[]) => { for (const f of l.splice(0)) f(); };

/** Un trabajo puede venir en varias listas y ser viejo en una: vale el último que dio el servidor. */
function une(l: Record<string, Trabajo>[]) { const r: Record<string, Trabajo> = {}; for (const x of l) for (const id in x) if (!((r[id]?.version ?? 0) > x[id]!.version)) r[id] = x[id]!; return r; }

function escuchaAeropuerto() {
  const s = e, m = ficha(s), clave = [s.yo?.uid, s.ap, s.hoy, m?.activo, m?.modulos.join(), puede(m, 'planificar')].join('|');
  if (clave === claveAp) return;
  const deAntes = claveAp.split('|')[1], mismoAp = deAntes === s.ap;
  if (deAntes && !mismoAp) deja(deAntes);
  // Al cambiar el día o los permisos se vuelve a leer todo, también lo que se había traído suelto.
  const siguen = mismoAp ? [...sueltos] : [];
  claveAp = clave;
  corta(cortesAp);
  // Lo del otro se quita siempre, también si aquí aún no se sabe qué puede ver.
  if (!mismoAp) lejanas = {};
  // Lo confirmado que las listas aún no traían vuelve con su aeropuerto: sin él se vería, y se corregiría, lo de antes.
  const conf = mismoAp ? [] : dejado(s.ap).conf.splice(0).filter((c) => (dejado(s.ap).crudos[c.op.trabajo]?.version ?? 0) < c.version);
  if (!mismoAp) suyo.pon(s.ap);
  if (!mismoAp) pon({ crudos: {}, leidos: [], equipo: [], confirmados: conf, faltan: [], zonas: null, cfgVeg: CFG_VEG, visto: /^20/.exec(guarda.lee(`visto-${s.yo?.uid}-${s.ap}`) ?? '')?.input ?? '' });
  if (!s.yo || !m?.activo) return;
  const raiz = collection(db, `aeropuertos/${s.ap}/trabajos`), trozos: Record<string, Record<string, Trabajo>> = {}, faltan = new Set<string>();
  pon({ carga: m.modulos.length ? 'cargando' : 'lista', memoria: false });
  // Lo guardado sale primero y casi siempre dura un momento. Si pasa la espera y sigue ahí, se dice; en cuanto contesta el servidor, se quita.
  const guardados = new Set<string>();
  let tarda: ReturnType<typeof setTimeout> | undefined;
  const mira = (k: string, guardado: boolean) => {
    if (guardado) guardados.add(k); else guardados.delete(k);
    if (guardados.size) { tarda ??= setTimeout(() => pon({ memoria: true }), ESPERA); return; }
    clearTimeout(tarda); tarda = undefined;
    if (e.memoria) pon({ memoria: false });
  };
  cortesAp.push(() => clearTimeout(tarda));
  const leidos = () => { const l = m.modulos.filter((x) => e.leidos.includes(x) || ![`${x}-a`, `${x}-c`].some((k) => faltan.has(k) || !trozos[k])); return l.length === e.leidos.length ? e.leidos : l; };
  junta = () => pon({ leidos: leidos(), crudos: une([lejanas, ...Object.values(trozos)]), ...(!faltan.size && { carga: 'lista' as const }) });
  const oye = (k: string, q: Query) => {
    faltan.add(k);
    cortesAp.push(onSnapshot(q, { includeMetadataChanges: true }, (d) => {
      mira(k, d.metadata.fromCache);
      trozos[k] = Object.fromEntries(d.docs.map((x) => [x.id, x.data() as Trabajo]));
      apunta(s.ap, Object.keys(trozos[k]!));
      // Una lista vacía que sale de la memoria del móvil no significa «no hay trabajos».
      if (!d.metadata.fromCache || d.size || guarda.lee(`visto-${s.yo!.uid}-${s.ap}`)) faltan.delete(k);
      if (!d.metadata.fromCache && !faltan.size) { e = { ...e, visto: new Date().toISOString() }; guarda.pon(`visto-${s.yo!.uid}-${s.ap}`, e.visto); }
      junta();
      const v = e.confirmados.filter((c) => (e.crudos[c.op.trabajo]?.version ?? 0) < c.version);
      if (v.length !== e.confirmados.length) pon({ confirmados: v });
    }, () => pon({ carga: 'error' })));
  };
  for (const mod of m.modulos) {
    oye(`${mod}-a`, query(raiz, where('modulo', '==', mod), where('abierto', '==', true), where('previsto', '<=', sumaDias(s.hoy, HORIZONTE))));
    oye(`${mod}-c`, query(raiz, where('modulo', '==', mod), where('cerrado', '>=', sumaDias(s.hoy, -ATRAS))));
  }
  if (m.modulos.includes('vegetacion')) {
    cortesAp.push(onSnapshot(collection(db, `aeropuertos/${s.ap}/zonas`), { includeMetadataChanges: true }, (d) => { mira('zonas', d.metadata.fromCache); if (d.size || !d.metadata.fromCache) pon({ zonas: d.docs.map((x) => x.data() as Zona) }); }, () => {}));
    cortesAp.push(onSnapshot(doc(db, `aeropuertos/${s.ap}/config/vegetacion`), (d) => { if (d.exists()) pon({ cfgVeg: { ...CFG_VEG, ...(d.data() as CfgVeg) } }); }, () => {}));
  }
  const t = setTimeout(() => faltan.size && pon({ carga: 'error' }), ESPERA);
  cortesAp.push(() => clearTimeout(t));
  cortesAp.push(() => { sueltos.clear(); });
  uneSuelto = (id, ya) => {
    const k = `uno-${id}`;
    if (ya && !trozos[k]) { trozos[k] = { [id]: ya }; junta(); }
    if (sueltos.has(id)) return;
    sueltos.add(id);
    const no = () => { if (trozos[k]) { delete trozos[k]; junta(); } pon({ faltan: [...e.faltan, id] }); };
    cortesAp.push(onSnapshot(doc(raiz, id), (x) => { if (x.exists()) { apunta(s.ap, [id]); trozos[k] = { [id]: x.data() as Trabajo }; junta(); } else if (!x.metadata.fromCache) no(); }, no));
  };
  for (const id of siguen) uneSuelto(id, e.crudos[id]);
  // Lo que con conexión no ha venido en ninguna lista ya no está en ellas (mientras tanto alguien lo ha dado de baja): se deja de enseñar.
  const tc = setTimeout(() => { if (conf.length && e.enLinea && e.carga === 'lista') pon({ confirmados: e.confirmados.filter((c) => !conf.includes(c) || e.crudos[c.op.trabajo]) }); }, ESPERA);
  cortesAp.push(() => clearTimeout(tc));
  cortesAp.push(onSnapshot(collection(db, `aeropuertos/${s.ap}/miembros`), (d) => pon({ equipo: d.docs.map((x) => ({ uid: x.id, ...(x.data() as Miembro) })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }), () => {}));
}
/** Cambia de aeropuerto. El «Deshacer» que estuviera a la vista es del otro: se quita con él. */
export function ponAp(ap: string) { guarda.pon('ap', ap); if (ap !== e.ap && !e.toast?.fijo) callaToast(); pon({ ap }); escuchaAeropuerto(); }
/** «Reintentar» y «Actualizar». Apagar y encender la red llama al servidor ya; por su cuenta, la base de datos puede esperar un minuto. */
export function vuelveACargar() { deja(e.ap); void disableNetwork(db).then(() => enableNetwork(db)); claveAp = ''; escuchaAeropuerto(); pon({ vuelta: e.vuelta + 1 }); void cola?.procesa(true); }

/** «Te asignan» algo que está fuera de lo que se lleva encima (más allá de dos semanas, o en el otro aeropuerto): se mira ese trabajo, una vez cada uno y mientras el aviso esté sin ver, para no decirlo si ya se le ha quitado. */
const mirados = new Map<string, () => void>();
let miradas: unknown[] = [];
function miraAsignados() {
  const claves = [e.avisos, e.crudos, e.carga, e.ap, e.yo];
  if (claves.every((c, i) => c === miradas[i])) return;
  miradas = claves;
  const uid = e.yo?.uid ?? '', l = new Map(e.avisos.filter((a) => a.tipo === 'asignado' && e.yo?.aeropuertos.includes(a.ap)).map((a) => [a.trabajo, a]));
  for (const [id, corta] of mirados) if (!l.has(id)) { corta(); mirados.delete(id); }
  // Lo de aquí, cuando han llegado las listas: casi todo viene en ellas.
  for (const [id, a] of l) if (!mirados.has(id) && (a.ap !== e.ap || (e.carga === 'lista' && !e.crudos[id]))) mirados.set(id, onSnapshot(doc(db, `aeropuertos/${a.ap}/trabajos/${id}`), (x) => { if (x.exists() || !x.metadata.fromCache) { const t = x.data() as Trabajo | undefined; pon({ sigueMio: { ...e.sigueMio, [id]: !!t && !t.baja && !!t.tecnicos[uid] } }); } }, () => {}));
}
oye(miraAsignados);

function escuchaPersona(uid: string) {
  const vistos = new Set<string>();
  cortes.push(() => { for (const f of mirados.values()) f(); mirados.clear(); miradas = []; });
  cortes.push(onSnapshot(query(collection(db, `personas/${uid}/avisos`), orderBy('en', 'desc'), limit(60)), (d) => pon({ avisos: d.docs.map((x) => ({ ...(x.data() as Aviso), id: x.id })) }), () => {}));
  cortes.push(onSnapshot(doc(db, `personas/${uid}`), (d) => {
    const p = d.data() as (Omit<Yo, 'uid'> & { activa: boolean }) | undefined;
    if (!p) { if (!d.metadata.fromCache) pon({ fase: 'sinacceso' }); return; }
    if (!p.activa) return pon({ fase: 'sinacceso' });
    const ap = p.aeropuertos.includes(e.ap) ? e.ap : (p.aeropuertos[0] ?? '');
    pon({ yo: { ...p, uid }, ap, ...(!ap && { fase: 'sinacceso' as const }) });
    for (const a of p.aeropuertos) if (!vistos.has(a)) {
      vistos.add(a);
      cortes.push(onSnapshot(doc(db, `aeropuertos/${a}/miembros/${uid}`), (x) => {
        const m = x.data() as Miembro | undefined;
        if (m) pon({ fichas: { ...e.fichas, [a]: m } });
        if (m?.activo && a === e.ap) pon({ fase: 'dentro' });
        escuchaAeropuerto();
      }, () => {}));
      cortes.push(onSnapshot(doc(db, `aeropuertos/${a}`), (x) => x.exists() && pon({ aeropuertos: { ...e.aeropuertos, [a]: x.data() as Aeropuerto } }), () => {}));
    }
    escuchaAeropuerto();
  }, () => pon({ fase: 'sinacceso' })));
}
onAuthStateChanged(auth, async (u) => {
  corta(cortes); corta(cortesAp); claveAp = ''; deAp.clear(); dejados.clear();
  if (!u) { cola = null; return pon({ fase: saliendo ? 'arranque' : 'fuera', yo: null, envios: [], avisos: [], sigueMio: {}, crudos: {}, fichas: {} }); }
  const mia = new Cola(u.uid, enviar, async () => { const l = await mia.lista().catch(() => null); if (l && cola === mia) pon({ envios: l }); },
    (x, c) => pon({ confirmados: [...e.confirmados, { op: x.op, version: c.version }] }));
  cola = mia;
  pon({ fase: 'arranque', envios: await mia.lista().catch(() => []) });
  void mia.procesa();
  void navigator.storage?.persist?.();
  escuchaPersona(u.uid);
});

/* ---------- Red y día ---------- */
const red = () => { pon({ enLinea: navigator.onLine, ...(!navigator.onLine && e.enLinea && e.visto && { visto: new Date().toISOString() }) }); if (navigator.onLine) void cola?.procesa(true); };
addEventListener('online', red);
addEventListener('offline', red);
const despierta = () => { if (document.visibilityState !== 'visible') return; if (hoy() !== e.hoy) { pon({ hoy: hoy() }); escuchaAeropuerto(); } void cola?.procesa(true); };
document.addEventListener('visibilitychange', despierta);
setInterval(() => hoy() !== e.hoy && despierta(), 30_000);

/* ---------- Entrar y salir ---------- */
/** El móvil autorizado y quién entra en él. `pide`: la solicitud que espera respuesta de la oficina. */
export interface Movil { id: string; secreto: string; personas: { uid: string; nombre: string; donde?: string }[]; pide?: { id: string; nombre: string; codigo: string } }
export const movil = (): Movil | null => { try { return JSON.parse(guarda.lee('movil') ?? 'null'); } catch { return null; } };
const ponMovil = (m: Movil) => guarda.pon('movil', JSON.stringify(m));
/** `ya`: ese correo tenía cuenta y sigue con su contraseña. `mandado`: le ha salido el correo para confirmarlo. */
export async function pideConCorreo(nombre: string, correo: string, clave: string) {
  await pide('solicitud', { nombre, correo, clave });
  // Siempre, también al repetirla: si la primera vez se cortó aquí, el correo no llegó a salir.
  return await confirmaCorreo(correo, clave);
}
export async function pideConMovil(nombre: string, pin: string) {
  const m = movil(), r = await pide<{ id: string; codigo: string; dispositivo: { id: string; secreto: string } }>('solicitud', { nombre, pin, ...(m && { dispositivo: { id: m.id, secreto: m.secreto } }) });
  // Si el servidor ha dado una llave nueva, la de antes ya no valía, ni quien entraba con ella.
  ponMovil({ ...r.dispositivo, personas: m?.id === r.dispositivo.id ? m.personas : [], pide: { id: r.id, nombre, codigo: r.codigo } });
}
/** Pregunta por la solicitud de este móvil. Aprobada, la persona queda en su lista. */
export async function miraSolicitud(): Promise<{ estado: 'espera' | 'no' } | { estado: 'dada'; uid: string }> {
  const m = movil();
  if (!m?.pide) return { estado: 'no' };
  const r = await pide<{ estado: 'espera' | 'no' } | { estado: 'dada'; uid: string; nombre: string; donde: string }>('solicitud/estado', { id: m.pide.id, dispositivo: { id: m.id, secreto: m.secreto } });
  if (r.estado === 'espera') return r;
  const { pide: _, ...resto } = m;
  ponMovil(r.estado === 'dada' ? { ...resto, personas: [...m.personas.filter((p) => p.uid !== r.uid), { uid: r.uid, nombre: r.nombre, donde: r.donde }] } : resto);
  return r;
}
export async function entraConPin(uid: string, pin: string) {
  const m = movil(), r = await pide<{ token: string }>('entrar', { uid, pin, dispositivo: { id: m?.id, secreto: m?.secreto } });
  await signInWithCustomToken(auth, r.token);
}
export async function entraConCorreo(correo: string, clave: string) {
  try { await signInWithEmailAndPassword(auth, correo.trim(), clave); } catch (x) {
    const c = (x as { code?: string }).code ?? '';
    throw new FalloApi('sesion', c.includes('network') ? 'No hay conexión' : c.includes('too-many') ? 'Demasiados intentos. Espera unos minutos' : c.includes('disabled') ? 'Tu acceso está dado de baja' : 'El correo o la contraseña no son correctos');
  }
}
/** Dice si ha salido. En la entrada no se enseña, para no contar qué correos tienen cuenta; a la oficina, sí. */
export const recuerdaClave = (correo: string) => sendPasswordResetEmail(auth, correo.trim()).then(() => true, () => false);
export async function aceptaInvitacion(codigo: string, d: { pin?: string; clave?: string }): Promise<void> {
  const m = movil();
  const r = await pide<{ acceso: string; correo: string; uid: string; nombre: string; token: string; dispositivo: { id: string; secreto: string } }>('invitacion/aceptar', { codigo, ...d, ...(m && { dispositivo: { id: m.id, secreto: m.secreto } }) });
  if (r.acceso === 'correo') return entraConCorreo(r.correo, d.clave!);
  const otras = m?.id === r.dispositivo.id ? m.personas.filter((p) => p.uid !== r.uid) : [];
  ponMovil({ ...r.dispositivo, personas: [...otras, { uid: r.uid, nombre: r.nombre }] });
  await signInWithCustomToken(auth, r.token);
}
/** Hasta que la app se recarga no se enseña la entrada: se perderían las primeras cifras del PIN. */
let saliendo = false;
export async function sal() {
  saliendo = true;
  corta(cortes); corta(cortesAp);
  await cola?.cierra().catch(() => {});
  await olvida().catch(() => {});
  guarda.pon('enteros', '');
  location.hash = '';
  location.reload();
}

/* ---------- Segundo paso ---------- */
/** Pide al servidor algo delicado. Si hace falta confirmar con el código, lo pide y repite. */
export async function pideSeguro<T>(que: string, d: unknown): Promise<T> {
  try { return await pide<T>(que, d); } catch (x) {
    if (!(x instanceof FalloApi) || x.motivo !== 'segundo') throw x;
    const ok = await new Promise<boolean>((fin) => pon({ segundo: { alta: !e.yo?.segundo, fin } }));
    pon({ segundo: null });
    if (!ok) throw new FalloApi('cancelado', 'No se ha confirmado');
    return pide<T>(que, d);
  }
}

// Lecturas en directo que solo necesita una pantalla: se abren al entrar y se cierran al salir.
import { collection, doc, getDocs, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { FalloApi, sube } from './api.ts';
import { tipoDe } from '../comun/albaranes.ts';
import { db } from './firebase.ts';
import { direccionTipo, reduce } from './fotos.ts';
import type { Tipo } from '../comun/fichas.ts';
import type { Modulo } from '../comun/permisos.ts';
import type { Trabajo } from '../comun/tipos.ts';
import { di, ESPERA, lee, nuevoId, pideSeguro, trabajoDeBaja, trabajos, useEstado, type Vista } from './nucleo.ts';

/** `mal`: no ha llegado. `viejo`: lo que se ve es lo guardado en el aparato y el servidor no contesta. */
export interface Vivo<T> { d: T | null; mal: boolean; viejo: boolean }
const viejas = new Set<object>(), oyenV = new Set<() => void>(), avisaV = () => { for (const f of oyenV) f(); };
/** ¿Hay algo a la vista que no está al día? El marco lo dice arriba, una sola vez. Si de este aeropuerto no se ha leído nada, no hay nada a la vista: ya lo dice la pantalla. */
export const useAlgoViejo = () => { const v = useSyncExternalStore((f) => { oyenV.add(f); return () => oyenV.delete(f); }, () => viejas.size > 0), s = useEstado(); return v || (s.leidos.length > 0 && (s.memoria || !s.enLinea || s.carga === 'error')); };
/** Lo guardado sale primero y casi siempre dura un momento: solo cuenta sin red o si pasa la espera. */
function useViejo(guardado: boolean): boolean {
  const { enLinea } = useEstado(), [tarda, pon] = useState(false), viejo = guardado && (tarda || !enLinea);
  useEffect(() => { if (!guardado) return pon(false); const t = setTimeout(() => pon(true), ESPERA); return () => clearTimeout(t); }, [guardado]);
  useEffect(() => { if (!viejo) return; const yo = {}; viejas.add(yo); avisaV(); return () => { viejas.delete(yo); avisaV(); }; }, [viejo]);
  return viejo;
}
/** `clave` cambia cuando cambia la consulta; null mientras no haya nada que leer. */
export function useLista<T>(clave: string | null, ruta: string, ...f: QueryConstraint[]): Vivo<T[]> {
  const { vuelta } = useEstado(), [v, pon] = useState<{ d: T[] | null; mal: boolean; guardado: boolean; k: string | null }>({ d: null, mal: false, guardado: false, k: null }), mio = v.k === clave;
  useEffect(() => {
    if (clave === null) return;
    // Al reintentar, lo que había fallado vuelve a esperar.
    pon((x) => (x.mal ? { d: null, mal: false, guardado: false, k: null } : x));
    const t = setTimeout(() => pon((x) => (x.k === clave && x.d ? x : { d: null, mal: true, guardado: false, k: clave })), ESPERA);
    const corta = onSnapshot(query(collection(db, ruta), ...f), { includeMetadataChanges: true }, (s) => {
      if (s.metadata.fromCache && s.empty) return;
      clearTimeout(t);
      pon({ d: s.docs.map((x) => ({ ...x.data(), id: x.id }) as T), mal: false, guardado: s.metadata.fromCache, k: clave });
    }, () => { clearTimeout(t); pon({ d: null, mal: true, guardado: false, k: clave }); });
    return () => { clearTimeout(t); corta(); };
  }, [clave, vuelta]);
  return { d: mio ? v.d : null, mal: mio && v.mal, viejo: useViejo(mio && v.guardado) };
}
/** undefined mientras se lee; null si no existe. */
export function useDoc<T>(ruta: string | null): { d: T | null | undefined; mal: boolean; viejo: boolean } {
  const { vuelta } = useEstado(), [v, pon] = useState<{ d: T | null | undefined; mal: boolean; guardado: boolean; k: string | null }>({ d: undefined, mal: false, guardado: false, k: null }), mio = v.k === ruta;
  useEffect(() => {
    if (!ruta) return;
    pon((x) => (x.mal ? { d: undefined, mal: false, guardado: false, k: null } : x));
    const t = setTimeout(() => pon((x) => (x.k === ruta && x.d !== undefined ? x : { d: undefined, mal: true, guardado: false, k: ruta })), ESPERA);
    const corta = onSnapshot(doc(db, ruta), { includeMetadataChanges: true }, (x) => {
      if (!x.exists() && x.metadata.fromCache) return;
      clearTimeout(t);
      pon({ d: x.exists() ? (x.data() as T) : null, mal: false, guardado: x.metadata.fromCache, k: ruta });
    }, () => { clearTimeout(t); pon({ d: undefined, mal: true, guardado: false, k: ruta }); });
    return () => { clearTimeout(t); corta(); };
  }, [ruta, vuelta]);
  return { d: mio ? v.d : undefined, mal: mio && v.mal, viejo: useViejo(mio && v.guardado) };
}

/** Pide un cambio al servidor. Devuelve el mensaje si algo va mal y «» si se ha hecho. */
export async function manda(que: string, d: Record<string, unknown>, hecho?: string): Promise<string> {
  try { await pideSeguro(que, { ap: lee().ap, ...d }); if (hecho) di(hecho); return ''; } catch (e) { return (e as FalloApi).motivo === 'cancelado' ? 'No se ha confirmado' : (e as Error).message; }
}
/** Igual, pero el fallo sale como aviso breve. */
export const mandaYa = async (que: string, d: Record<string, unknown>, hecho?: string) => { const m = await manda(que, d, hecho); if (m) di(m, 'alerta'); return !m; };

/** Como `manda`, pero con lo que contesta el servidor. */
export async function pideD<T>(que: string, d: Record<string, unknown>): Promise<{ d: T | null; mal: string }> {
  try { return { d: await pideSeguro<T>(que, { ap: lee().ap, ...d }), mal: '' }; } catch (e) { return { d: null, mal: (e as Error).message }; }
}
/** Trabajos entre dos fechas, más allá de lo que lleva encima el móvil. Con lo pendiente de enviar aplicado. */
export function usePrevistos(mods: Modulo[], desde: string | null, hasta: string, cerrados = false): Vivo<Vista[]> {
  const s = useEstado(), clave = desde && mods.length ? [s.ap, mods.join(), desde, hasta, cerrados].join('|') : null, campos = cerrados ? ['previsto', 'cerrado'] : ['previsto'], n = mods.length * campos.length;
  /** Cada consulta por su lado: solo hay datos cuando han llegado todas. */
  type Trozos = Record<string, { t: Trabajo[]; guardado: boolean }>;
  const [v, pon] = useState<{ k: string | null; l: Trozos; mal: boolean }>({ k: null, l: {}, mal: false }), mio = v.k === clave, listo = mio && Object.keys(v.l).length === n;
  useEffect(() => {
    if (!clave) return;
    const de = (a: typeof v) => (a.k === clave ? a : { k: clave, l: {} as Trozos, mal: false }), entero = (l: Trozos) => Object.keys(l).length === n;
    pon((a) => (a.mal ? { ...a, mal: false } : a));
    const r = collection(db, `aeropuertos/${s.ap}/trabajos`), cortes = mods.flatMap((m) => campos.map((c) => onSnapshot(query(r, where('modulo', '==', m), where(c, '>=', desde), where(c, '<=', hasta)), { includeMetadataChanges: true }, (x) => {
      if (x.metadata.fromCache && x.empty) return;
      pon((a) => { const l = { ...de(a).l, [m + c]: { t: x.docs.map((y) => y.data() as Trabajo), guardado: x.metadata.fromCache } }; return { k: clave, l, mal: de(a).mal && !entero(l) }; });
    }, () => pon((a) => { const { [m + c]: _, ...l } = de(a).l; return { k: clave, l, mal: true }; }))));
    const t = setTimeout(() => pon((a) => (entero(de(a).l) ? a : { ...de(a), mal: true })), ESPERA);
    return () => { clearTimeout(t); for (const f of cortes) f(); };
  }, [clave, s.vuelta]);
  const d = useMemo(() => {
    if (!listo) return null;
    const mios = new Map(trabajos(s).map((t) => [t.id, t])), l = new Map(Object.values(v.l).flatMap((x) => x.t).map((t) => [t.id, mios.get(t.id) ?? ({ ...t, porEnviar: 0, rechazados: 0 } as Vista)]));
    // Lo que se acaba de mover o de quitar aquí y el servidor todavía no ha devuelto.
    for (const t of mios.values()) if (t.porEnviar && mods.includes(t.modulo) && t.previsto >= desde! && t.previsto <= hasta) l.set(t.id, t);
    return [...l.values()].filter((t) => !t.baja && !trabajoDeBaja(t.id, s) && (t.previsto >= desde! && t.previsto <= hasta || (cerrados && !!t.cerrado && t.cerrado >= desde! && t.cerrado <= hasta)));
  }, [listo, v.l, s.crudos, s.envios, s.confirmados, clave]);
  return { d, mal: mio && v.mal, viejo: useViejo(listo && Object.values(v.l).some((x) => x.guardado)) };
}

/** Un número exacto de incidencia, de trabajo o de aviso se busca en todo el histórico, no solo en lo cargado. */
export function usePorNumero(q: string, mods: Modulo[]): Vista[] {
  const s = useEstado(), k = q.trim(), clave = /^[A-Za-z]?-?\d{2,12}$/.test(k) && mods.length ? [s.ap, mods.join(), k].join('|') : '', [v, pon] = useState<{ k: string; l: Trabajo[] }>({ k: '', l: [] });
  useEffect(() => {
    if (!clave) return;
    let vive = true; const r = collection(db, `aeropuertos/${s.ap}/trabajos`), num = /^\d+$/.test(k) ? k.padStart(4, '0') : k.toUpperCase();
    const t = setTimeout(() => void Promise.all(mods.flatMap((m) => [getDocs(query(r, where('modulo', '==', m), where('numero', '==', num))), getDocs(query(r, where('modulo', '==', m), where('aviso', '==', k)))])).then((d) => vive && pon({ k: clave, l: [...new Map(d.flatMap((y) => y.docs.map((z) => [z.id, z.data() as Trabajo] as const))).values()] }), () => {}), 350);
    return () => { vive = false; clearTimeout(t); };
  }, [clave]);
  return useMemo(() => (clave && v.k === clave ? v.l.map((t) => ({ ...t, porEnviar: 0, rechazados: 0 })) : []), [v, clave]);
}

export interface Subido { archivo: string; nombre: string; tipo: string }
/** Sube un documento. Las fotos se reducen antes, como las del móvil. */
export async function subeArchivo(dueno: string, f: File, modulo: Modulo = 'incidencias', lado?: number): Promise<Subido> {
  const tipo = tipoDe(f.name) ?? (/^image\/|^application\/pdf$/.test(f.type) ? f.type : undefined), id = nuevoId();
  if (!tipo) throw new FalloApi('datos', `${f.name}: ese tipo de archivo no se admite`);
  const foto = tipo.startsWith('image/'), bytes = foto ? (await reduce(f, lado).catch(() => { throw new FalloApi('datos', `${f.name}: la imagen no se puede leer`); })).bytes : await f.arrayBuffer();
  const t = foto ? 'image/jpeg' : tipo;
  await sube(lee().ap, dueno, modulo, { id, tipo: t, bytes });
  return { archivo: id, nombre: f.name.slice(0, 160), tipo: t };
}

const llevados = new Set<string>();
/** Fichas y planos, al móvil en cuanto hay cobertura: hacen falta donde no la hay. */
export async function llevaPlanos(ap: string, mods: Modulo[]) {
  for (const m of mods) {
    if (m === 'incidencias' || llevados.has(ap + m)) continue;
    llevados.add(ap + m);
    try {
      const l = (await getDocs(query(collection(db, `aeropuertos/${ap}/tipos`), where('modulo', '==', m)))).docs.map((x) => x.data() as Tipo).filter((t) => t.activo);
      for (const t of l) for (const b of t.bloques) if (b.archivo && !b.oculto) await direccionTipo(t.id, b.archivo);
    } catch { llevados.delete(ap + m); }
  }
}

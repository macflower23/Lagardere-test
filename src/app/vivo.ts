// Lecturas en directo que solo necesita una pantalla: se abren al entrar y se cierran al salir.
import { collection, doc, getDocs, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { FalloApi, sube } from './api.ts';
import { tipoDe } from '../comun/albaranes.ts';
import { db } from './firebase.ts';
import { direccionTipo, reduce } from './fotos.ts';
import type { Tipo } from '../comun/fichas.ts';
import type { Modulo } from '../comun/permisos.ts';
import { sumaDias } from '../comun/fechas.ts';
import type { Trabajo } from '../comun/tipos.ts';
import { CFG_VEG, type CfgVeg, type Zona } from '../comun/vegetacion.ts';
import { di, lee, nuevoId, pideSeguro, trabajos, useEstado, zonas, type Vista } from './nucleo.ts';

export interface Vivo<T> { d: T | null; mal: boolean }
/** `clave` cambia cuando cambia la consulta; null mientras no haya nada que leer. */
export function useLista<T>(clave: string | null, ruta: string, ...f: QueryConstraint[]): Vivo<T[]> {
  const [v, pon] = useState<Vivo<T[]> & { k: string | null }>({ d: null, mal: false, k: null });
  useEffect(() => {
    if (clave === null) return;
    const t = setTimeout(() => pon((x) => (x.k === clave && x.d ? x : { d: null, mal: true, k: clave })), 10_000);
    const corta = onSnapshot(query(collection(db, ruta), ...f), { includeMetadataChanges: true }, (s) => {
      if (s.metadata.fromCache && s.empty) return;
      clearTimeout(t);
      pon({ d: s.docs.map((x) => ({ ...x.data(), id: x.id }) as T), mal: false, k: clave });
    }, () => { clearTimeout(t); pon({ d: null, mal: true, k: clave }); });
    return () => { clearTimeout(t); corta(); };
  }, [clave]);
  return v.k === clave ? v : { d: null, mal: false };
}
/** undefined mientras se lee; null si no existe. */
export function useDoc<T>(ruta: string | null): { d: T | null | undefined; mal: boolean } {
  const [v, pon] = useState<{ d: T | null | undefined; mal: boolean; k: string | null }>({ d: undefined, mal: false, k: null });
  useEffect(() => {
    if (!ruta) return;
    return onSnapshot(doc(db, ruta), { includeMetadataChanges: true }, (x) => { if (x.exists() || !x.metadata.fromCache) pon({ d: x.exists() ? (x.data() as T) : null, mal: false, k: ruta }); }, () => pon({ d: undefined, mal: true, k: ruta }));
  }, [ruta]);
  return v.k === ruta ? v : { d: undefined, mal: false };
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
  const s = useEstado(), clave = desde && mods.length ? [s.ap, mods.join(), desde, hasta, cerrados].join('|') : null, [v, pon] = useState<{ k: string | null; l: Record<string, Trabajo[]>; mal: boolean }>({ k: null, l: {}, mal: false });
  useEffect(() => {
    if (!clave) return;
    const r = collection(db, `aeropuertos/${s.ap}/trabajos`), campos = cerrados ? ['previsto', 'cerrado'] : ['previsto'], cortes = mods.flatMap((m) => campos.map((c) => onSnapshot(query(r, where('modulo', '==', m), where(c, '>=', desde), where(c, '<=', hasta)), { includeMetadataChanges: true }, (x) => {
      if (x.metadata.fromCache && x.empty) return;
      pon((a) => ({ k: clave, l: { ...(a.k === clave ? a.l : {}), [m + c]: x.docs.map((y) => y.data() as Trabajo) }, mal: false }));
    }, () => pon({ k: clave, l: {}, mal: true }))));
    const t = setTimeout(() => pon((a) => (a.k === clave ? a : { k: clave, l: {}, mal: true })), 10_000);
    return () => { clearTimeout(t); for (const f of cortes) f(); };
  }, [clave]);
  const n = mods.length * (cerrados ? 2 : 1), listo = v.k === clave && Object.keys(v.l).length === n, d = useMemo(() => {
    if (!listo) return null;
    const mios = new Map(trabajos(s).map((t) => [t.id, t])), l = new Map(Object.values(v.l).flat().map((t) => [t.id, mios.get(t.id) ?? ({ ...t, porEnviar: 0, rechazados: 0 } as Vista)]));
    // Lo que se acaba de mover aquí y el servidor todavía no ha devuelto.
    for (const t of mios.values()) if (t.porEnviar && mods.includes(t.modulo) && t.previsto >= desde! && t.previsto <= hasta) l.set(t.id, t);
    return [...l.values()].filter((t) => !t.baja && (t.previsto >= desde! && t.previsto <= hasta || (cerrados && !!t.cerrado && t.cerrado >= desde! && t.cerrado <= hasta)));
  }, [listo, v.l, s.crudos, s.envios, s.confirmados, clave]);
  return { d, mal: v.k === clave && v.mal };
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

export interface De { T: Vista[]; Z: Zona[] | null; cfg: CfgVeg; carga: 'cargando' | 'lista' | 'error' }
/** Lo abierto y lo cerrado esta semana en cualquiera de sus aeropuertos, sin cambiar el que está activo. */
export function useDe(ap: string): De {
  const s = useEstado(), m = s.fichas[ap], mods = m?.activo ? m.modulos : [], veg = mods.includes('vegetacion'), clave = ap !== s.ap && mods.length ? [ap, mods.join(), s.hoy].join('|') : null;
  const [v, pon] = useState<{ k: string | null; l: Record<string, Trabajo[]>; Z: Zona[] | null; cfg: CfgVeg; mal: boolean }>({ k: null, l: {}, Z: null, cfg: CFG_VEG, mal: false });
  useEffect(() => {
    if (!clave) return;
    const mete = (c: (a: typeof v) => Partial<typeof v>) => pon((a) => { const b = a.k === clave ? a : { k: clave, l: {}, Z: null, cfg: CFG_VEG, mal: false }; return { ...b, ...c(b) }; });
    const r = collection(db, `aeropuertos/${ap}/trabajos`), mal = () => mete(() => ({ mal: true }));
    const cortes = mods.flatMap((x) => ([['a', where('abierto', '==', true), where('previsto', '<=', sumaDias(s.hoy, 14))], ['c', where('cerrado', '>=', sumaDias(s.hoy, -7))]] as [string, ...QueryConstraint[]][]).map(([k, ...f]) => onSnapshot(query(r, where('modulo', '==', x), ...f), { includeMetadataChanges: true }, (d) => { if (!d.metadata.fromCache || d.size) mete((b) => ({ l: { ...b.l, [x + k]: d.docs.map((y) => y.data() as Trabajo) } })); }, mal)));
    if (veg) cortes.push(onSnapshot(collection(db, `aeropuertos/${ap}/zonas`), { includeMetadataChanges: true }, (d) => { if (!d.metadata.fromCache || d.size) mete(() => ({ Z: d.docs.map((x) => x.data() as Zona).filter((z) => !z.baja) })); }, mal), onSnapshot(doc(db, `aeropuertos/${ap}/config/vegetacion`), (d) => { if (d.exists()) mete(() => ({ cfg: { ...CFG_VEG, ...(d.data() as CfgVeg) } })); }, () => {}));
    const t = setTimeout(() => mete((b) => ({ mal: Object.keys(b.l).length < mods.length * 2 })), 10_000);
    return () => { clearTimeout(t); for (const f of cortes) f(); };
  }, [clave]);
  return useMemo((): De => {
    if (ap === s.ap) return { T: trabajos(s), Z: zonas(s), cfg: s.cfgVeg, carga: s.carga };
    if (v.k !== clave) return { T: [], Z: null, cfg: CFG_VEG, carga: 'cargando' };
    const falta = Object.keys(v.l).length < mods.length * 2 || (veg && !v.Z);
    return { T: Object.values(v.l).flat().filter((t) => !t.baja).map((t) => ({ ...t, porEnviar: 0, rechazados: 0 })), Z: v.Z, cfg: v.cfg, carga: v.mal ? 'error' : falta ? 'cargando' : 'lista' };
  }, [ap, v, clave, s]);
}

// Lecturas en directo que solo necesita una pantalla: se abren al entrar y se cierran al salir.
import { collection, doc, onSnapshot, query, type QueryConstraint } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { FalloApi, sube } from './api.ts';
import { tipoDe } from '../comun/albaranes.ts';
import { db } from './firebase.ts';
import { reduce } from './fotos.ts';
import { di, lee, nuevoId, pideSeguro } from './nucleo.ts';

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

export interface Subido { archivo: string; nombre: string; tipo: string }
/** Sube un documento. Las fotos se reducen antes, como las del móvil. */
export async function subeArchivo(dueno: string, f: File): Promise<Subido> {
  const tipo = tipoDe(f.name) ?? (/^image\/|^application\/pdf$/.test(f.type) ? f.type : undefined), id = nuevoId();
  if (!tipo) throw new FalloApi('datos', `${f.name}: ese tipo de archivo no se admite`);
  const foto = tipo.startsWith('image/'), bytes = foto ? (await reduce(f).catch(() => { throw new FalloApi('datos', `${f.name}: la imagen no se puede leer`); })).bytes : await f.arrayBuffer();
  const t = foto ? 'image/jpeg' : tipo;
  await sube(lee().ap, dueno, 'incidencias', { id, tipo: t, bytes });
  return { archivo: id, nombre: f.name.slice(0, 160), tipo: t };
}

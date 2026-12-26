// Lo que se está escribiendo en una ficha o en un aviso nuevo y aún no se ha guardado. Pasar a otra con ‹ › o cerrarla no lo pierde: al volver sigue ahí.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { lee, nuevoId } from '../../nucleo.ts';

/** Lo que queda a medias también se copia en la pestaña: recargar la página no lo pierde, esté su ficha abierta o cerrada. Es de una cuenta: al entrar otra se empieza de cero, y al cerrar sesión se borra (`olvida`, en firebase.ts). */
const COPIA = 'a-medias';
let guardado = new Map<string, unknown>(), de = '';
const almacen = (f: (a: Storage) => void) => { try { f(sessionStorage); } catch { /* Sin almacén o lleno: queda el borrador de siempre */ } };
/** Lo de la cuenta que está dentro. La primera vez, lo que hubiera de antes de recargar. */
const suyo = () => {
  const yo = lee().yo?.uid ?? '';
  if (yo && yo !== de) { de = yo; guardado = new Map(); almacen((a) => { const x = JSON.parse(a.getItem(COPIA) ?? 'null') as { de: string; l: [string, unknown][] } | null; if (x?.de === yo) guardado = new Map(x.l); }); }
  return guardado;
};
const copia = () => { const l = [...guardado]; almacen((a) => (l.length ? a.setItem(COPIA, JSON.stringify({ de, l })) : a.removeItem(COPIA))); };
/** Lo que había en el campo cuando se empezó a escribir: si otra persona lo cambia entretanto, se nota. */
const base0 = (clave: string) => `${clave}|antes`;
const olvida = (clave: string) => { suyo().delete(clave); guardado.delete(base0(clave)); copia(); };
/** Como `useState`, con una clave que lleva el trabajo: `${t.id}|mensaje`. Al volver a `ini` se olvida. */
export function useBorrador<T>(clave: string, ini: T): [T, (v: T) => void] {
  const [v, pon] = useState<T>(() => leeBorrador(clave, ini));
  return [v, (x) => { ponBorrador(clave, x, ini); pon(x); }];
}
export const leeBorrador = <T>(clave: string, ini: T) => (suyo().get(clave) as T | undefined) ?? ini;
export function ponBorrador<T>(clave: string, x: T, ini: T) { if (JSON.stringify(x) === JSON.stringify(ini)) return olvida(clave); suyo().set(clave, x); copia(); }

/** ¿Hay algo a medias en este trabajo? */
export const conBorrador = (id: string) => [...suyo().keys()].some((k) => k.startsWith(`${id}|`));

/* Las fotos de un formulario a medias no caben en la copia de la pestaña: van en un almacén aparte, que también se borra al cerrar sesión (`olvida`). Las que se queden sin dueño, porque la pestaña no volvió, se van a los dos días. */
const FOTOS = 'fotos-a-medias', DURAN = 2 * 86_400_000, sitio = (id: string) => `/${FOTOS}/${id}`, enFotos = async <T>(f: (c: Cache) => Promise<T>): Promise<T | undefined> => { try { return await f(await caches.open(FOTOS)); } catch { return undefined; /* Sin almacén o lleno: siguen en el formulario mientras no se recargue */ } };
/** La clave lleva cuándo se hizo. */
export const claveFoto = () => `${Date.now()}-${nuevoId()}`;
export const guardaMedia = (id: string, bytes: ArrayBuffer) => enFotos(async (c) => { await c.put(sitio(id), new Response(bytes)); for (const k of await c.keys()) if (Date.now() - parseInt(k.url.split('/').at(-1)!) > DURAN) await c.delete(k); });
export const leeMedia = (id: string) => enFotos(async (c) => (await c.match(sitio(id)))?.arrayBuffer());
export const sueltaMedias = (ids: Iterable<string>) => enFotos((c) => Promise.all([...ids].map((id) => c.delete(sitio(id)))));

/** Guarda lo que haya sin tener que salir del campo: al cerrar la ficha con «atrás», al plegar su fila al cambiar de aeropuerto o al dejar la app en segundo plano. Si entretanto se ha cambiado de aeropuerto no guarda nada, que iría al otro: se queda como borrador. */
export function useAlIrse(guarda: () => void) {
  const ap = useRef(lee().ap), ult = useRef(guarda);
  ult.current = guarda;
  useEffect(() => {
    const va = () => { if (lee().ap === ap.current) ult.current(); }, oculta = () => { if (document.hidden) va(); };
    document.addEventListener('visibilitychange', oculta); document.addEventListener('se-cambia', va);
    return () => { document.removeEventListener('visibilitychange', oculta); document.removeEventListener('se-cambia', va); va(); };
  }, []);
}
/** Un campo de la ficha que se guarda solo: al salir de él y al irse sin salir. `v`: lo que hay guardado. `guarda` recibe lo escrito y lo que había; con `false` (no vale) o si no se puede guardar, sigue escrito y pendiente, también al volver a la ficha. */
export function useCampo(clave: string, v: string, guarda: (x: string, antes: string) => unknown) {
  const [x, ponX] = useState(() => { if (suyo().get(clave) === v) olvida(clave); return leeBorrador(clave, v); }), toca = useRef(guardado.has(clave)), base = useRef(leeBorrador(base0(clave), v));
  useEffect(() => { if (!toca.current) { base.current = v; ponX(v); } }, [v]);
  const sale = () => {
    if (!toca.current) return;
    const r = guarda(x, base.current);
    if (r === false) return;
    toca.current = false;
    base.current = x.trim();
    void Promise.resolve(r).then((k) => { if (k === null) toca.current = true; else if (!toca.current) olvida(clave); });
  };
  useAlIrse(sale);
  return { x, sale, pon: (n: string) => { toca.current = n !== base.current; if (toca.current) guardado.set(base0(clave), base.current); ponBorrador(clave, n, base.current); ponX(n); } };
}

/** El panel de «Añadir material». Quien va con el teclado sigue por donde iba: al abrir, en el primer campo; al terminar o quitar uno, en «Añadir material» (`.mas-m`). */
export function useAnadir(n: number, ini: boolean) {
  const caja = useRef<HTMLDivElement>(null), antes = useRef(n), quitado = useRef(false), [abre, ponAbre] = useState(ini);
  const a = (x: string) => caja.current?.querySelector<HTMLElement>(x)?.focus();
  useLayoutEffect(() => { if (n < antes.current && quitado.current) { quitado.current = false; a('.mas-m'); } antes.current = n; }, [n]);
  return { caja, abre, quitado, pasa: (si: boolean) => { flushSync(() => ponAbre(si)); a(si ? 'input' : '.mas-m'); if (si) caja.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }); } };
}

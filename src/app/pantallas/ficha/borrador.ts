// Lo que se está escribiendo en una ficha y aún no se ha guardado. Pasar a otra con ‹ › o cerrarla no lo pierde: al volver sigue ahí.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { lee } from '../../nucleo.ts';

const guardado = new Map<string, unknown>();
/** Como `useState`, con una clave que lleva el trabajo: `${t.id}|mensaje`. Al volver a `ini` se olvida. */
export function useBorrador<T>(clave: string, ini: T): [T, (v: T) => void] {
  const [v, pon] = useState<T>(() => leeBorrador(clave, ini));
  return [v, (x) => { ponBorrador(clave, x, ini); pon(x); }];
}
export const leeBorrador = <T>(clave: string, ini: T) => (guardado.get(clave) as T | undefined) ?? ini;
export function ponBorrador<T>(clave: string, x: T, ini: T) { if (JSON.stringify(x) === JSON.stringify(ini)) guardado.delete(clave); else guardado.set(clave, x); }

/** ¿Hay algo a medias en este trabajo? */
export const conBorrador = (id: string) => [...guardado.keys()].some((k) => k.startsWith(`${id}|`));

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
  const [x, ponX] = useState(() => leeBorrador(clave, v)), toca = useRef(guardado.has(clave)), base = useRef(v);
  useEffect(() => { if (!toca.current) { base.current = v; ponX(v); } }, [v]);
  const sale = () => {
    if (!toca.current) return;
    const r = guarda(x, base.current);
    if (r === false) return;
    toca.current = false;
    base.current = x.trim();
    void Promise.resolve(r).then((k) => { if (k === null) toca.current = true; else if (!toca.current) guardado.delete(clave); });
  };
  useAlIrse(sale);
  return { x, sale, pon: (n: string) => { toca.current = n !== base.current; ponBorrador(clave, n, base.current); ponX(n); } };
}

/** El panel de «Añadir material». Quien va con el teclado sigue por donde iba: al abrir, en el primer campo; al terminar o quitar uno, en «Añadir material» (`.mas-m`). */
export function useAnadir(n: number, ini: boolean) {
  const caja = useRef<HTMLDivElement>(null), antes = useRef(n), quitado = useRef(false), [abre, ponAbre] = useState(ini);
  const a = (x: string) => caja.current?.querySelector<HTMLElement>(x)?.focus();
  useLayoutEffect(() => { if (n < antes.current && quitado.current) { quitado.current = false; a('.mas-m'); } antes.current = n; }, [n]);
  return { caja, abre, quitado, pasa: (si: boolean) => { flushSync(() => ponAbre(si)); a(si ? 'input' : '.mas-m'); if (si) caja.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }); } };
}

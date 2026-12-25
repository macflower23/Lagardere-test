// Lo que se está escribiendo en una ficha y aún no se ha guardado. Pasar a otra con ‹ › o cerrarla no lo pierde: al volver sigue ahí.
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const guardado = new Map<string, unknown>();
/** Como `useState`, con una clave que lleva el trabajo: `${t.id}|mensaje`. Al volver a `ini` se olvida. */
export function useBorrador<T>(clave: string, ini: T): [T, (v: T) => void] {
  const [v, pon] = useState<T>(() => leeBorrador(clave, ini));
  return [v, (x) => { ponBorrador(clave, x, ini); pon(x); }];
}
export const leeBorrador = <T>(clave: string, ini: T) => (guardado.get(clave) as T | undefined) ?? ini;
export function ponBorrador<T>(clave: string, x: T, ini: T) { if (JSON.stringify(x) === JSON.stringify(ini)) guardado.delete(clave); else guardado.set(clave, x); }

/** El panel de «Añadir material». Quien va con el teclado sigue por donde iba: al abrir, en el primer campo; al terminar o quitar uno, en «Añadir material» (`.mas-m`). */
export function useAnadir(n: number, ini: boolean) {
  const caja = useRef<HTMLDivElement>(null), antes = useRef(n), quitado = useRef(false), [abre, ponAbre] = useState(ini);
  const a = (x: string) => caja.current?.querySelector<HTMLElement>(x)?.focus();
  useLayoutEffect(() => { if (n < antes.current && quitado.current) { quitado.current = false; a('.mas-m'); } antes.current = n; }, [n]);
  return { caja, abre, quitado, pasa: (si: boolean) => { flushSync(() => ponAbre(si)); a(si ? 'input' : '.mas-m'); if (si) caja.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }); } };
}

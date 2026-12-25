// Lo que se está escribiendo en una ficha y aún no se ha guardado. Pasar a otra con ‹ › o cerrarla no lo pierde: al volver sigue ahí.
import { useState, type FocusEvent, type KeyboardEvent } from 'react';

const guardado = new Map<string, unknown>();
/** Como `useState`, con una clave que lleva el trabajo: `${t.id}|mensaje`. Al volver a `ini` se olvida. */
export function useBorrador<T>(clave: string, ini: T): [T, (v: T) => void] {
  const [v, pon] = useState<T>(() => leeBorrador(clave, ini));
  return [v, (x) => { ponBorrador(clave, x, ini); pon(x); }];
}
export const leeBorrador = <T>(clave: string, ini: T) => (guardado.get(clave) as T | undefined) ?? ini;
export function ponBorrador<T>(clave: string, x: T, ini: T) { if (JSON.stringify(x) === JSON.stringify(ini)) guardado.delete(clave); else guardado.set(clave, x); }

/** Alrededor de un campo con lista: al abrirse se ve entera, y Escape cierra solo la lista. */
export const conLista = {
  onFocus: (e: FocusEvent<HTMLElement>) => { const x = e.currentTarget; setTimeout(() => x.querySelector('.sugiere ul')?.scrollIntoView({ block: 'nearest' })); },
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Escape' && e.currentTarget.querySelector('.sugiere ul')) { e.stopPropagation(); e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); } },
};

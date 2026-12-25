// Datos seguidos: «0240 · Atrasado · Aseo de la puerta 4». Una sola pieza para toda la app; en `Fa` y `Opt` basta con pasar la lista en `s`.
import { Fragment, type ReactNode } from 'react';

/** Datos seguidos, con un punto entre uno y otro. Si no caben en un renglón se parten entre dato y dato, y el punto no queda suelto en ninguna punta. Lo que manda va primero: si no cabe todo, se recorta lo último. */
export const Trozos = ({ l, c = '' }: { l: readonly ReactNode[]; c?: string }) => { const L = l.filter(Boolean); return L.length > 0 && <small className={`trz ${c}`}><span>{L.map((x, i) => <Fragment key={i}><span>{x}</span>{' '}</Fragment>)}</span></small>; };

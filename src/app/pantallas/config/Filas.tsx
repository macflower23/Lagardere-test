// Lo que comparten las secciones de Configuración: la caja y su fila, con el control a la derecha.
import { useEffect, useState, type ReactNode } from 'react';
import { Tile, type Icono } from '../../iconos.tsx';
import { useEstado } from '../../nucleo.ts';
import { Hueco, Vacio } from '../../piezas.tsx';

export const Caja = ({ children, nombre }: { children: ReactNode; nombre: string }) => <section className="caja ajs" aria-label={nombre}>{children}</section>;
/** Icono, qué es, una frase y, a la derecha, el dato o el botón. `k`: el color de su estado. */
export const FilaC = ({ i, t, s, k, c = '', children }: { i: Icono; t: string; s?: ReactNode; k?: string; c?: string; children?: ReactNode }) => (
  <div className={`ajc ${c}`}><Tile n={i} c={`p${k ? ` p-${k}` : ''}`} /><span><b>{t}</b>{s && <small>{s}</small>}</span>{children}</div>
);
/** Mientras llega. Sin conexión, o si tarda, lo dice; cuando llegue se ve solo. */
export function Espera({ altos }: { altos: readonly number[] }) {
  const s = useEstado(), [tarda, ponTarda] = useState(false);
  useEffect(() => { const t = setTimeout(() => ponTarda(true), 12_000); return () => clearTimeout(t); }, []);
  return tarda || !s.enLinea ? <Vacio i="sinred" t={s.enLinea ? 'Está tardando' : 'Sin conexión'}>Se verá aquí en cuanto haya conexión.</Vacio> : <Hueco altos={altos} />;
}

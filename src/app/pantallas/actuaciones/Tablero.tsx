// Lo que comparten estas pestañas: el Kanban de lo que se calcula solo, los datos de la tarjeta y el orden por día.
import type { ReactNode } from 'react';
import { enCorto, type Dia } from '../../../comun/fechas.ts';
import { Fase, ListaLarga, Nadie, useRecuerdo } from '../../piezas.tsx';

/** Un grupo del Kanban: clave, nombre y color. */
export type GrupoT<K extends string> = readonly [k: K, t: string, c: string];
/** Un grupo debajo de otro. Los plegados se recuerdan. Aquí nada se mueve a mano: cada tarjeta lleva el botón de lo siguiente. */
export function Tablero<K extends string, T>({ clave, G, l, de, vuelve, ninguna, children }: { /** `pleg-<clave>` guarda los plegados */ clave: string; G: readonly GrupoT<K>[]; l: readonly T[]; de: (x: T) => K; /** Al cambiar, cada grupo vuelve a enseñar tres */ vuelve: string; ninguna: 'Ninguna' | 'Ninguno'; children: (x: T) => ReactNode }) {
  const [pleg, pon] = useRecuerdo<string[]>(`pleg-${clave}`, []);
  return G.map(([k, t, c], i) => { const suyas = l.filter((x) => de(x) === k), ab = !pleg.includes(k); return <section key={k} aria-label={t}><h2><Fase i={i + 1} t={t} n={suyas.length} k={c} abierta={ab} toca={() => pon(ab ? [...pleg, k] : pleg.filter((x) => x !== k))} /></h2>{ab && (suyas.length ? <ListaLarga l={suyas} clave={vuelve + k} paso={3} mas={60} nombre={t}>{children}</ListaLarga> : <Nadie>{ninguna} en este estado</Nadie>)}</section>; });
}
/** Los datos de la tarjeta, en una línea: el que no cabe no sale. Ninguno se queda a medias. */
export const Caben = ({ children }: { children: ReactNode }) => <span className="caben">{children}</span>;
/** El día que va detrás de la pastilla: qué es, para quien no lo ve; la fecha, para todos. */
export const Cuando = ({ que, dia, no }: { que: string; dia: Dia | null; /** Lo que se dice si no hay día */ no?: string }) => <time className="cuan" title={que}><span className="sr">{que}: </span>{dia ? enCorto(dia) : no}</time>;
/** Un día, entre 0 y 1: para ordenar por fecha dentro de un mismo peso. */
export const porDia = (d: Dia) => Number(d.replaceAll('-', '')) / 1e8;

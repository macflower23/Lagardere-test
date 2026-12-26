// Lo suyo y lo que nadie tiene asignado, y cómo se reparte un día.
import { useMemo } from 'react';
import type { Dia } from '../../../comun/fechas.ts';
import { aperturaDe } from '../../../comun/operaciones.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { hojaDe, OTROS, type Hoja } from '../../../comun/plan.ts';
import type { Icono } from '../../iconos.tsx';
import { trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { abre } from '../../ruta.ts';

export const esMio = (t: Vista, uid: string) => !!t.tecnicos[uid] || !Object.keys(t.tecnicos).length || t.completado?.por === uid || t.creado.por === uid;
export function useMios() {
  const s = useEstado(), uid = s.yo!.uid;
  return useMemo(() => trabajos(s).filter((t) => esMio(t, uid)), [s.crudos, s.envios, s.confirmados, s.fichas, s.ap]);
}
/** Lo que se ve ese día sin sumar en él: en su propio grupo, con su título y su cuenta. */
export interface GrupoT { i: Icono; t: string; l: Vista[] }
/** Un día del técnico. Hoy y Semana salen de aquí: la misma cuenta y los mismos grupos en las dos. `otras`: sin fecha, y de nadie o de otro. */
export function delDia(M: readonly Vista[], d: Dia, hoy: Dia, mods: readonly Modulo[], uid: string): { h: Hoja<Vista>; grupos: GrupoT[]; otras: Vista[]; ve: number } {
  const h = hojaDe(M, d, hoy, mods, false), esHoy = d === hoy, fin = (t: Vista) => t.hasta || t.previsto, O = h.otros.filter((t) => !t.sinFecha);
  // Primero lo que ya está en marcha; después, lo último en llegar.
  const sin = esHoy ? M.filter((t) => t.abierto && t.sinFecha).sort((a, b) => Number(b.estado === 'curso') - Number(a.estado === 'curso') || aperturaDe(b).localeCompare(aperturaDe(a))) : [];
  const grupos = ([
    { i: 'plan', t: 'Sin fecha', l: sin.filter((t) => t.tecnicos[uid]) },
    { i: 'campana', t: OTROS.antes, l: esHoy ? O.filter((t) => t.abierto && fin(t) < d) : [] },
    { i: 'repite', t: OTROS.dura, l: O.filter((t) => t.abierto && fin(t) > d) },
    { i: 'ok', t: OTROS.hecho, l: O.filter((t) => !t.abierto && t.estado !== 'noaplica') },
    { i: 'x', t: OTROS.no, l: O.filter((t) => t.estado === 'noaplica') },
  ] satisfies GrupoT[]).filter((g) => g.l.length), otras = sin.filter((t) => !t.tecnicos[uid]);
  return { h, grupos, otras, ve: h.total + h.tarde.length + otras.length + grupos.reduce((a, g) => a + g.l.length, 0) };
}
/** Abre la ficha con la cámara ya puesta. */
export const conCamara = (id: string) => { sessionStorage.setItem('camara', id); abre(id, 'ejecucion'); };

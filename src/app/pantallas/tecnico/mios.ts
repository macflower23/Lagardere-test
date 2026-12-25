// Lo suyo y lo que nadie tiene asignado.
import { useMemo } from 'react';
import { trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { abre } from '../../ruta.ts';

export const esMio = (t: Vista, uid: string) => !!t.tecnicos[uid] || !Object.keys(t.tecnicos).length || t.completado?.por === uid || t.creado.por === uid;
export function useMios() {
  const s = useEstado(), uid = s.yo!.uid;
  return useMemo(() => trabajos(s).filter((t) => esMio(t, uid)), [s.crudos, s.envios, s.confirmados, s.fichas, s.ap]);
}
/** Abre la ficha con la cámara ya puesta. */
export const conCamara = (id: string) => { sessionStorage.setItem('camara', id); abre(id, 'ejecucion'); };

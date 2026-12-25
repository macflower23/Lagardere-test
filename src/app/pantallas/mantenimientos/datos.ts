// Las fichas y las series de este aeropuerto, juntas y ordenadas.
import { where } from 'firebase/firestore';
import type { Tipo } from '../../../comun/fichas.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import type { Serie } from '../../../comun/series.ts';
import { ficha, useEstado } from '../../nucleo.ts';
import { useLista, type Vivo } from '../../vivo.ts';

export const sin = <T extends object, K extends keyof T>(o: T, k: K): T => { const { [k]: _, ...r } = o; return r as T; };
/** Las reglas de acceso van por módulo: se pide uno a uno y se junta. */
function useDeModulos<T>(que: 'tipos' | 'series', mods: Modulo[]): Vivo<T[]> {
  const s = useEstado(), R = `aeropuertos/${s.ap}/${que}`, uno = (m: Modulo | undefined) => useLista<T>(m ? `${que}-${s.ap}-${m}` : null, R, where('modulo', '==', m ?? '')), l = [uno(mods[0]), uno(mods[1]), uno(mods[2])].slice(0, mods.length);
  return { d: l.every((x) => x.d) ? l.flatMap((x) => x.d!) : null, mal: l.some((x) => x.mal) };
}
export function useMantenimientos() {
  const s = useEstado(), mods: Modulo[] = (ficha(s)?.modulos ?? []).filter((m) => m !== 'incidencias'), tv = useDeModulos<Tipo>('tipos', mods), sv = useDeModulos<Serie>('series', mods);
  const T = [...(tv.d ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), S = (sv.d ?? []).filter((x) => x.activa), de = (id: string) => T.find((t) => t.id === id);
  return { mods, T, S, de, listo: !!tv.d && !!sv.d, mal: tv.mal || sv.mal, /** Cómo se llama una serie */ nombre: (x: Serie) => x.titulo || de(x.tipo)?.nombre || 'Sin nombre' };
}

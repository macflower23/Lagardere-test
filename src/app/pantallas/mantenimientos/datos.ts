// Las fichas y las series de este aeropuerto, juntas y ordenadas.
import { where } from 'firebase/firestore';
import { numero } from '../../../comun/dinero.ts';
import type { Bloque, Tipo } from '../../../comun/fichas.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { nombreRegla, type Serie } from '../../../comun/series.ts';
import type { Icono } from '../../iconos.tsx';
import { ficha, useEstado } from '../../nucleo.ts';
import { useLista, type Vivo } from '../../vivo.ts';

export const sin = <T extends object, K extends keyof T>(o: T, k: K): T => { const { [k]: _, ...r } = o; return r as T; };
/** Las reglas de acceso van por módulo: se pide uno a uno y se junta. */
function useDeModulos<T>(que: 'tipos' | 'series', mods: Modulo[]): Vivo<T[]> {
  const s = useEstado(), R = `aeropuertos/${s.ap}/${que}`, uno = (m: Modulo | undefined) => useLista<T>(m ? `${que}-${s.ap}-${m}` : null, R, where('modulo', '==', m ?? '')), l = [uno(mods[0]), uno(mods[1]), uno(mods[2])].slice(0, mods.length);
  return { d: l.every((x) => x.d) ? l.flatMap((x) => x.d!) : null, mal: l.some((x) => x.mal), viejo: l.some((x) => x.viejo) };
}
export function useMantenimientos() {
  const s = useEstado(), mods: Modulo[] = (ficha(s)?.modulos ?? []).filter((m) => m !== 'incidencias'), tv = useDeModulos<Tipo>('tipos', mods), sv = useDeModulos<Serie>('series', mods);
  const T = [...(tv.d ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), S = (sv.d ?? []).filter((x) => x.activa), de = (id: string) => T.find((t) => t.id === id);
  return { mods, T, S, de, listo: !!tv.d && !!sv.d, mal: tv.mal || sv.mal, /** Cómo se llama una serie */ nombre: (x: Serie) => x.titulo || de(x.tipo)?.nombre || 'Sin nombre' };
}

/** El dibujo de un mantenimiento sale de su nombre. El orden cuenta: «agua caliente» es calor antes que agua. */
const DIBUJO: [RegExp, Icono][] = [[/temperatura|acs|caliente|calor|clima/i, 'calor'], [/pozo|fosa|grasa|arqueta|sanea/i, 'fosa'], [/foto/i, 'foto'], [/hierba|altura|jard[ií]n|siega|desbroce/i, 'verde'], [/ayuda|baliza|alumbrad|lumin|luces|el[eé]ctr/i, 'luz'], [/presi[oó]n|agua|bomba|grifo/i, 'agua'], [/infantil|sala|vestuario/i, 'casa'], [/puerta|persiana|vallado/i, 'puerta'], [/limpi|aseo|ba[ñn]o|papelera/i, 'limpio'], [/medi[dc]|nivel|control/i, 'regla']];
export const iconoDe = (nombre: string): Icono => DIBUJO.find(([r]) => r.test(nombre))?.[1] ?? 'lista';

/** Cada cuánto, en una frase. Dos series del mismo mes se leen juntas: «El segundo y el último miércoles, cada mes». */
export function cadencia(S: Serie[]): string {
  const R = [...new Set(S.map((x) => nombreRegla(x.regla)))];
  if (!R.length) return 'No se repite';
  const P = R.map((x) => x.split(', ')), fin = P[0]![1], dia = (x: string) => x.slice(x.lastIndexOf(' ')), junta = R.length > 1 && !!fin && P.every((p) => p[1] === fin), mismo = junta && P.every((p) => dia(p[0]!) === dia(P[0]![0]!));
  const L = (junta ? P.map((p, i) => (mismo && i < P.length - 1 ? p[0]!.slice(0, p[0]!.lastIndexOf(' ')) : p[0]!)) : R).map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x));
  return `${L.length < 2 ? L[0] : `${L.slice(0, -1).join(junta ? ', ' : '; ')} y ${L.at(-1)}`}${junta ? `, ${fin}` : ''}`;
}
/** Entre qué valores tiene que estar una medida: «De 60 a 70 °C», «50 °C o más». */
export function entre(b: Bloque): string {
  const u = b.unidad ? ` ${b.unidad}` : '';
  return b.min !== undefined && b.max !== undefined ? `De ${numero(b.min)} a ${numero(b.max)}${u}` : b.min !== undefined ? `${numero(b.min)}${u} o más` : b.max !== undefined ? `Hasta ${numero(b.max)}${u}` : u ? `En${u}, sin límites` : 'Sin límites';
}
export const cuenta = (n: number, uno: string, varios = `${uno}s`) => `${n} ${n === 1 ? uno : varios}`;

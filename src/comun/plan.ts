// La hoja de cada día: qué hay que cubrir y en qué apartado va. Oficina y móvil usan la misma.
import { diaDe, type Dia } from './fechas.ts';
import type { Modulo } from './permisos.ts';
import type { Trabajo } from './tipos.ts';

export const SECCION = {
  extra: 'Actuación extraordinaria', preventivos: 'Preventivos', incidencias: 'Incidencias', diario: 'Checklist diario', desbroce: 'Desbroces', avisos: 'Avisos', vallado: 'Vallado', control: 'Controles RGS', puntual: 'Actuaciones puntuales',
} as const;
export type Seccion = keyof typeof SECCION;
export const SECCIONES = Object.keys(SECCION) as Seccion[];

export function seccionDe(t: Pick<Trabajo, 'modulo' | 'labor' | 'bloques'>): Seccion {
  if (t.modulo === 'incidencias' || t.modulo === 'preventivos') return t.modulo;
  switch (t.labor) {
    case 'extra': return 'extra';
    case 'aviso': case 'peligro': return 'avisos';
    case 'desbroce': return 'desbroce';
    case 'corte': return 'vallado';
    case 'actuacion': return 'puntual';
    case 'altura': return 'control';
    default: return t.bloques.some((b) => b.modelo === 'rgs02' || b.modelo === 'rgs03') ? 'control' : 'diario';
  }
}
/** Los apartados de la hoja de un aeropuerto. La extraordinaria solo sale el día que la hay. */
export const seccionesDe = (mods: readonly Modulo[]): Seccion[] => SECCIONES.filter((k) => (k === 'extra' ? false : k === 'preventivos' || k === 'incidencias' ? mods.includes(k) : k === 'diario' || k === 'avisos' ? mods.includes('limpieza') || mods.includes('vegetacion') : mods.includes('vegetacion')));

/** El día al que pertenece algo cerrado. Un preventivo, al que tocaba: se mira si se cumplió. */
export const diaCerrado = (t: Trabajo): Dia => (t.modulo === 'preventivos' ? t.previsto : t.completado?.dia ?? t.cerrado ?? t.previsto);
/** «toca» ese día, viene «tarde» de antes, o nada. Los avisos no se atrasan: siguen saliendo hasta que se resuelven. */
export function enDia(t: Trabajo, d: Dia, hoy: Dia): 'toca' | 'tarde' | null {
  if (!t.abierto) return diaCerrado(t) === d || (d === hoy && t.cerrado === hoy) ? 'toca' : null;
  if (t.sinFecha) return d === hoy && t.estado === 'curso' ? 'toca' : null;
  const fin = t.hasta || t.previsto;
  if (t.previsto <= d && d <= fin) return 'toca';
  if (d !== hoy || fin > hoy) return null;
  const k = seccionDe(t);
  return k === 'avisos' || k === 'extra' ? 'toca' : 'tarde';
}
/** «2 de 5», o cuántas hay en marcha si son incidencias. */
export const cuentaDe = (k: Seccion, hechos: number, n: number): string => (k === 'incidencias' && !hechos ? `${n} en marcha` : `${hechos} de ${n}`);
export interface Hoja<T extends Trabajo> { secciones: { k: Seccion; l: T[]; hechos: number }[]; tarde: T[]; hechos: number; total: number }
const orden = (a: Trabajo, b: Trabajo) => Number(!a.abierto) - Number(!b.abierto) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es', { numeric: true }) || a.id.localeCompare(b.id);
export function hojaDe<T extends Trabajo>(l: readonly T[], d: Dia, hoy: Dia, mods: readonly Modulo[]): Hoja<T> {
  const toca = l.filter((t) => enDia(t, d, hoy) === 'toca').sort(orden), fijas = seccionesDe(mods), con = new Set(toca.map(seccionDe));
  const secciones = SECCIONES.filter((k) => fijas.includes(k) || con.has(k)).map((k) => { const s = toca.filter((t) => seccionDe(t) === k); return { k, l: s, hechos: s.filter((t) => !t.abierto).length }; });
  // Una incidencia en marcha sin día puesto se enseña, pero no cuenta en el avance: puede llevar meses.
  const cuenta = toca.filter((t) => !(t.abierto && t.sinFecha));
  return { secciones, tarde: l.filter((t) => enDia(t, d, hoy) === 'tarde').sort((a, b) => a.previsto.localeCompare(b.previsto)), hechos: cuenta.filter((t) => !t.abierto).length, total: cuenta.length };
}
/** Lo mismo que quedó sin hacer varios días va junto: diez filas iguales no dicen más que una. */
export interface Grupo<T extends Trabajo> { k: string; t: string; l: T[] }
export function agrupa<T extends Trabajo>(l: readonly T[]): Grupo<T>[] {
  const m = new Map<string, T[]>();
  for (const t of l) { const k = t.tipo ? `${t.modulo}|${t.tipo}` : t.id, y = m.get(k); if (y) y.push(t); else m.set(k, [t]); }
  return [...m].map(([k, v]) => ({ k, t: v[0]!.tipo ? v[0]!.categoria || v[0]!.titulo : v[0]!.titulo, l: v })).sort((a, b) => b.l.length - a.l.length || a.l[0]!.previsto.localeCompare(b.l[0]!.previsto) || a.t.localeCompare(b.t, 'es'));
}
/** «Desbroce Z-47 EXPROPIADAS» dentro de Desbroces es «Z-47 EXPROPIADAS». */
export const corto = (t: Pick<Trabajo, 'titulo' | 'zonaId'>): string => (t.zonaId ? t.titulo.replace(/^(Desbroce|Corte|Altura) /, '') : t.titulo);
/** Quién lo hizo o lo tiene, con nombre y primer apellido. Lo que venía sin firmar no se atribuye a nadie. */
export const quienDe = (t: Pick<Trabajo, 'completado' | 'tecnicos'>): string => (t.completado ? (t.completado.por === 'origen' ? [] : [t.completado.nombre]) : Object.values(t.tecnicos)).map((n) => n.split(' ').slice(0, 2).join(' ')).join(', ');
/** Desde cuándo falta: «desde el 11/12». */
export const desdeCuando = (l: readonly Trabajo[]): Dia => l.reduce((a, t) => (t.previsto < a ? t.previsto : a), l[0]?.previsto ?? diaDe(Date.now()));

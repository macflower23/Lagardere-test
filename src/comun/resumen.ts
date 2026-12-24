import { gastosDe } from './operaciones.ts';
import type { Trabajo } from './tipos.ts';

export interface PorLugar { lugar: string; n: number; detalle: [string, number][] }
const orden = (o: Map<string, number>) => [...o].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'es'));
const suma = (o: Map<string, number>, k: string, n: number) => o.set(k, Math.round(((o.get(k) ?? 0) + n) * 1000) / 1000);
/** Material puesto en una lista de trabajos: el total de cada uno y dónde se ha gastado más. */
export function resumenMaterial(l: Trabajo[]): { total: number; materiales: [string, number][]; lugares: PorLugar[] } {
  const M = new Map<string, number>(), L = new Map<string, Map<string, number>>();
  for (const t of l) for (const [, g] of gastosDe(t)) {
    const k = g.lugar || 'Sin ubicación', d = L.get(k) ?? new Map<string, number>();
    suma(M, g.nombre, g.cantidad); suma(d, g.nombre, g.cantidad); L.set(k, d);
  }
  const cuenta = (o: Map<string, number>) => [...o.values()].reduce((a, b) => Math.round((a + b) * 1000) / 1000, 0);
  return { total: cuenta(M), materiales: orden(M), lugares: [...L].map(([lugar, d]) => ({ lugar, n: cuenta(d), detalle: orden(d) })).sort((a, b) => b.n - a.n || a.lugar.localeCompare(b.lugar, 'es')) };
}

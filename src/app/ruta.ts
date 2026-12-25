// Direcciones tipo #/hoy/trabajo-id. Así el botón «atrás» del móvil cierra la ficha.
import { useSyncExternalStore } from 'react';

const parte = () => location.hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
let actual = parte(), hash = location.hash, dentro = 0;
const oyen = new Set<() => void>();
addEventListener('hashchange', () => { actual = parte(); hash = location.hash; for (const f of oyen) f(); });
export const useRuta = () => useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f); }, () => actual);
export const ruta = () => actual;
const a = (l: string[]) => `#/${l.filter(Boolean).map(encodeURIComponent).join('/')}`;

/* ---------- Atrás cierra primero lo de encima ---------- */
/** Una ventana abierta. Las que no tienen dirección propia (`paso`) dejan un paso en el historial para que «atrás» las cierre. */
export interface Capa { el: () => HTMLElement | null; cierra: (ya?: boolean) => void; paso: boolean; /** Una pregunta: el navegador ya le guarda el foco y el Escape */ dialogo?: boolean }
export const capas: Capa[] = [];
// Volver atrás no es inmediato: lo que se pida mientras tanto espera su turno.
const turno: (() => void)[] = [];
let espera = false;
const haz = (f: () => void) => { if (espera) turno.push(f); else f(); };
const sigue = () => { if (!espera) return; espera = false; while (!espera && turno.length) turno.shift()!(); };
const atras = () => haz(() => { espera = true; history.back(); setTimeout(sigue, 500); });
const marca = () => haz(() => history.pushState({ capa: 1 }, ''));
export function abreCapa(c: Capa) { capas.push(c); if (c.paso) marca(); }
export function quitaCapa(c: Capa) {
  const i = capas.indexOf(c);
  if (i < 0) return;
  capas.splice(i, 1);
  if (c.paso) haz(() => { if ((history.state as { capa?: number } | null)?.capa) atras(); });
}
addEventListener('popstate', () => {
  if (espera) return sigue();
  const c = capas.at(-1);
  if (location.hash !== hash || !c?.paso) return;
  c.paso = false;
  c.cierra();
  // Si pregunta antes de cerrarse, sigue abierta y recupera su paso.
  if (capas.includes(c)) { c.paso = true; marca(); }
});

/* ---------- Ir de un sitio a otro ---------- */
export const ve = (...l: string[]) => haz(() => { dentro = 0; location.replace(a(l)); });
/** Pestaña con la que se abre la ficha. Sin ella, la que toque según su estado. */
export type PesFicha = 'datos' | 'economica' | 'ejecucion';
let pestana: PesFicha | null = null;
export const tomaPestana = () => { const x = pestana; pestana = null; return x; };
/** Abre una ficha encima de lo que se ve: un trabajo, `z:` una zona o `m:` un mantenimiento. */
export const abre = (id: string, en: PesFicha | null = null) => haz(() => { pestana = en; dentro++; location.hash = a([actual[0] || 'hoy', id]); });
/** Cambia la ficha abierta por otra, sin dejar un paso más. */
export const cambia = (id: string) => haz(() => location.replace(a([actual[0] || 'hoy', id])));
export const cierra = () => { if (dentro > 0) { dentro--; atras(); } else ve(actual[0] ?? ''); };
/** Pantallas del móvil. Las demás son de la oficina. */
export const CAMPO = ['hoy', 'semana', 'buscar', 'mas', 'plano', 'revisa'];
/** Lleva al plano y lo centra en una zona o en un punto. */
export const alPlano = (que: string) => { sessionStorage.setItem('plano', que); ve(CAMPO.includes(actual[0] ?? '') ? 'plano' : 'mapa'); };
/** Lo que un técnico puede mirar de la oficina, sin cambiar nada. */
export const CONSULTA = ['historico', 'partes', 'estadisticas'];

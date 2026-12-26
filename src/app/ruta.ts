// Direcciones tipo #/hoy/trabajo-id. Así el botón «atrás» del móvil cierra la ficha.
import { useSyncExternalStore } from 'react';

const parte = () => location.hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
let actual = parte(), hash = location.hash, dentro = 0, fondo = false;
const oyen = new Set<() => void>();
addEventListener('hashchange', () => { actual = parte(); hash = location.hash; if (!CONSULTA.includes(actual[0] ?? '')) fondo = false; for (const f of oyen) f(); });
export const useRuta = () => useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f); }, () => actual);
/** La dirección de ahora mismo. `useRuta` la sabe un instante después: al encadenar dos cambios hay que preguntar aquí. */
export const ruta = () => parte();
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
/** De una vista a otra de la misma pantalla (del mes a un día): deja un paso y «atrás» hace `vuelve`. Uno como mucho. */
let vista: (() => void) | null = null;
export function dejaPaso(vuelve: () => void) { if (!vista) haz(() => history.pushState({ vista: 1 }, '')); vista = vuelve; }
/** Volver a mano a esa vista es lo mismo que «atrás»: si no, quedaría un paso que no hace nada. */
export const vuelvePaso = () => { if (vista) haz(() => history.back()); return !!vista; };
export const sueltaPaso = () => { vista = null; };
/** Antes de cambiar de aeropuerto se deshace ese paso: si no, «atrás» llevaría a una pantalla que allí no se ha abierto. */
export function gastaPaso(f: () => void) { if (vista) { vista = null; if ((history.state as { vista?: number } | null)?.vista) atras(); } haz(f); }
addEventListener('popstate', () => {
  if (espera) return sigue();
  const c = capas.at(-1);
  if (location.hash === hash && !capas.length && vista && !(history.state as { vista?: number } | null)?.vista) { const f = vista; vista = null; return f(); }
  if (location.hash !== hash || !c?.paso) return;
  c.paso = false;
  c.cierra();
  // Si pregunta antes de cerrarse, sigue abierta y recupera su paso.
  if (capas.includes(c)) { c.paso = true; marca(); }
});

/* ---------- Salir con algo elegido y sin guardar ---------- */
/** Quién pregunta antes de salir de lo que se ve. Recibe lo que se iba a hacer, y lo hace si se dice que sí. */
let freno: ((sigue: () => void) => void) | null = null;
export const ponFreno = (f: typeof freno) => { freno = f; };
/** Lo que lleva a otra pantalla o a otro aeropuerto pasa por aquí. */
export const sale = (f: () => void) => { if (freno) freno(f); else f(); };

/* ---------- Ir de un sitio a otro ---------- */
export const ve = (...l: string[]): void => { if (freno && l[0] !== parte()[0]) return sale(() => ve(...l)); if (fondo && !CONSULTA.includes(l[0] ?? '')) { fondo = false; atras(); } haz(() => { dentro = 0; location.replace(a(l)); }); };
/** El técnico entra a consultar algo de la oficina: deja un paso, y «atrás» vuelve a donde estaba. */
export const consulta = (k: string) => haz(() => { dentro = 0; fondo = true; location.hash = a([k]); });
/** El «Volver» de esas pantallas. Si se abrió con un enlace, no hay a dónde volver: va a Más. */
export const vuelveDeConsulta = () => { if (fondo) { fondo = false; atras(); } else ve('mas'); };
/** Cambia la dirección por otra según la que haya cuando le toque, no la de cuando se pidió. Con `null` la deja como está. */
export const corrige = (f: (r: string[]) => string[] | null) => haz(() => { const l = f(parte()); if (l) location.replace(a(l)); });
/** Pestaña con la que se abre la ficha. Sin ella, la que toque según su estado. */
export type PesFicha = 'datos' | 'economica' | 'ejecucion';
let pestana: PesFicha | null = null;
export const tomaPestana = () => { const x = pestana; pestana = null; return x; };
/** Abre una ficha encima de lo que se ve: un trabajo, `z:` una zona o `m:` un mantenimiento. */
export const abre = (id: string, en: PesFicha | null = null) => haz(() => { pestana = en; dentro++; location.hash = a([parte()[0] || 'hoy', id]); });
/** Cambia la ficha abierta por otra, sin dejar un paso más. */
export const cambia = (id: string) => haz(() => location.replace(a([parte()[0] || 'hoy', id])));
export const cierra = () => { if (dentro > 0) { dentro--; atras(); } else corrige((r) => [r[0] ?? '']); };
/** Pantallas del móvil. Las demás son de la oficina. */
export const CAMPO = ['hoy', 'semana', 'buscar', 'mas', 'plano', 'revisa'];
/** Lleva al plano y lo centra en una zona o en un punto. */
export const alPlano = (que: string) => { sessionStorage.setItem('plano', que); ve(CAMPO.includes(parte()[0] ?? '') ? 'plano' : 'mapa'); };
/** Lo que un técnico puede mirar de la oficina, sin cambiar nada. */
export const CONSULTA = ['historico', 'partes', 'documentos', 'estadisticas'];

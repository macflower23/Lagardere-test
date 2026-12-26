// Adónde va el teclado: al cerrar una ventana, a quien la abrió; si un botón desaparece al tocarlo, a lo que quede a su lado.
import { capas } from '../ruta.ts';

/** Lo que se puede tocar con el teclado, en orden. */
export const tocables = (x: HTMLElement) => [...x.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')].filter((y) => y.offsetParent && y.tabIndex >= 0);

/** Quién tenía el foco, de qué tarjeta era y dónde estaba, por si ya no está al volver. */
export interface Origen { el: HTMLElement; k: string | undefined; /** Las tarjetas de al lado, por si la suya sale de la lista */ cerca: string[]; padres: HTMLElement[] }
// Un botón que se apaga mientras prepara algo suelta el foco antes de que se abra la ventana: se recuerda lo último pulsado.
let ultimo: { o: Origen | null; en: number; /** Con el ratón o con el dedo, no con el teclado */ dedo: boolean } = { o: null, en: 0, dedo: false };
export function origen(el: Element | null = document.activeElement): Origen | null {
  if (!(el instanceof HTMLElement) || el === document.body) return Date.now() - ultimo.en < 15_000 ? ultimo.o : null;
  const padres: HTMLElement[] = [];
  for (let p = el.parentElement; p && p !== document.body && p.id !== 'root'; p = p.parentElement) padres.push(p);
  const y = el.closest<HTMLElement>('[data-k]'), cerca: string[] = [];
  for (let n = y?.nextElementSibling; n instanceof HTMLElement && cerca.length < 3; n = n.nextElementSibling) if (n.dataset.k) cerca.push(n.dataset.k);
  const a = y?.previousElementSibling;
  if (a instanceof HTMLElement && a.dataset.k) cerca.push(a.dataset.k);
  return { el, k: y?.dataset.k, cerca, padres };
}
const saliendo = (x: Element) => !!x.closest('[data-sale]');
const sirve = (x: HTMLElement | null | undefined): x is HTMLElement => !!x?.isConnected && x.offsetParent !== null && !x.matches(':disabled') && !saliendo(x);
/** Se ve de verdad: ni debajo de la cabecera (ni de otra fija que haya debajo: lo dice su `scroll-margin-top`) ni tapado por la barra de abajo. Dentro de una ventana, en su trozo que se desplaza. */
const enVista = (x: HTMLElement) => {
  const r = x.getBoundingClientRect(), c = x.closest('.cuerpo')?.getBoundingClientRect(), suelto = !c && !x.closest('.cab,.barra,.pie-m,.pegada,.elegidos,.velo');
  const barra = suelto ? [...document.querySelectorAll('.pie-m,.pegada,.elegidos')].map((y) => y.getBoundingClientRect()).filter((y) => y.height && y.width > innerWidth / 2).map((y) => y.top) : [];
  const arriba = c?.top ?? (suelto ? (document.querySelector('.cab')?.getBoundingClientRect().bottom ?? 0) + (parseFloat(getComputedStyle(x).scrollMarginTop) || 0) : 0), abajo = Math.min(innerHeight, c?.bottom ?? innerHeight, ...barra);
  return r.top >= Math.max(0, arriba) - 1 && Math.min(r.bottom, r.top + 48) <= abajo + 1;
};
const deTarjeta = (k: string) => document.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"] .num,button[data-k="${CSS.escape(k)}"],.tra[data-k="${CSS.escape(k)}"]>button:nth-child(2)`);
/** Si nadie tiene el foco: a quien estaba, a su tarjeta, a la de al lado, a lo que haya cerca o a la ventana de encima; mejor a lo que se ve. Se repite un poco porque la lista puede cambiar al guardar. */
export function vuelve(o: Origen | null, ya = true) {
  let puesto: Element | null = null;
  const va = () => {
    const a = document.activeElement as HTMLElement | null, v = capas.at(-1)?.el() ?? null;
    if (a && a !== document.body && !saliendo(a) && (!v || v.contains(a)) && !(a === puesto && a !== v && !enVista(a))) return;
    const l = o ? [o.el, ...[o.k, ...o.cerca].map((k) => k && deTarjeta(k)), ...o.padres.filter((p) => p.isConnected && !saliendo(p) && (!v || v.contains(p))).map((p) => tocables(p).find((y) => !y.matches('input,textarea,select') && (!v || v.contains(y))))].filter((x): x is HTMLElement => sirve(x || null) && (!v || v.contains(x as HTMLElement))) : [];
    const x = l.find(enVista) ?? l[0] ?? v;
    if (!x || x === a) return;
    x.focus({ preventScroll: true });
    puesto = x;
    // Solo a quien va con el teclado se le mueve la lista: con el dedo, nada debe saltar.
    if (x !== v && !enVista(x) && x.matches(':focus-visible')) x.scrollIntoView({ block: 'nearest' });
  };
  if (ya) va();
  for (const ms of [60, 250, 700, 1500]) setTimeout(va, ms);
}
/** Al guardar o descartar desaparece la barra de cambios: se vuelve al último campo que se tocó. Con el dedo no, que saldría el teclado del móvil. */
export function aCampo(x: HTMLElement | null | undefined) {
  setTimeout(() => {
    const a = document.activeElement;
    if (!sirve(x) || (a && a !== document.body) || (ultimo.dedo && matchMedia('(pointer:coarse)').matches)) return;
    x.focus({ preventScroll: true });
    if (!enVista(x)) x.scrollIntoView({ block: 'nearest' });
  }, 30);
}
/** Después de deshacer algo con el teclado: a la tarjeta de ese trabajo, cuando la lista ya se ha recolocado. Si el foco se ha ido a otro sitio, se respeta. */
export function aTarjeta(k: string) {
  let puesto: Element | null = null;
  for (const ms of [30, 250, 700, 1500]) setTimeout(() => {
    const x = deTarjeta(k), a = document.activeElement;
    if (capas.length || !sirve(x) || (puesto && a !== puesto && a !== document.body)) return;
    x.focus({ preventScroll: true });
    puesto = x;
    if (!enVista(x)) x.scrollIntoView({ block: 'nearest' });
  }, ms);
}
// Lo que tiene el foco puede quitarse mucho después de tocarlo: al contestar el servidor, el menú de estado de una tarjeta cerrada pasa a ser una pastilla. Entonces, a su tarjeta o a lo de al lado.
let con: Origen | null = null, suya: Origen | null = null;
addEventListener('focusin', (e) => {
  const x = e.target as Element;
  con = x.matches(':focus-visible') && !x.matches('input,textarea,select') ? origen(x) : null;
  // Mientras no se pase a otra tarjeta, las de al lado son las de cuando se llegó a ella: al cerrarla se va al final de la lista.
  if (con?.k) { if (con.k === suya?.k) con.cerca = suya!.cerca; suya = con; }
});
addEventListener('pointerdown', () => { con = null; }, true);
new MutationObserver(() => {
  if (!con || con.el.isConnected || document.activeElement !== document.body) return;
  const o = con;
  con = null;
  vuelve(o);
}).observe(document.documentElement, { childList: true, subtree: true });
// Con el teclado (`detail` 0), lo que se acaba de pulsar puede haberse quitado: un filtro, «Hoy», «Quitar filtros».
addEventListener('click', (e) => {
  const b = e.isTrusted && (e.target as Element).closest('button,a,[role=button]');
  if (!b) return;
  ultimo = { o: origen(b), en: Date.now(), dedo: !!e.detail };
  if (!e.detail) vuelve(ultimo.o, false);
}, true);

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
/** Adónde se ha dicho que se va: la tarjeta de lo deshecho o el último campo tocado. Manda él: mientras dura, ni `vuelve` ni el observador llevan el foco a otro sitio. */
let rumbo: { a: () => HTMLElement | null | undefined } | null = null;
/** Si nadie tiene el foco: a quien estaba, a su tarjeta, a la de al lado, a lo que haya cerca o a la ventana de encima; mejor a lo que se ve. Se repite un poco porque la lista puede cambiar al guardar. */
export function vuelve(o: Origen | null, ya = true) {
  let puesto: Element | null = null;
  const va = () => {
    if (rumbo) return;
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
/** Lleva el foco adonde dice el rumbo, si ya se puede. */
const llega = () => {
  const x = !capas.length ? rumbo?.a() : null;
  if (!sirve(x)) return false;
  x.focus({ preventScroll: true });
  if (!enVista(x)) x.scrollIntoView({ block: 'nearest' });
  return true;
};
/** Pone rumbo y lo sigue hasta llegar. `fijo`: después aún va con él un rato, por si la lista se recoloca. Al tocar una tecla o la pantalla, se deja estar. */
function lleva(a: () => HTMLElement | null | undefined, fijo: boolean) {
  const este = (rumbo = { a }), ratos = [30, 220, 450, 500, 600, 600, 600];
  // Uno detrás de otro: en un aparato lento, todos de golpe se acabarían antes de que la lista cambie.
  const mira = (i: number) => setTimeout(() => {
    if (rumbo !== este) return;
    const va = llega();
    if (va ? fijo && i < ratos.length - 1 : i < 4) return void mira(i + 1);
    rumbo = null;
    // No se ve (su grupo está plegado, un filtro la quita): a lo de al lado, como siempre.
    if (!va) vuelve(con ?? suya);
  }, ratos[i]);
  mira(0);
}
/** Al guardar o descartar desaparece la barra de cambios: se vuelve al último campo que se tocó, salvo que ya se esté en otro sitio. Con el dedo no, que saldría el teclado del móvil. */
export function aCampo(x: HTMLElement | null | undefined) {
  if (x && !(ultimo.dedo && matchMedia('(pointer:coarse)').matches)) lleva(() => (document.activeElement === document.body || document.activeElement === x ? x : null), false);
}
/** Después de deshacer algo con el teclado: a la tarjeta de ese trabajo, y con ella si la lista se recoloca. */
export const aTarjeta = (k: string) => lleva(() => deTarjeta(k), true);
/** Lo mismo al guardar en una ventana, solo si se ha hecho con el teclado: con el ratón o con el dedo, nada salta. */
export const aSuTarjeta = (k: string) => { if (!ultimo.dedo && !matchMedia('(pointer:coarse)').matches) aTarjeta(k); };
/** Y a lo que se diga, cuando lo tocado ya no está o se vuelve de otra pantalla. */
export const aSitio = (a: () => HTMLElement | null | undefined) => { if (!ultimo.dedo && !matchMedia('(pointer:coarse)').matches) lleva(a, true); };
for (const t of ['keydown', 'pointerdown', 'wheel']) addEventListener(t, (e) => { if (!(e as KeyboardEvent).repeat) rumbo = null; }, { capture: true, passive: true });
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
  // Se ha quitado la barra de cambios, o al pasar de columna la tarjeta es otra: el foco va adonde se ha dicho, sin esperar.
  if (rumbo && document.activeElement === document.body) return void llega();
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

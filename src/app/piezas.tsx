// Las piezas comunes, en un solo sitio: `import { Hoja, Act, Total } from '../../piezas.tsx'`.
// Ventanas en piezas/ventanas.tsx · campos en campos.tsx · listas y filtros en listas.tsx · tarjetas en tarjetas.tsx · apartados y estados en bloques.tsx · datos seguidos en trozos.tsx
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { estaAtrasado, estaFuera } from '../comun/operaciones.ts';
import { enCorto, enLargo, relativo, type Dia } from '../comun/fechas.ts';
import { MODULO } from '../comun/permisos.ts';
import { SECCION, seccionDe, TIPO_PARTE, vaTarde, type Seccion } from '../comun/plan.ts';
import type { Trabajo } from '../comun/tipos.ts';
import { LABOR } from '../comun/vegetacion.ts';
import type { Icono } from './iconos.tsx';
import { atascado, lee, useEstado, type Vista } from './nucleo.ts';
import { cambiaAp } from './pantallas/marco/estructura.ts';
import { Pil } from './piezas/tarjetas.tsx';
import { mueve } from './piezas/ventanas.tsx';
import logo from './logo.jpg';

export * from './piezas/ventanas.tsx';
export { aCampo, origen, vuelve } from './piezas/foco.ts';
export * from './piezas/campos.tsx';
export * from './piezas/listas.tsx';
export * from './piezas/tarjetas.tsx';
export * from './piezas/bloques.tsx';
export * from './piezas/trozos.tsx';

export const Logo = ({ c = '' }: { c?: string }) => <span className={`logo ${c}`}><img src={logo} width="101" height="46" alt="Saidres de Trasdeza" /></span>;
/** El interruptor de aeropuerto: los dos nombres y el elegido relleno. Con un toque se cambia. Quien solo tiene uno ve su nombre. */
export function Aeropuertos({ c = '' }: { c?: string }) {
  const s = useEstado(), l = [...(s.yo?.aeropuertos ?? [])].sort((a, b) => b.localeCompare(a)), n = (a: string) => s.aeropuertos[a]?.nombre ?? a;
  if (l.length < 2) return <span className={`fijo ${c}`} data-ap={s.ap}>{n(s.ap)}</span>;
  return <div className={`aer ${c}`} role="group" aria-label="Aeropuerto" style={{ '--n': l.length, '--i': l.indexOf(s.ap) } as React.CSSProperties}>{l.map((a) => <button type="button" key={a} data-ap={a} aria-pressed={a === s.ap} onClick={() => cambiaAp(a)}>{n(a)}</button>)}</div>;
}

/** El nombre de la pantalla: en la pestaña del navegador y dicho en voz alta al cambiar. La zona que habla la pone App. */
export function usaTitulo(t: string) {
  const s = useEstado(), sitio = s.aeropuertos[s.ap]?.nombre ?? s.ap;
  useEffect(() => {
    if (!t) return;
    document.title = [t, sitio, 'Saidres'].filter(Boolean).join(' · ');
    const v = document.getElementById('voz');
    if (v) v.textContent = `${t}, ${sitio}`;
  }, [t, sitio]);
}

/* ---------- Lo que se recuerda ---------- */
const recuerdos = new Map<string, unknown>(), oyenR = new Set<() => void>();
let cambioR = 0;
/** Como `useState`, pero sigue ahí al cambiar de pantalla: filtros, vista, grupos plegados. Va por aeropuerto. */
export function useRecuerdo<T>(clave: string, ini: T | (() => T)): [T, (v: T | ((a: T) => T)) => void] {
  const { ap } = useEstado(), k = `${ap}|${clave}`;
  useSyncExternalStore((f) => { oyenR.add(f); return () => oyenR.delete(f); }, () => cambioR);
  if (!recuerdos.has(k)) recuerdos.set(k, typeof ini === 'function' ? (ini as () => T)() : ini);
  return [recuerdos.get(k) as T, (x) => recuerda(clave, typeof x === 'function' ? (x as (a: T) => T)(recuerdos.get(k) as T) : x, ap)];
}
/** Lo recordado ahora, sin quedarse a oírlo. */
export const recordado = (clave: string, ap = lee().ap) => recuerdos.get(`${ap}|${clave}`);
/** Para dejar una pantalla ya filtrada antes de ir a ella. Con `undefined`, lo olvida. */
export function recuerda(clave: string, v: unknown, ap = lee().ap) { const k = `${ap}|${clave}`; if (v === undefined) recuerdos.delete(k); else recuerdos.set(k, v); cambioR++; for (const f of oyenR) f(); }

/* ---------- Estado de un trabajo ---------- */
export type Sit = [Icono, string, string];
/** ¿Se le ha pasado el día? Celdas, filtros, fechas y pastillas preguntan aquí. Un aviso no se atrasa: sigue saliendo hasta que se resuelve. Y en la oficina, lo que espera una aprobación ya tiene su sitio. */
export { vaTarde };
/** Un aviso de otro día que sigue sin resolver: «Desde el 21/12». En lo demás, vacío. */
export const desdeEl = (t: Trabajo, hoy: Dia) => (seccionDe(t) === 'avisos' && estaAtrasado(t, hoy) ? `Desde el ${enCorto(t.previsto).slice(0, 5)}` : '');
/** Qué es, en una palabra o dos: su categoría y, si no la tiene, la clase de trabajo. */
export const claseDe = (t: Trabajo) => (t.categoria && t.categoria !== t.titulo ? t.categoria : t.labor ? LABOR[t.labor].nombre.replace(/^Actuación (.)/, (_, x: string) => x.toUpperCase()) : t.modulo === 'vegetacion' ? SECCION[seccionDe(t)] : MODULO[t.modulo].uno);
export function situacion(t: Vista, hoy: Dia, oficina = false): Sit {
  if (t.rechazados) return ['alerta', 'rojo', 'No enviado'];
  if (t.porEnviar) return ['nube', 'azul', 'Por enviar'];
  if (oficina && estaFuera(t)) return ['alerta', 'rojo', 'Fuera de límite'];
  if (oficina && t.presupuesto === 'aprobar') return ['sello', 'viola', 'Por aprobar'];
  if (t.estado === 'completado') return ['ok', 'verde', 'Completado'];
  if (t.estado === 'noaplica') return ['x', 'gris', 'No aplica'];
  if (vaTarde(t, hoy, oficina) && (oficina || t.estado === 'previsto')) return ['alerta', 'rojo', 'Atrasado'];
  if (t.estado === 'material') return ['pausa', 'gris', 'Sin material'];
  if (t.estado === 'curso') return ['hora', 'azul', 'En curso'];
  return ['hora', 'ambar', 'Pendiente'];
}
export const Est = ({ s }: { s: Sit }) => <Pil c={s[1]}>{s[2]}</Pil>;
const OFICIO: [RegExp, Icono][] = [[/font|agua|grifo|ba[ñn]o|bomba/i, 'agua'], [/elect|lumin|alumb/i, 'luz'], [/temperatura|acs|clima|calef/i, 'calor'], [/puerta|carpint|cerraj|vallado|persiana/i, 'puerta'], [/pozo|fosa|grasas|arqueta|sanea/i, 'fosa'], [/limpi|aseo/i, 'limpio'], [/alba[ñn]il|techo|pintura|obra/i, 'obra']];
/** El dibujo de un mantenimiento sale de su nombre. El orden cuenta: «agua caliente» es calor antes que agua. */
const DIBUJO: [RegExp, Icono][] = [[/temperatura|acs|caliente|calor|clima/i, 'calor'], [/pozo|fosa|grasa|arqueta|sanea/i, 'fosa'], [/foto/i, 'foto'], [/hierba|altura|jard[ií]n|siega|desbroce/i, 'verde'], [/ayuda|baliza|alumbrad|lumin|luces|el[eé]ctr/i, 'luz'], [/presi[oó]n|agua|bomba|grifo/i, 'agua'], [/infantil|sala|vestuario/i, 'casa'], [/puerta|persiana|vallado/i, 'puerta'], [/limpi|aseo|ba[ñn]o|papelera/i, 'limpio'], [/medi[dc]|nivel|control/i, 'regla']];
export const iconoDe = (nombre: string): Icono => DIBUJO.find(([r]) => r.test(nombre))?.[1] ?? 'lista';
/** El icono de cada apartado del día: el mismo en la planificación, el móvil y las listas. */
export const ICONO_S: Record<Seccion, Icono> = { extra: 'rayo', preventivos: 'escudo', incidencias: 'alerta', avisos: 'campana', mensual: 'regla', diario: 'limpio', desbroce: 'verde', vallado: 'puerta', puntual: 'llave', parte: 'foto' };
/** De un mantenimiento, el dibujo de su nombre, como en Mantenimientos; lo demás del campo, el de su apartado. */
export const oficio = (t: Trabajo): Icono => (t.tipo && t.modulo !== 'incidencias' && t.modulo !== 'preventivos' && t.tipo !== TIPO_PARTE ? iconoDe(t.categoria || t.titulo) : t.modulo === 'vegetacion' ? ICONO_S[seccionDe(t)] : (OFICIO.find(([r]) => r.test(t.categoria)) ?? OFICIO.find(([r]) => r.test(t.titulo)))?.[1] ?? (t.modulo === 'preventivos' ? 'plan' : 'lista'));
export const tecnicosDe = (t: Trabajo) => Object.values(t.tecnicos).join(', ');
export const cuando = (t: Trabajo, hoy: Dia) => t.sinFecha ? 'Sin fecha' : t.hasta && t.hasta > t.previsto ? `Hasta el ${enLargo(t.hasta).toLowerCase()}` : [relativo(t.previsto, hoy), t.hora].filter(Boolean).join(', ');
export const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** La cifra de un globo: hasta 99 y después «99+». */
export const tope = (n: number) => (n > 99 ? '99+' : String(n));
/** Situación de los envíos: color, icono y texto. */
export function sitRed(s = lee()): { c: string; i: Icono; t: string } {
  const mal = s.envios.filter((x) => x.estado === 'rechazado').length, n = s.envios.length - mal;
  if (mal) return { c: 'rojo', i: 'alerta', t: `${mal} ${mal === 1 ? 'rechazado' : 'rechazados'}` };
  if (!s.enLinea) return { c: 'ambar', i: 'sinred', t: n ? `${n} por enviar` : 'Sin conexión' };
  if (atascado(s)) return { c: 'ambar', i: 'nube', t: `${n} por enviar` };
  return n ? { c: 'azul', i: 'nube', t: `Enviando ${n}` } : { c: 'verde', i: 'nubeok', t: 'Todo enviado' };
}

/* ---------- Movimiento de las tarjetas al cambiar de sitio ---------- */
export function useMudanza(dep: unknown) {
  const caja = useRef<HTMLDivElement>(null), antes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    if (!caja.current) return;
    const y = new Map<string, number>(), base = caja.current.getBoundingClientRect().top, prim = !antes.current.size;
    caja.current.querySelectorAll<HTMLElement>('[data-k]').forEach((x) => {
      const k = x.dataset.k!, b = x.getBoundingClientRect().top - base, a = antes.current.get(k);
      y.set(k, b);
      if (prim) return;
      if (a === undefined) mueve(x, [{ opacity: 0, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }]);
      else if (Math.abs(a - b) > 1 && Math.abs(a - b) < 1600) mueve(x, [{ transform: `translateY(${a - b}px)` }, { transform: 'none' }], { duration: 300 });
    });
    antes.current = y;
  }, [dep]);
  return caja;
}

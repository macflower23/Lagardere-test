// La tarjeta del técnico y sus apartados.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { diasEntre, enCorto, horaHecho } from '../../../comun/fechas.ts';
import { responde } from '../../../comun/fichas.ts';
import { falta, fotosDe } from '../../../comun/operaciones.ts';
import { agrupa, corto, desdeCuando, llevaTabla, SECCION, type Apartado, type Grupo } from '../../../comun/plan.ts';
import { cifraZ } from '../../../comun/vegetacion.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, claseDe, desdeEl, Hoja, situacion, Tar, useMudanza, vaTarde, VerMas } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { completa } from '../estados.tsx';
import { Foto, Mete } from '../ficha/Fotos.tsx';
import { ICONO_S } from '../planificacion/Dia.tsx';
import { conCamara, type GrupoT } from './mios.ts';

/** «23/12», y con el año solo si es otro. */
const dm = (d: string, hoy: string) => (d.slice(0, 4) === hoy.slice(0, 4) ? enCorto(d).slice(0, 5) : enCorto(d));
/** Abajo a la derecha: la hora si la tiene; si no, el día. De lo hecho hoy, a qué hora. `d`: el día que se está viendo. */
function cuando(t: Vista, hoy: string, d: string): string {
  const dia = (x: string) => ({ '-1': 'Ayer', 0: 'Hoy', 1: 'Mañana' })[diasEntre(hoy, x)] ?? dm(x, hoy);
  if (!t.abierto) { const x = t.completado?.dia ?? t.cerrado ?? t.previsto; return (x === hoy && t.completado && horaHecho(t.completado)) || dia(x); }
  if (t.sinFecha) return 'Sin fecha';
  if (t.hasta && t.hasta > t.previsto && t.hasta >= hoy && t.previsto <= hoy) return `Hasta el ${dm(t.hasta, hoy)}`;
  return desdeEl(t, hoy) || (vaTarde(t, hoy, false) ? `Era el ${dm(t.previsto, hoy)}` : t.previsto === d && t.hora ? t.hora : dia(t.previsto));
}
/** Lo que se rellena por partes dice cuánto lleva; lo demás, dónde es. */
function dato(t: Vista): [Icono, string] {
  const p = t.pasada, x = t.abierto && llevaTabla(t);
  if (t.zonaId && p) { const z = { clase: t.labor === 'corte' ? 'vallado' : 'area' } as const; return ['pincel', t.abierto ? `${Math.round((p.m2 / (p.total || 1)) * 100)} %, faltan ${cifraZ(z, Math.max(0, p.total - p.m2))}` : cifraZ(z, p.m2)]; }
  return x && x.que !== 'filas' ? ['regla', `${x.n} de ${x.de} ${x.que}`] : ['lugar', t.lugar || t.zona || 'Sin lugar'];
}
/** Debajo de «Preventivos», una etiqueta que diga «Preventivo» no dice nada: ahí solo sale su categoría. */
const etiqueta = (t: Vista, entero?: boolean) => (entero || (t.categoria && t.categoria !== t.titulo) ? claseDe(t) : '');
/** La explicación de una actuación extraordinaria manda sobre el resto del día: se lee sin abrir la ficha. Hasta tres renglones y, si hay más, «Leer todo». */
function Explica({ t }: { t: Vista }) {
  const yo = useRef<HTMLParagraphElement>(null), [corta, ponCorta] = useState(false), [todo, ponTodo] = useState(false);
  useLayoutEffect(() => { const x = yo.current!, mira = () => { if (!todo) ponCorta(x.scrollHeight > x.clientHeight + 2); }, o = new ResizeObserver(mira); mira(); o.observe(x); return () => o.disconnect(); }, [t.descripcion, todo]);
  return <div className="expl"><p ref={yo} className={`saltos${todo ? '' : ' tresl'}`}>{t.descripcion}</p>{(corta || todo) && <button type="button" className="enl" aria-expanded={todo} aria-label={`${todo ? 'Leer menos' : 'Leer todo'}: ${t.titulo}`} onClick={() => ponTodo(!todo)}>{todo ? 'Leer menos' : 'Leer todo'}</button>}</div>;
}
/** `entero`: fuera de su apartado, «Z-05» a secas no dice si es desbroce o corte. `foto`: se puede trabajar desde aquí. */
export function Tarjeta({ t, foto, entero, d }: { t: Vista; foto?: boolean; entero?: boolean; d?: string }) {
  const s = useEstado(), [i, k, e] = situacion(t, s.hoy), [di, lugar] = dato(t), abierta = { foto: () => conCamara(t.id) };
  const cam = !t.abierto ? (t.estado === 'noaplica' ? 'no' : 'hecho') : !puedo('trabajar', s) ? 'ver' : foto && !t.bloques.some(responde) && (!falta(t) || falta(t)?.que === 'foto') ? abierta : 'abre';
  return <Tar id={t.id} n={t.numero ?? 'Nuevo'} abre={() => abre(t.id, 'ejecucion')} k={k} ei={e === 'En curso' || e === 'Pendiente' ? undefined : i} est={e === 'Atrasado' ? 'Sin hacer' : e === 'Completado' ? 'Hecho' : e} {...((t.maximo || t.labor === 'extra') && { max: t.maximo ? 'MÁXIMO' : 'EXTRA' })} t={entero ? t.titulo : corto(t)} i={di} lugar={lugar} {...(t.labor === 'extra' && t.descripcion && { nota: <Explica t={t} /> })} cat={etiqueta(t, entero)} hora={cuando(t, s.hoy, d ?? s.hoy)} mal={vaTarde(t, s.hoy, false)} cam={cam} />;
}
const HUECOS = 6;
/** El parte de trabajos son sus fotos: se hacen y se ven aquí mismo. Tocar una abre la ficha. */
function Parte({ t, foto, d }: { t: Vista; foto?: boolean; entero?: boolean; d?: string }) {
  const s = useEstado(), l = fotosDe(t), mete = !!foto && t.abierto && puedo('trabajar', s), caben = HUECOS - Number(mete), V = l.length > caben ? l.slice(0, caben - 1) : l, va = () => abre(t.id, 'ejecucion');
  if (t.rechazados || (!l.length && !mete)) return <Tarjeta t={t} {...(foto && { foto })} {...(d && { d })} />;
  return (
    <div className="parte-t" data-k={t.id}><div className="minis">{mete && <Mete haz={() => conCamara(t.id)} aria={`Añadir foto: ${t.titulo}`} />}{V.map(([k, f], i) => <Foto key={k} t={t.id} f={f} n={i + 1} abre={va} />)}{V.length < l.length && <button type="button" className="mete" aria-label={`Ver las ${l.length} fotos`} onClick={va}><b>+{l.length - V.length}</b>fotos</button>}</div>
      {mete && l.length > 0 && <button type="button" className="b2" onClick={() => void completa(t)}><Ic n="ok" />Completar el parte</button>}</div>
  );
}
/** Un apartado con sus tarjetas. Con muchas, enseña las primeras: lo de hoy no puede quedar enterrado debajo. */
export function Bloque({ i, t, l, foto, max = 99, n, parte, d, entero }: { i: Icono; t: string; l: Vista[]; foto?: boolean; entero?: boolean; max?: number; n?: ReactNode; /** Son partes de trabajo: con sus fotos a la vista */ parte?: boolean; d?: string }) {
  const caja = useMudanza(l.map((x) => x.id).join()), [todo, ponTodo] = useState(false), V = todo || l.length <= max + 1 ? l : l.slice(0, max), Una = parte ? Parte : Tarjeta;
  return l.length > 0 && <Apt i={i} t={t} n={n ?? l.length} c="suelto"><div className="lista" ref={caja}>{V.map((x) => <Una key={x.id} t={x} {...(d && { d })} {...(foto && { foto })} {...(entero && { entero })} />)}</div><VerMas n={l.length - V.length} haz={() => ponTodo(true)} /></Apt>;
}
/** Lo mismo sin hacer varias veces: cuántos trabajos son, dónde y desde cuándo. */
function Junta({ g, abre: va }: { g: Grupo<Vista>; abre: () => void }) {
  const { hoy } = useEstado(), t = g.l[0]!, L = [...new Set(g.l.map((x) => x.lugar || x.zona).filter(Boolean))];
  return <Tar n={`${g.l.length} trabajos`} abre={va} k="rojo" ei="alerta" est="Sin hacer" t={g.t} lugar={L.length > 1 ? `${L.length} lugares` : L[0] || 'Sin lugar'} cat={claseDe(t)} hora={`Desde el ${dm(desdeCuando(g.l), hoy)}`} mal cam="ver" />;
}
/** Lo que se quedó sin hacer: una tarjeta por clase, no una por día. Al abrirla, las mismas tarjetas de siempre. */
export function Tarde({ l }: { l: Vista[] }) {
  const [k, pon] = useState<string | null>(null), G = agrupa(l), g = G.find((x) => x.k === k);
  return l.length > 0 && <Apt i="hora" t="Quedó sin hacer" n={l.length} c="suelto"><div className="lista">{G.map((x) => (x.l.length > 1 ? <Junta key={x.k} g={x} abre={() => pon(x.k)} /> : <Tarjeta key={x.k} t={x.l[0]!} foto entero />))}</div>
    {g && <Hoja t={g.t} sub={`${g.l.length} sin hacer`} cierra={() => pon(null)}><div className="lista">{g.l.map((t) => <Tarjeta key={t.id} t={t} foto entero />)}</div></Hoja>}</Apt>;
}
/** Los apartados del día, en el orden en que se leen, solo con lo que cuenta ese día. `ve`: los que se quieren ver. */
export const Apartados = ({ l, d, foto, ve = () => true }: { l: readonly Apartado<Vista>[]; d: string; foto?: boolean; ve?: (t: Vista) => boolean }) => { const { hoy } = useEstado(); return <>{l.map((x) => <Bloque key={x.k} i={ICONO_S[x.k]} t={SECCION[x.k]} l={x.suyo.filter(ve)} d={d} parte={x.k === 'parte'} n={d <= hoy ? `${x.hechos} de ${x.total}` : x.total} {...(foto && { foto })} />)}</>; };
/** Lo que se ve ese día sin sumar en él, debajo de lo suyo. */
export const Aparte = ({ l, d, foto }: { l: readonly GrupoT[]; d: string; foto?: boolean }) => <>{l.map((g) => <Bloque key={g.t} {...g} d={d} entero {...(foto && { foto })} />)}</>;

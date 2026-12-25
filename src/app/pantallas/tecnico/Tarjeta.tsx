// La tarjeta del técnico y sus apartados.
import { useState, type ReactNode } from 'react';
import { conHora, diasEntre, enCorto } from '../../../comun/fechas.ts';
import { responde } from '../../../comun/fichas.ts';
import { falta, fotosDe } from '../../../comun/operaciones.ts';
import { agrupa, corto, desdeCuando, hojaDe, llevaTabla, SECCION } from '../../../comun/plan.ts';
import { cifraZ } from '../../../comun/vegetacion.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, claseDe, desdeEl, situacion, Tar, useMudanza, vaTarde, VerMas } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { completa } from '../estados.tsx';
import { Foto, Mete } from '../ficha/Fotos.tsx';
import { HojaGrupo, ICONO_S } from '../planificacion/Dia.tsx';
import { conCamara } from './mios.ts';

/** «23/12», y con el año solo si es otro. */
const dm = (d: string, hoy: string) => (d.slice(0, 4) === hoy.slice(0, 4) ? enCorto(d).slice(0, 5) : enCorto(d));
/** Abajo a la derecha: la hora si la tiene; si no, el día. De lo hecho hoy, a qué hora. `d`: el día que se está viendo. */
function cuando(t: Vista, hoy: string, d: string): string {
  const dia = (x: string) => ({ '-1': 'Ayer', 0: 'Hoy', 1: 'Mañana' })[diasEntre(hoy, x)] ?? dm(x, hoy);
  if (!t.abierto) { const x = t.completado?.dia ?? t.cerrado ?? t.previsto; return (x === hoy && t.completado && conHora(t.completado.en, '')) || dia(x); }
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
/** `entero`: fuera de su apartado, «Z-05» a secas no dice si es desbroce o corte. `foto`: se puede trabajar desde aquí. */
export function Tarjeta({ t, foto, entero, d }: { t: Vista; foto?: boolean; entero?: boolean; d?: string }) {
  const s = useEstado(), [i, k, e] = situacion(t, s.hoy), [di, lugar] = dato(t), abierta = { foto: () => conCamara(t.id) };
  const cam = !t.abierto ? (t.estado === 'noaplica' ? 'no' : 'hecho') : foto && puedo('trabajar', s) && !t.bloques.some(responde) && (!falta(t) || falta(t)?.que === 'foto') ? abierta : 'abre';
  return <Tar id={t.id} n={t.numero ?? 'Nuevo'} abre={() => abre(t.id, 'ejecucion')} k={k} ei={e === 'En curso' || e === 'Pendiente' ? undefined : i} est={e === 'Atrasado' ? 'Sin hacer' : e === 'Completado' ? 'Hecho' : e} {...((t.maximo || t.labor === 'extra') && { max: t.maximo ? 'MÁXIMO' : 'EXTRA' })} t={entero ? t.titulo : corto(t)} i={di} lugar={lugar} cat={claseDe(t)} hora={cuando(t, s.hoy, d ?? s.hoy)} mal={vaTarde(t, s.hoy, false)} cam={cam} />;
}
const HUECOS = 6;
/** El parte de trabajos son sus fotos: se hacen y se ven aquí mismo. Tocar una abre la ficha. */
function Parte({ t, foto, d }: { t: Vista; foto?: boolean; d?: string }) {
  const s = useEstado(), l = fotosDe(t), mete = !!foto && t.abierto && puedo('trabajar', s), caben = HUECOS - Number(mete), V = l.length > caben ? l.slice(0, caben - 1) : l, va = () => abre(t.id, 'ejecucion');
  if (t.rechazados || (!l.length && !mete)) return <Tarjeta t={t} {...(foto && { foto })} {...(d && { d })} />;
  return (
    <div className="parte-t" data-k={t.id}><div className="minis">{mete && <Mete haz={() => conCamara(t.id)} aria={`Añadir foto: ${t.titulo}`} />}{V.map(([k, f], i) => <Foto key={k} t={t.id} f={f} n={i + 1} abre={va} />)}{V.length < l.length && <button type="button" className="mete" aria-label={`Ver las ${l.length} fotos`} onClick={va}><b>+{l.length - V.length}</b>fotos</button>}</div>
      {mete && l.length > 0 && <button type="button" className="b2" onClick={() => void completa(t)}><Ic n="ok" />Completar el parte</button>}</div>
  );
}
/** Un apartado con sus tarjetas. Con muchas, enseña las primeras: lo de hoy no puede quedar enterrado debajo. */
export function Bloque({ i, t, l, foto, max = 99, n, parte, d }: { i: Icono; t: string; l: Vista[]; foto?: boolean; max?: number; n?: ReactNode; /** Son partes de trabajo: con sus fotos a la vista */ parte?: boolean; d?: string }) {
  const caja = useMudanza(l.map((x) => x.id).join()), [todo, ponTodo] = useState(false), V = todo || l.length <= max + 1 ? l : l.slice(0, max), Una = parte ? Parte : Tarjeta;
  return l.length > 0 && <Apt i={i} t={t} n={n ?? l.length} c="suelto"><div className="lista" ref={caja}>{V.map((x) => <Una key={x.id} t={x} {...(d && { d })} {...(foto && { foto })} />)}</div><VerMas n={l.length - V.length} haz={() => ponTodo(true)} /></Apt>;
}
/** Lo que se quedó sin hacer: una tarjeta por clase, no una por día. */
export function Tarde({ l }: { l: Vista[] }) {
  const { hoy } = useEstado(), [k, pon] = useState<string | null>(null), G = agrupa(l), g = G.find((x) => x.k === k);
  return l.length > 0 && <Apt i="hora" t="Quedó sin hacer" n={l.length} c="suelto"><div className="lista">{G.map((x) => { const t = x.l[0]!; return x.l.length > 1 ? <Tar key={x.k} n={`${x.l.length} ${/^(Z|T)-/.test(corto(t)) ? 'veces' : 'días'}`} abre={() => pon(x.k)} k="rojo" ei="alerta" est="Sin hacer" t={x.t} lugar={t.lugar || t.zona || 'Sin lugar'} cat={claseDe(t)} hora={`Desde el ${dm(desdeCuando(x.l), hoy)}`} mal cam="abre" /> : <Tarjeta key={x.k} t={t} foto entero />; })}</div>{g && <HojaGrupo g={g} cierra={() => pon(null)} />}</Apt>;
}
/** Los apartados del día, en el orden en que se leen. */
export const Apartados = ({ l, d, foto }: { l: Vista[]; d: string; foto?: boolean }) => { const s = useEstado(); return <>{hojaDe(l, d, s.hoy, ficha(s)?.modulos ?? []).secciones.map((x) => <Bloque key={x.k} i={ICONO_S[x.k]} t={SECCION[x.k]} l={x.l} d={d} parte={x.k === 'parte'} n={d <= s.hoy ? `${x.hechos} de ${x.l.length}` : x.l.length} {...(foto && { foto })} />)}</>; };

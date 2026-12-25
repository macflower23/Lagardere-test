// La tarjeta del técnico y sus apartados.
import { useState, type ReactNode } from 'react';
import { enCorto, relativo } from '../../../comun/fechas.ts';
import { responde } from '../../../comun/fichas.ts';
import { falta } from '../../../comun/operaciones.ts';
import { agrupa, corto, desdeCuando, hojaDe, SECCION } from '../../../comun/plan.ts';
import type { Icono } from '../../iconos.tsx';
import { ficha, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, claseDe, desdeEl, situacion, Tar, useMudanza, vaTarde, VerMas } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { HojaGrupo, ICONO_S } from '../planificacion/Dia.tsx';
import { conCamara } from './mios.ts';

const cuando = (t: Vista, hoy: string) => (t.sinFecha && t.abierto ? 'Sin fecha' : t.hasta && t.hasta > t.previsto && t.abierto && t.hasta >= hoy && t.previsto <= hoy ? `Hasta el ${enCorto(t.hasta)}` : desdeEl(t, hoy) || (vaTarde(t, hoy, false) ? `Era el ${enCorto(t.previsto)}` : t.previsto === hoy && t.hora ? t.hora : relativo(t.previsto, hoy)));
/** `entero`: fuera de su apartado, «Z-05» a secas no dice si es desbroce o corte. `foto`: se puede trabajar desde aquí. */
export function Tarjeta({ t, foto, entero }: { t: Vista; foto?: boolean; entero?: boolean }) {
  const s = useEstado(), [i, k, e] = situacion(t, s.hoy), tarde = vaTarde(t, s.hoy, false), abierta = { foto: () => conCamara(t.id) };
  const cam = !t.abierto ? (t.estado === 'noaplica' ? 'no' : 'hecho') : foto && puedo('trabajar', s) && !t.bloques.some(responde) && (!falta(t) || falta(t)?.que === 'foto') ? abierta : 'abre';
  return <Tar id={t.id} n={t.numero ?? 'Nuevo'} abre={() => abre(t.id, 'ejecucion')} k={k} ei={e === 'En curso' || e === 'Pendiente' ? undefined : i} est={e === 'Atrasado' ? 'Sin hacer' : e === 'Completado' ? 'Hecho' : e} {...((t.maximo || t.labor === 'extra') && { max: t.maximo ? 'MÁXIMO' : 'EXTRA' })} t={entero ? t.titulo : corto(t)} lugar={t.lugar || t.zona || 'Sin lugar'} cat={claseDe(t)} hora={cuando(t, s.hoy)} mal={tarde} cam={cam} />;
}
/** Un apartado con sus tarjetas. Con muchas, enseña las primeras: lo de hoy no puede quedar enterrado debajo. */
export function Bloque({ i, t, l, foto, max = 99, n, entero }: { i: Icono; t: string; l: Vista[]; foto?: boolean; max?: number; n?: ReactNode; entero?: boolean }) {
  const caja = useMudanza(l.map((x) => x.id).join()), [todo, ponTodo] = useState(false), V = todo || l.length <= max + 1 ? l : l.slice(0, max);
  return l.length > 0 && <Apt i={i} t={t} n={n ?? l.length} c="suelto"><div className="lista" ref={caja}>{V.map((x) => <Tarjeta key={x.id} t={x} {...(entero && { entero })} {...(foto && { foto })} />)}</div><VerMas n={l.length - V.length} haz={() => ponTodo(true)} /></Apt>;
}
/** Lo que se quedó sin hacer: una tarjeta por clase, no una por día. */
export function Tarde({ l }: { l: Vista[] }) {
  const [k, pon] = useState<string | null>(null), G = agrupa(l), g = G.find((x) => x.k === k);
  return l.length > 0 && <Apt i="hora" t="Quedó sin hacer" n={l.length} c="suelto"><div className="lista">{G.map((x) => { const t = x.l[0]!; return x.l.length > 1 ? <Tar key={x.k} n={`${x.l.length} ${/^(Z|T)-/.test(corto(t)) ? 'veces' : 'días'}`} abre={() => pon(x.k)} k="rojo" ei="alerta" est="Sin hacer" t={x.t} lugar={t.lugar || t.zona || 'Sin lugar'} cat={claseDe(t)} hora={`Desde el ${enCorto(desdeCuando(x.l))}`} mal cam="abre" /> : <Tarjeta key={x.k} t={t} foto entero />; })}</div>{g && <HojaGrupo g={g} cierra={() => pon(null)} />}</Apt>;
}
/** Los apartados del día, en el orden en que se leen. */
export const Apartados = ({ l, d, foto }: { l: Vista[]; d: string; foto?: boolean }) => { const s = useEstado(); return <>{hojaDe(l, d, s.hoy, ficha(s)?.modulos ?? []).secciones.map((x) => <Bloque key={x.k} i={ICONO_S[x.k]} t={SECCION[x.k]} l={x.l} n={d <= s.hoy ? `${x.hechos} de ${x.l.length}` : x.l.length} {...(foto && { foto })} />)}</>; };

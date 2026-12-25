// Mis tareas: lo que pide atención y lo de hoy. Cada fila lleva a su sitio.
import { Fragment, useState } from 'react';
import { nombreMes } from '../../../comun/fechas.ts';
import { puede } from '../../../comun/permisos.ts';
import { hojaDe, quienDe } from '../../../comun/plan.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, trabajos, useEstado, type Estado, type Vista } from '../../nucleo.ts';
import { Cajon, cierraHoja, Fallida, Hueco, ListaLarga, oficio, Opt, Subt, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { HojaRazon, listaDe, lleva, RAZON, useAtencion, useSinEmitir, type Razon } from '../comun.tsx';
import { alDia } from '../planificacion/Planificacion.tsx';

/** Lo que pide atención, con su cifra y adónde lleva: a una lista ya filtrada (`va`) o a una ventana (`ver`). */
export interface Pide { k: string; i: Icono; t: string; /** `null`: aún no se sabe */ n: number | null; c: string; /** «47 trabajos» */ s: string; va?: (() => void) | null; ver?: Razon }
const uds = (n: number | null, uno: string, varios: string) => (n === null ? '…' : `${n} ${n === 1 ? uno : varios}`);
/** El globo, la banda del Resumen y este panel salen de aquí: dicen siempre lo mismo. `n`, trabajos distintos y zonas; un trabajo que está en dos sitios cuenta una vez. */
export function usePendiente(): { n: number; l: Pide[]; meses: number; /** Lo que aún no se sabe: sin eso no se dice que todo está al día */ falta: '' | 'la certificación' | 'las zonas' } {
  const s = useEstado(), m = ficha(s), M = m?.modulos ?? [], inc = M.includes('incidencias'), veg = M.includes('vegetacion'), dinero = inc && puede(m, 'importes'), meses = useSinEmitir(), { R, sobre, toca, n, aprobar } = useAtencion();
  const lista = (k: Razon) => R.find((x) => x.k === k)?.l ?? [], de = (k: Razon, uno: string, varios: string): Pide => { const x = k === 'aprobar' && !aprobar ? null : (R.find((y) => y.k === k)?.n ?? 0), va = listaDe(k); return { k, i: RAZON[k].i, t: RAZON[k].t, n: x, c: RAZON[k].c, s: uds(x, uno, varios), ...(va ? { va } : { ver: k }) }; };
  const zonas = (k: 'limite' | 'toca', i: Icono, t: string, cuantas: number, c: string): Pide => { const x = s.zonas ? cuantas : null; return { k, i, t, n: x, c, s: uds(x, 'zona', 'zonas'), va: () => lleva('revisiones', { celdas: [k] }) }; }, solos = lista('avisos').filter((t) => !Object.keys(t.tecnicos).length).length;
  return { n, meses: meses?.length ?? 0, falta: veg && !s.zonas ? 'las zonas' : dinero && !meses ? 'la certificación' : '', l: [
    ...(veg ? [de('extra', 'trabajo', 'trabajos')] : []), de('tarde', 'trabajo', 'trabajos'), ...(M.some((x) => x !== 'incidencias') ? [de('fuera', 'trabajo', 'trabajos')] : []),
    ...(veg ? [zonas('limite', 'regla', 'Sobre el límite', sobre, 'rojo'), zonas('toca', 'verde', 'Toca ya', toca, 'ambar'), { ...de('avisos', 'aviso', 'avisos'), t: 'Avisos abiertos' }, { k: 'solos', i: 'persona' as const, t: 'Sin técnico', n: solos, c: 'ambar', s: uds(solos, 'aviso', 'avisos'), va: () => lleva('avisos', { celdas: ['avisos', 'nadie'] }) }] : []),
    ...(dinero ? [de('aprobar', 'presupuesto', 'presupuestos')] : []), ...(inc ? [de('material', 'incidencia', 'incidencias'), de('nadie', 'incidencia', 'incidencias')] : []),
    ...(dinero ? [{ k: 'meses', i: 'euro' as const, t: 'Sin certificar', n: meses ? meses.length : null, c: 'ambar', s: !meses ? '…' : meses.length > 1 ? `${meses.length} meses. El primero, ${nombreMes(meses[0]!).toLowerCase()}` : meses[0] ? nombreMes(meses[0]) : '', va: () => lleva('certificacion', { celdas: meses?.slice(0, 1) ?? [] }) }] : []),
  ] };
}
/** No hay nada que enseñar y tampoco se puede decir que no haya nada: ha fallado o no hay conexión. */
export const sinDatos = (s: Estado) => !trabajos(s).length && (s.carga === 'error' || (s.carga === 'lista' && !s.enLinea));
/** Lo de hoy: la misma hoja que la planificación. `suyo`, lo que cuenta hoy y sigue sin hacer; lo demás que se enseña hoy sin contar, cada cosa en su grupo. */
function deHoy(s: Estado) {
  const h = hojaDe(trabajos(s), s.hoy, s.hoy, ficha(s)?.modulos ?? []), pend = (l: Vista[]) => l.filter((t) => t.abierto).sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99')), otros = pend(h.otros), fin = (t: Vista) => t.hasta || t.previsto;
  return { suyo: pend(h.secciones.flatMap((x) => x.suyo)), otros: [['Siguen abiertos de antes', otros.filter((t) => !t.sinFecha && fin(t) < s.hoy)], ['En curso sin día puesto', otros.filter((t) => t.sinFecha)], ['Siguen otros días', otros.filter((t) => !t.sinFecha && fin(t) > s.hoy)]] as [string, Vista[]][] };
}
/** Lo del globo: rojo si algo exige actuar; si solo queda lo de hoy, negro. */
export function useTareas() {
  const s = useEstado(), { n } = useAtencion();
  // Con la mitad de los datos no se dice ninguna cifra.
  return s.carga === 'cargando' ? { n: 0, urge: false } : { n: n || deHoy(s).suyo.length, urge: n > 0 };
}
export function MisTareas({ cierra }: { cierra: () => void }) {
  const s = useEstado(), P = usePendiente(), l = P.l.filter((x) => x.n), [ver, ponVer] = useState<Razon | null>(null), { suyo: hoy, otros } = deHoy(s), va = (f: () => void) => { cierraHoja(); f(); };
  const nada = !l.length && !hoy.length && otros.every(([, x]) => !x.length), espera = s.carga === 'cargando' || sinDatos(s), sub = espera ? '' : [P.n > 0 && uds(P.n, 'pendiente', 'pendientes'), P.meses > 0 && `${uds(P.meses, 'mes', 'meses')} sin certificar`, `${hoy.length || 'nada'} para hoy`].filter(Boolean).join(' · ').replace(/^nada/, 'Nada');
  const grupo = (t: string, x: Vista[]) => x.length > 0 && <Fragment key={t}><Subt t={t} n={x.length} /><ListaLarga l={x} c="filas" nombre={t} paso={30}>{(y) => <Opt key={y.id} i={oficio(y)} t={<span title={y.titulo}>{y.titulo}</span>} s={[y.hora, y.lugar].filter(Boolean).join(' · ') || quienDe(y)} haz={() => va(() => abre(y.id))} />}</ListaLarga></Fragment>;
  return (
    <><Cajon t="Mis tareas" i="tarea" sub={sub} cierra={cierra} {...(ficha(s)?.modulos.length && { pie: <button type="button" className="b2 ancho-t" onClick={() => va(() => alDia(s.ap, s.hoy))}><Ic n="plan" />Ver el calendario de hoy</button> })}>
      {s.carga === 'cargando' ? <Hueco altos={[64, 64, 64, 64, 64]} /> : sinDatos(s) ? <Fallida t="No se han podido cargar las tareas">Comprueba la conexión. Puede que haya, aunque no se vean.</Fallida> : nada ? <Vacio i="ok" t="Todo al día">{P.falta ? `Falta mirar ${P.falta}.` : `No hay nada pendiente en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}.`}</Vacio> : <>
        {l.length > 0 && <><Subt t="Requiere atención" n={l.length} /><div className="filas">{l.map((x) => <Opt key={x.k} i={x.i} t={x.t} s={x.s} k={x.c} haz={() => (x.ver ? ponVer(x.ver) : va(x.va!))} />)}</div></>}
        {grupo('Para hoy', hoy)}{otros.map(([t, x]) => grupo(t, x))}</>}
    </Cajon>{ver && <HojaRazon k={ver} cierra={() => ponVer(null)} />}</>
  );
}

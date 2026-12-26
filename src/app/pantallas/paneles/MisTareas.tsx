// Mis tareas: lo que pide atención y lo de hoy. Cada fila lleva a su sitio.
import { createContext, Fragment, useContext, useEffect, useState } from 'react';
import { nombreMes } from '../../../comun/fechas.ts';
import { puede } from '../../../comun/permisos.ts';
import { hojaDe, OTROS, quienDe } from '../../../comun/plan.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ESPERA, ficha, sinLeer, trabajos, useEstado, type Estado, type Vista } from '../../nucleo.ts';
import { Cajon, cierraHoja, Hueco, ListaLarga, oficio, Opt, Subt, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { usaLejanas, type Lejos } from '../../vivo.ts';
import { HojaRazon, listaDe, lleva, NoLeido, RAZON, useAtencion, useSinEmitir, type Razon } from '../comun.tsx';
import { alDia } from '../planificacion/Planificacion.tsx';

/** Lo que pide atención, con su cifra y adónde lleva: a una lista ya filtrada (`va`) o a una ventana (`ver`). */
export interface Pide { k: string; i: Icono; t: string; /** `null`: aún no se sabe */ n: number | null; c: string; /** «47 trabajos» */ s: string; va?: (() => void) | null; ver?: Razon }
const uds = (n: number | null, uno: string, varios: string) => (n === null ? '…' : `${n} ${n === 1 ? uno : varios}`);
export interface Pendiente { /** Trabajos distintos y zonas; un trabajo que está en dos sitios cuenta una vez */ n: number; l: Pide[]; meses: number; /** Lo que aún no se sabe: sin eso no se dice que todo está al día */ falta: '' | 'la certificación' | 'las zonas' | 'lo de más adelante'; /** Está al llegar: de momento no se da ninguna cifra */ espera: boolean; /** Si ya están las incidencias y los avisos de dentro de más de dos semanas */ lejos: Lejos }
const Cuenta = createContext<Pendiente | null>(null);
export const Pendientes = Cuenta.Provider;
/** El globo, la banda del Resumen y este panel salen de aquí: dicen siempre lo mismo y cambian a la vez. */
export const usePendiente = () => useContext(Cuenta)!;
/** Lo cuenta el marco, una sola vez para todos. */
export function usaPendiente(): Pendiente {
  const s = useEstado(), m = ficha(s), M = m?.modulos ?? [], inc = M.includes('incidencias'), veg = M.includes('vegetacion'), dinero = inc && puede(m, 'importes'), lejos = usaLejanas(), meses = useSinEmitir(), { R, sobre, toca, n, aprobar } = useAtencion();
  const lista = (k: Razon) => R.find((x) => x.k === k)?.l ?? [], de = (k: Razon, uno: string, varios: string): Pide => { const x = k === 'aprobar' && !aprobar ? null : (R.find((y) => y.k === k)?.n ?? 0), va = listaDe(k); return { k, i: RAZON[k].i, t: RAZON[k].t, n: x, c: RAZON[k].c, s: uds(x, uno, varios), ...(va ? { va } : { ver: k }) }; };
  const zonas = (k: 'limite' | 'toca', i: Icono, t: string, cuantas: number, c: string): Pide => { const x = s.zonas ? cuantas : null; return { k, i, t, n: x, c, s: uds(x, 'zona', 'zonas'), va: () => lleva('revisiones', { celdas: [k] }) }; }, solos = lista('avisos').filter((t) => !Object.keys(t.tecnicos).length).length;
  // Lo que no llega se espera solo un rato; después se cuenta lo que hay y se dice qué falta.
  const falta = veg && !s.zonas ? 'las zonas' : dinero && !meses ? 'la certificación' : lejos !== 'si' ? 'lo de más adelante' : '', clave = falta && `${s.ap}|${s.vuelta}`, [tarda, ponTarda] = useState('');
  useEffect(() => { if (!clave) return ponTarda(''); const t = setTimeout(() => ponTarda(clave), ESPERA); return () => clearTimeout(t); }, [clave]);
  return { n, meses: meses?.length ?? 0, falta, lejos, espera: !!falta && !(falta === 'lo de más adelante' && lejos) && s.enLinea && tarda !== clave, l: [
    ...(veg ? [de('extra', 'trabajo', 'trabajos')] : []), de('tarde', 'trabajo', 'trabajos'), ...(M.some((x) => x !== 'incidencias') ? [de('fuera', 'trabajo', 'trabajos')] : []),
    ...(veg ? [zonas('limite', 'regla', 'Sobre el límite', sobre, 'rojo'), zonas('toca', 'verde', 'Toca ya', toca, 'ambar'), { ...de('avisos', 'aviso', 'avisos'), t: 'Avisos abiertos' }, { k: 'solos', i: 'persona' as const, t: 'Sin técnico', n: solos, c: 'ambar', s: uds(solos, 'aviso', 'avisos'), va: () => lleva('avisos', { celdas: ['avisos', 'nadie'] }) }] : []),
    ...(dinero ? [de('aprobar', 'presupuesto', 'presupuestos')] : []), ...(inc ? [de('material', 'incidencia', 'incidencias'), de('nadie', 'incidencia', 'incidencias')] : []),
    ...(dinero ? [{ k: 'meses', i: 'euro' as const, t: 'Sin certificar', n: meses ? meses.length : null, c: 'ambar', s: !meses ? '…' : meses.length > 1 ? `${meses.length} meses. El primero, ${nombreMes(meses[0]!).toLowerCase()}` : meses[0] ? nombreMes(meses[0]) : '', va: () => lleva('certificacion', { celdas: meses?.slice(0, 1) ?? [] }) }] : []),
  ] };
}
/** Lo de hoy: la misma hoja que la planificación. `suyo`, lo que cuenta hoy y sigue sin hacer; lo demás que se enseña hoy sin contar, cada cosa en su grupo. */
function deHoy(s: Estado) {
  const h = hojaDe(trabajos(s), s.hoy, s.hoy, ficha(s)?.modulos ?? []), pend = (l: Vista[]) => l.filter((t) => t.abierto).sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99')), otros = pend(h.otros), fin = (t: Vista) => t.hasta || t.previsto;
  return { suyo: pend(h.secciones.flatMap((x) => x.suyo)), otros: [[OTROS.antes, otros.filter((t) => !t.sinFecha && fin(t) < s.hoy)], [OTROS.marcha, otros.filter((t) => t.sinFecha)], [OTROS.dura, otros.filter((t) => !t.sinFecha && fin(t) > s.hoy)]] as [string, Vista[]][] };
}
/** Lo del globo: rojo si algo exige actuar; si solo queda lo de hoy, negro. */
export function tareasDe(s: Estado, { n, falta, espera }: Pendiente): { n: number; urge: boolean; /** Con palabras, para quien no ve el globo */ dice: string } {
  // Con la mitad de los datos no se dice ninguna cifra.
  if (s.carga === 'cargando' || espera) return { n: 0, urge: false, dice: 'cargando' };
  if (sinLeer(s)) return { n: 0, urge: false, dice: 'sin cargar' };
  const x = n || deHoy(s).suyo.length;
  return { n: x, urge: n > 0, dice: `${x || (falta ? 'nada más' : 'nada pendiente')}${falta && `, falta mirar ${falta}`}` };
}
export function MisTareas({ cierra }: { cierra: () => void }) {
  const s = useEstado(), P = usePendiente(), l = P.l.filter((x) => x.n), [ver, ponVer] = useState<Razon | null>(null), { suyo: hoy, otros } = deHoy(s), va = (f: () => void) => { cierraHoja(); f(); };
  const nada = !l.length && !hoy.length && otros.every(([, x]) => !x.length), mal = sinLeer(s), carga = s.carga === 'cargando' || P.espera, sabe = !carga && !mal, sub = [Object.keys(s.aeropuertos).length > 1 && (s.aeropuertos[s.ap]?.nombre ?? s.ap), ...(!sabe ? [] : [P.n > 0 && uds(P.n, 'pendiente', 'pendientes'), P.meses > 0 && `${uds(P.meses, 'mes', 'meses')} sin certificar`, `${hoy.length || (P.n || P.meses ? 'nada' : 'Nada')} para hoy`])];
  const grupo = (t: string, x: Vista[]) => x.length > 0 && <Fragment key={t}><Subt t={t} n={x.length} /><ListaLarga l={x} c="filas" nombre={t} paso={30}>{(y) => <Opt key={y.id} i={oficio(y)} t={<span title={y.titulo}>{y.titulo}</span>} s={y.hora || y.lugar ? [y.hora, y.lugar] : quienDe(y)} haz={() => va(() => abre(y.id))} />}</ListaLarga></Fragment>;
  return (
    <><Cajon t="Mis tareas" i="tarea" sub={sub} {...(sabe && P.falta && { falta: `Falta mirar ${P.falta}` })} cierra={cierra} {...(ficha(s)?.modulos.length && { pie: <button type="button" className="b2 ancho-t" onClick={() => va(() => alDia(s.ap, s.hoy))}><Ic n="plan" />Ver el calendario de hoy</button> })}>
      {carga ? <Hueco altos={[64, 64, 64, 64, 64]} /> : mal ? <NoLeido t="No se han podido cargar las tareas" fila={(t) => <Opt key={t.id} i={oficio(t)} t={t.titulo} s={['Por enviar', t.lugar]} haz={() => va(() => abre(t.id))} />} /> : nada ? <Vacio i="ok" t="Todo al día">{P.falta ? `Falta mirar ${P.falta}.` : `No hay nada pendiente en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}.`}</Vacio> : <>
        {l.length > 0 && <><Subt t="Requiere atención" n={l.length} /><div className="filas">{l.map((x) => <Opt key={x.k} i={x.i} t={x.t} s={x.s} k={x.c} haz={() => (x.ver ? ponVer(x.ver) : va(x.va!))} />)}</div></>}
        {grupo('Para hoy', hoy)}{otros.map(([t, x]) => grupo(t, x))}</>}
    </Cajon>{ver && <HojaRazon k={ver} cierra={() => ponVer(null)} />}</>
  );
}

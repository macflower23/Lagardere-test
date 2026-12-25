// Mis tareas: lo que pide atención y lo de hoy. Cada fila lleva a su sitio.
import { useState } from 'react';
import { nombreMes } from '../../../comun/fechas.ts';
import { puede } from '../../../comun/permisos.ts';
import { enDia } from '../../../comun/plan.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, puedo, trabajos, useEstado, type Estado, type Vista } from '../../nucleo.ts';
import { Cajon, cierraHoja, Fallida, Hueco, ListaLarga, oficio, Opt, Subt, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { atencion, HojaRazon, listaDe, lleva, RAZON, useSinEmitir, type Razon } from '../comun.tsx';
import { alDia } from '../planificacion/Planificacion.tsx';

/** Lo que pide atención, con su cifra y adónde lleva: a una lista ya filtrada (`va`) o a una ventana (`ver`). */
export interface Pide { k: string; i: Icono; t: string; n: number; c: string; /** «47 trabajos» */ s: string; va?: (() => void) | null; ver?: Razon }
const uds = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
/** Los presupuestos por aprobar, solo para quien ve importes. Una medida fuera de límite cuenta sea de lo que sea. */
function pendiente(s: Estado) {
  const { R, sobre, toca } = atencion(s), fuera = trabajos(s).filter((t) => RAZON.fuera.si(t)), l: Partial<Record<Razon, Vista[]>> = { ...Object.fromEntries(R.map((x) => [x.k, x.l])), fuera };
  if (!puedo('importes', s)) delete l.aprobar;
  return { l, sobre, toca, n: new Set(Object.values(l).flatMap((x) => x.map((t) => t.id))).size + sobre + toca };
}
/** El globo, la banda del Resumen y este panel salen de aquí: dicen siempre lo mismo. `n`, trabajos distintos y zonas; un trabajo que está en dos sitios cuenta una vez. */
export function usePendiente(): { n: number; l: Pide[]; meses: number; /** Lo que aún no se sabe: sin eso no se dice que todo está al día */ falta: '' | 'la certificación' | 'las zonas' } {
  const s = useEstado(), m = ficha(s), M = m?.modulos ?? [], inc = M.includes('incidencias'), veg = M.includes('vegetacion'), dinero = inc && puede(m, 'importes'), meses = useSinEmitir(), { l, sobre, toca, n } = pendiente(s);
  const de = (k: Razon, uno: string, varios: string, va = listaDe(k)): Pide => { const x = l[k]?.length ?? 0; return { k, i: RAZON[k].i, t: RAZON[k].t, n: x, c: RAZON[k].c, s: uds(x, uno, varios), ...(va ? { va } : { ver: k }) }; };
  const zonas = (k: 'limite' | 'toca', i: Icono, t: string, x: number, c: string): Pide => ({ k, i, t, n: x, c, s: uds(x, 'zona', 'zonas'), va: () => lleva('revisiones', { celdas: [k] }) }), solos = (l.avisos ?? []).filter((t) => !Object.keys(t.tecnicos).length).length;
  return { n, meses: meses?.length ?? 0, falta: veg && !s.zonas ? 'las zonas' : dinero && !meses ? 'la certificación' : '', l: [
    ...(veg ? [de('extra', 'trabajo', 'trabajos')] : []), de('tarde', 'trabajo', 'trabajos'), ...(M.some((x) => x !== 'incidencias') ? [de('fuera', 'trabajo', 'trabajos')] : []),
    ...(veg ? [zonas('limite', 'regla', 'Sobre el límite', sobre, 'rojo'), zonas('toca', 'verde', 'Tocan ya', toca, 'ambar'), { ...de('avisos', 'aviso', 'avisos', () => lleva('avisos', { celdas: ['avisos'] })), t: 'Avisos abiertos' }, { k: 'solos', i: 'persona' as const, t: 'Sin técnico', n: solos, c: 'ambar', s: uds(solos, 'aviso', 'avisos'), va: () => lleva('avisos', { celdas: ['avisos', 'nadie'] }) }] : []),
    ...(dinero ? [de('aprobar', 'presupuesto', 'presupuestos')] : []), ...(inc ? [de('material', 'incidencia', 'incidencias'), de('nadie', 'incidencia', 'incidencias')] : []),
    ...(meses ? [{ k: 'meses', i: 'euro' as const, t: 'Sin certificar', n: meses.length, c: 'ambar', s: meses.length > 1 ? `${meses.length} meses. El primero, ${nombreMes(meses[0]!).toLowerCase()}` : meses[0] ? nombreMes(meses[0]) : '', va: () => lleva('certificacion', { celdas: [meses[0]!] }) }] : []),
  ] };
}
/** No hay nada que enseñar y tampoco se puede decir que no haya nada: ha fallado o no hay conexión. */
export const sinDatos = (s: Estado) => !trabajos(s).length && (s.carga === 'error' || (s.carga === 'lista' && !s.enLinea));
const deHoy = (s: Estado) => trabajos(s).filter((t) => t.abierto && enDia(t, s.hoy, s.hoy) === 'toca');
/** Lo del globo: rojo si algo exige actuar; si solo queda lo de hoy, negro. */
export function useTareas() {
  const s = useEstado(), { n } = pendiente(s);
  // Con la mitad de los datos no se dice ninguna cifra.
  return s.carga === 'cargando' ? { n: 0, urge: false } : { n: n || deHoy(s).length, urge: n > 0 };
}
export function MisTareas({ cierra }: { cierra: () => void }) {
  const s = useEstado(), P = usePendiente(), l = P.l.filter((x) => x.n), [ver, ponVer] = useState<Razon | null>(null), hoy = deHoy(s).sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99')), va = (f: () => void) => { cierraHoja(); f(); };
  return (
    <><Cajon t="Mis tareas" cierra={cierra} {...(ficha(s)?.modulos.length && { pie: <button type="button" className="b2 ancho-t" onClick={() => va(() => alDia(s.ap, s.hoy))}><Ic n="plan" />Ver el calendario de hoy</button> })}>
      {s.carga === 'cargando' ? <Hueco altos={[64, 64, 64, 64, 64]} /> : sinDatos(s) ? <Fallida /> : !l.length && !hoy.length ? <Vacio i="ok" t="Todo al día">{P.falta ? `Falta mirar ${P.falta}.` : `No hay nada pendiente en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}.`}</Vacio> : <>
        {l.length > 0 && <><Subt t="Requiere atención" n={l.length} /><div className="filas">{l.map((x) => <Opt key={x.k} i={x.i} t={x.t} s={x.s} k={x.c} haz={() => (x.ver ? ponVer(x.ver) : va(x.va!))} />)}</div></>}
        {hoy.length > 0 && <><Subt t="Para hoy" n={hoy.length} /><ListaLarga l={hoy} c="filas" nombre="Para hoy" paso={30}>{(t) => <div className="fi" key={t.id}><Opt i={oficio(t)} t={<span title={t.titulo}>{t.titulo}</span>} s={[t.hora, t.lugar].filter(Boolean).join(' · ')} haz={() => va(() => abre(t.id))} /></div>}</ListaLarga></>}</>}
    </Cajon>{ver && <HojaRazon k={ver} cierra={() => ponVer(null)} />}</>
  );
}

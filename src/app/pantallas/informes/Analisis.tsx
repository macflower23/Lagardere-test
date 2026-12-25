// Análisis: qué se hace, cuánto y dónde.
import { collection, getCountFromServer, getDocs, query, where } from 'firebase/firestore';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { mesMas } from '../../../comun/certificacion.ts';
import { numero } from '../../../comun/dinero.ts';
import { diasEntre, mesDe, nombreMes, primerDia, ultimoDia } from '../../../comun/fechas.ts';
import { aperturaDe, ESTADO, estaFuera, gastosDe, minutos } from '../../../comun/operaciones.ts';
import { resumenMaterial } from '../../../comun/resumen.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import type { Estado, Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { CATEGORIA, CATEGORIAS_Z, cuentaMes, type CuentaZ } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, trabajos, useEstado, zonas } from '../../nucleo.ts';
import { Apt, Datos, HuecoPc, Meses, Seg, Vacio } from '../../piezas.tsx';
import { Barra } from '../comun.tsx';

interface Punto { mes: string; abiertas: number; hechas: number }
interface D { serie: Punto[]; hechas: Trabajo[]; estados: [Estado, number][] }
const corto = (m: string) => nombreMes(m).slice(0, 3);

/** Dos barras por mes. El valor va encima de cada una, así que no hace falta eje. */
function Grafico({ l, sel, elige, uno, hec }: { l: Punto[]; sel: string; elige: (m: string) => void; uno: string; hec: string }) {
  const [ve, ponVe] = useState<string | null>(null), max = Math.max(1, ...l.flatMap((p) => [p.abiertas, p.hechas])), W = 100 / l.length, x = l.find((p) => p.mes === ve);
  return (
    <div className="graf"><div className="leyenda"><span><i className="s1" />{uno}</span><span><i className="s2" />{hec}</span></div>
      <div className="barras" onPointerLeave={() => ponVe(null)}>{l.map((p) => <button key={p.mes} aria-pressed={p.mes === sel} aria-label={`${nombreMes(p.mes)}: ${p.abiertas} ${uno.toLowerCase()}, ${p.hechas} ${hec.toLowerCase()}`} onClick={() => elige(p.mes)} onPointerEnter={() => ponVe(p.mes)} onFocus={() => ponVe(p.mes)} onBlur={() => ponVe(null)}>
        <span className="col">{([['s1', p.abiertas], ['s2', p.hechas]] as const).map(([c, n]) => <span key={c}><b>{n || ''}</b><i className={c} style={{ height: `${(n / max) * 100}%` }} /></span>)}</span><span className="eje">{corto(p.mes)}</span></button>)}
        {x && <div className="globo" role="presentation" style={{ left: `${Math.min(82, Math.max(18, (l.indexOf(x) + 0.5) * W))}%` }}><b>{nombreMes(x.mes)}</b><span>{uno} <b>{x.abiertas}</b></span><span>{hec} <b>{x.hechas}</b></span></div>}</div></div>
  );
}
const Reparto = ({ l, total }: { l: [string, number][]; total: number }) => { const max = Math.max(1, ...l.map(([, n]) => n)); return <ul className="reparto">{l.map(([t, n]) => <li key={t}><span>{t}</span><b>{n}<small>{total ? `${Math.round((n / total) * 100)} %` : ''}</small></b><i><i style={{ width: `${(n / max) * 100}%` }} /></i></li>)}</ul>; };

const pc = (c: CuentaZ) => (c.total ? Math.round((c.cubierta / c.total) * 100) : 0);
const suma = (l: CuentaZ[]): CuentaZ => l.reduce((a, c) => ({ trabajada: a.trabajada + c.trabajada, cubierta: a.cubierta + c.cubierta, total: a.total + c.total, veces: a.veces + c.veces }), { trabajada: 0, cubierta: 0, total: 0, veces: 0 });
/** Lo desbrozado en el mes. «Cubierto» cuenta cada metro una vez; «trabajado», todas las pasadas. */
function Superficie({ mes }: { mes: string }) {
  const s = useEstado(), [ab, ponAb] = useState(''), Z = useMemo(() => (zonas(s) ?? []).filter((z) => z.clase !== 'senal' && !z.baja).map((z) => ({ z, c: cuentaMes(z, mes) })), [s, mes]);
  if (!s.zonas) return null;
  const A = Z.filter((x) => x.z.clase === 'area'), V = Z.filter((x) => x.z.clase === 'vallado'), a = suma(A.map((x) => x.c)), v = suma(V.map((x) => x.c)), cats = CATEGORIAS_Z.map((k) => ({ k, l: Z.filter((x) => x.z.categoria === k) })).filter((x) => x.l.length);
  const Linea = ({ t, c, u, k }: { t: ReactNode; c: CuentaZ; u: string; k?: string }) => { const d = <><strong>{t}</strong><i className="bar-s"><i style={{ width: `${pc(c)}%` }} /></i><b>{pc(c)} %</b><span>{numero(Math.round(c.cubierta))} de {numero(Math.round(c.total))} {u}</span><span>{numero(Math.round(c.trabajada))} {u}</span></>; return k ? <button className="sup" aria-expanded={ab === k} onClick={() => ponAb(ab === k ? '' : k)}>{d}<Ic n={ab === k ? 'arriba' : 'abajo'} /></button> : <div className="sup hija">{d}<i /></div>; };
  return (
    <section className="caja cuadro ancho"><Apt i="verde" t="Desbroce del mes">
      <div className="cifras-s"><div><b>{pc(a)} %</b><span>de la superficie</span></div><div><b>{numero(Math.round(a.cubierta))} m²</b><span>cubiertos</span></div><div><b>{numero(Math.round(a.trabajada))} m²</b><span>trabajados</span></div><div><b>{numero(Math.round(v.trabajada))} m</b><span>de vallado</span></div></div>
      <div className="sups"><div className="sup cab-s" aria-hidden="true"><strong>Categoría</strong><i /><b /><span>Cubierto</span><span>Trabajado</span><i /></div>
        {cats.map(({ k, l }) => { const u = k === 'vallado' ? 'm' : 'm²'; return <Fragment key={k}><Linea t={CATEGORIA[k]} c={suma(l.map((x) => x.c))} u={u} k={k} />{ab === k && l.map((x) => <Linea key={x.z.id} t={`${x.z.codigo} ${x.z.nombre}`} c={x.c} u={u} />)}</Fragment>; })}</div>
      <p className="nada">Cubierto cuenta cada metro una vez. Trabajado suma todas las pasadas.</p></Apt></section>
  );
}
export function Analisis() {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], act = mesDe(s.hoy), [mod, ponMod] = useState<Modulo>(mods[0]!), [mes, ponMes] = useState(act), [d, pon] = useState<D | null | 'mal'>(null), [otra, ponOtra] = useState(0), [todo, ponTodo] = useState(false), vez = useRef(0);
  const inc = mod === 'incidencias', campo = inc ? 'creado.en' : 'previsto', uno = inc ? 'Abiertas' : 'Previstos', hec = inc ? 'Completadas' : 'Completados';
  useEffect(() => {
    if (!mod) return;
    const yo = ++vez.current, r = collection(db, `aeropuertos/${s.ap}/trabajos`), m = where('modulo', '==', mod), meses = Array.from({ length: 6 }, (_, i) => mesMas(mes, i - 5));
    pon(null);
    const cuenta = async (...f: ReturnType<typeof where>[]) => (await getCountFromServer(query(r, m, ...f))).data().count;
    void Promise.all([
      Promise.all(meses.map(async (x) => ({ mes: x, abiertas: await cuenta(where(campo, '>=', primerDia(x)), where(campo, '<', primerDia(mesMas(x, 1)))), hechas: await cuenta(where('estado', '==', 'completado'), where('cerrado', '>=', primerDia(x)), where('cerrado', '<=', ultimoDia(x))) }))),
      getDocs(query(r, m, where('cerrado', '>=', primerDia(mes)), where('cerrado', '<=', ultimoDia(mes)))),
      Promise.all((['previsto', 'curso', 'material'] as Estado[]).map(async (e) => [e, await cuenta(where('estado', '==', e), where('abierto', '==', true), where('previsto', '<=', s.hoy))] as [Estado, number])),
      // Lo dado de baja no cuenta, y el recuento del servidor no sabe distinguirlo: se resta aquí.
      getDocs(query(r, m, where('baja.en', '>=', primerDia(mesMas(mes, -17))))),
      // Las que llevan la fecha de apertura puesta a mano cuentan en su mes, no en el que se apuntaron.
      inc ? getDocs(query(r, m, where('apertura', '>', ''))) : null,
    ]).then(([todo, h, estados, bajas, aMano]) => { if (vez.current !== yo) return; const B = bajas.docs.map((x) => x.data() as Trabajo), en = (x: string | undefined, a: string) => !!x && x >= primerDia(a) && x < primerDia(mesMas(a, 1)), M = (aMano?.docs ?? []).map((x) => x.data() as Trabajo).filter((t) => !t.baja), movidas = (a: string) => M.filter((t) => en(t.apertura || undefined, a)).length - M.filter((t) => en(t.creado.en, a)).length, serie = todo.map((p) => ({ mes: p.mes, abiertas: p.abiertas + movidas(p.mes) - B.filter((t) => en(inc ? t.creado.en : t.previsto, p.mes)).length, hechas: p.hechas - B.filter((t) => t.estado === 'completado' && en(t.cerrado ?? undefined, p.mes)).length })); pon({ serie, hechas: h.docs.map((x) => x.data() as Trabajo).filter((t) => t.estado === 'completado' && !t.baja), estados }); }, () => vez.current === yo && pon('mal'));
  }, [s.ap, mod, mes, otra]);
  let c;
  if (d === 'mal') c = <Vacio i="sinred" t="No se han podido calcular" b="Volver a intentar" haz={() => ponOtra(otra + 1)}>Las estadísticas necesitan conexión.</Vacio>;
  else if (!d) c = <HuecoPc />;
  else {
    const H = d.hechas, por: Record<string, number> = {}, cat: Record<string, number> = {}, min = H.reduce((a, t) => a + (minutos(t.horaInicio, t.horaFin) ?? 0), 0), dias = H.map((t) => Math.max(0, diasEntre(aperturaDe(t), t.completado!.dia)));
    for (const t of H) { const l = Object.values(t.tecnicos); for (const n of l.length ? l : [t.completado!.nombre]) por[n] = (por[n] ?? 0) + 1; const k = t.categoria || (inc ? 'Sin categoría' : t.titulo); cat[k] = (cat[k] ?? 0) + 1; }
    const ord = (o: Record<string, number>) => Object.entries(o).sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'es')), abiertos = d.estados.reduce((a, [, n]) => a + n, 0), cats = ord(cat), mat = resumenMaterial(H), pocas = cats.length > 7 ? [...cats.slice(0, 6), ['Otras', cats.slice(6).reduce((a, [, n]) => a + n, 0)] as [string, number]] : cats;
    const quienes: Record<string, number> = {}; for (const t of trabajos(s)) if (t.modulo === mod && t.abierto && t.previsto <= s.hoy) for (const n of Object.keys(t.tecnicos).length ? Object.values(t.tecnicos) : ['Sin asignar']) quienes[n] = (quienes[n] ?? 0) + 1;
    const suyos = ord(quienes);
    c = <div className="tablero">
      <section className="caja cuadro ancho"><Apt i="grafico" t="Últimos seis meses"><Grafico l={d.serie} sel={mes} elige={(m) => ponMes(m)} uno={uno} hec={hec} /></Apt></section>
      {mod === 'vegetacion' && <Superficie mes={mes} />}
      <section className="caja cuadro"><Apt i="ok" t={nombreMes(mes)} c="filas"><Datos l={[[hec, <b>{H.length}</b>], [uno, d.serie.at(-1)!.abiertas], ['Horas anotadas', min ? `${numero(Math.round(min / 6) / 10)} h` : 'Sin anotar'], !inc && ['Hechos en su día o antes', H.filter((t) => t.completado!.dia <= t.previsto).length], !inc && ['Fuera de límite', H.filter(estaFuera).length], inc && ['Días hasta resolver', dias.length ? numero(Math.round((dias.reduce((a, b) => a + b, 0) / dias.length) * 10) / 10) : 'Sin datos'], inc && ['MÁXIMO', H.filter((t) => t.maximo).length], inc && ['Obra menor', H.filter((t) => t.menor).length], inc && ['Con material', H.filter((t) => gastosDe(t).length).length]]} /></Apt></section>
      <section className="caja cuadro"><Apt i="persona" t={`${hec} por técnico`}>{H.length ? <Reparto l={ord(por)} total={H.length} /> : <p className="nada">{inc ? 'Ninguna' : 'Ninguno'} este mes.</p>}</Apt></section>
      <section className="caja cuadro"><Apt i="hora" t={inc ? 'Abiertas hoy' : 'Abiertos hoy'} n={abiertos}>{abiertos ? <><Reparto l={d.estados.map(([e, n]) => [ESTADO[e], n])} total={abiertos} />{suyos.length > 0 && <><h3 className="rot sep">Por técnico</h3><Reparto l={suyos} total={abiertos} /></>}</> : <p className="nada">{inc ? 'No hay ninguna abierta.' : 'No hay ninguno abierto.'}</p>}</Apt></section>
      <section className="caja cuadro"><Apt i={inc ? 'obra' : 'doc'} t={inc ? 'Completadas por categoría' : 'Completados por tipo'}>{H.length ? <Reparto l={pocas} total={H.length} /> : <p className="nada">{inc ? 'Ninguna' : 'Ninguno'} este mes.</p>}</Apt></section>
      {!inc && mat.total > 0 && <><section className="caja cuadro"><Apt i="caja" t="Material puesto" n={numero(mat.total)}><Reparto l={mat.materiales.slice(0, todo ? undefined : 7)} total={mat.total} />{mat.materiales.length > 7 && <button className="enl" onClick={() => ponTodo(!todo)}>{todo ? 'Ver menos' : `Ver los ${mat.materiales.length}`}</button>}</Apt></section><section className="caja cuadro"><Apt i="lugar" t="Dónde se gasta más"><Reparto l={mat.lugares.slice(0, todo ? undefined : 7).map((y) => [y.lugar, y.n])} total={mat.total} />{mat.lugares.length > 7 && <button className="enl" onClick={() => ponTodo(!todo)}>{todo ? 'Ver menos' : `Ver los ${mat.lugares.length}`}</button>}</Apt></section></>}</div>;
  }
  return <><Barra t="Estadísticas"><Meses mes={mes} pon={ponMes} max={act} /></Barra><div className="zona-l">{mods.length > 1 && <Seg nombre="Módulo" v={mod} pon={ponMod} ops={mods.map((m) => [m, MODULO[m].nombre] as const)} />}{c}</div></>;
}

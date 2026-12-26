// Análisis: qué se hace, cuánto y dónde. Cada gráfico lleva sus cifras escritas al lado.
import { collection, getCountFromServer, getDocsFromServer, query, where } from 'firebase/firestore';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { mesMas } from '../../../comun/certificacion.ts';
import { numero } from '../../../comun/dinero.ts';
import { diasEntre, mesDe, nombreMes, primerDia, ultimoDia } from '../../../comun/fechas.ts';
import { aperturaDe, ESTADO, estaFuera, gastosDe, minutos } from '../../../comun/operaciones.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { resumenMaterial } from '../../../comun/resumen.ts';
import { ANTERIOR, type Estado, type Trabajo } from '../../../comun/tipos.ts';
import { CATEGORIA, CATEGORIAS_Z, cuentaMes, type CuentaZ } from '../../../comun/vegetacion.ts';
import { db } from '../../firebase.ts';
import { Ic, Tile, type Icono } from '../../iconos.tsx';
import { ficha, puedo, sinLeer, trabajos, useEstado, vuelveACargar, zonas } from '../../nucleo.ts';
import { aLaPar, Et, Hueco, Meses, mueve, Nadie, Seg, useRecuerdo, Vacio } from '../../piezas.tsx';
import { usaLejanas } from '../../vivo.ts';
import { usePendiente, type Pendiente } from '../paneles/MisTareas.tsx';
import { Economico, Sec } from './Economico.tsx';
import { enMes, QUE } from './historial.ts';

interface Punto { mes: string; abiertas: number; hechas: number }
interface D { ap: string; mod: Modulo; mes: string; serie: Punto[]; hechas: Trabajo[] }
type Par = [string, number];
const corto = (m: string) => nombreMes(m).slice(0, 3), por = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)} %` : ''), orden = (o: Record<string, number>): Par[] => Object.entries(o).sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'es'));
const cuenta = (l: string[]) => { const o: Record<string, number> = {}; for (const k of l) o[k] = (o[k] ?? 0) + 1; return o; };

/* ---------- Gráficos ---------- */
interface Graf { t: string; nada: string; /** Si uno puede contar dos veces, cuántos son de verdad */ n?: number; l: [nombre: string, n: number, color: string][] }
const R = 84, VUELTA = 2 * Math.PI * R;
/** Anillo con el total en medio. A cero, el aro vacío. */
function Anillo({ l, n }: { l: Graf['l']; n?: number | undefined }) {
  const L = l.filter(([, n]) => n > 0), total = L.reduce((a, [, n]) => a + n, 0), hueco = L.length > 1 ? 4 : 0;
  let va = 0;
  return (
    <svg className="anillo" viewBox="0 0 240 240" role="img" aria-label={total ? L.map(([t, n]) => `${t} ${n}`).join(', ') : 'Ninguna'}><g transform="rotate(-90 120 120)" fill="none" strokeWidth="32">
      {!total && <circle cx="120" cy="120" r={R} stroke="var(--pan2)" />}{L.map(([t, n, c]) => { const x = (n / total) * VUELTA, d = -va; va += x; return <circle key={t} cx="120" cy="120" r={R} style={{ stroke: c }} strokeDasharray={`${Math.max(2, x - hueco)} ${VUELTA}`} strokeDashoffset={d} />; })}</g>
      <text x="120" y="140" textAnchor="middle" className={numero(n ?? total).length > 3 ? 'larga' : ''}>{numero(n ?? total)}</text></svg>
  );
}
/** Cuatro gráficos y uno a la vista: con los botones, con las flechas del teclado o arrastrando. */
function Carrusel({ l }: { l: Graf[] }) {
  const [i, pon] = useState(0), caja = useRef<HTMLDivElement>(null), x0 = useRef<number | null>(null), g = l[i]!, total = g.n ?? g.l.reduce((a, [, n]) => a + n, 0);
  const va = (n: number) => { pon((i + n + l.length) % l.length); caja.current?.querySelectorAll('.anillo,.ley').forEach((x) => mueve(x, [{ opacity: 0, transform: `translateX(${n * 28}px)` }, { opacity: 1, transform: 'none' }])); };
  return (
    <div className="carr an-carr" ref={caja} role="group" aria-roledescription="carrusel" aria-label="Gráficos" onKeyDown={(e) => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); va(n); } }}
      onPointerDown={(e) => { x0.current = e.pointerType === 'mouse' ? null : e.clientX; }} onPointerCancel={() => { x0.current = null; }} onPointerUp={(e) => { const d = x0.current === null ? 0 : e.clientX - x0.current; x0.current = null; if (Math.abs(d) > 48) va(d < 0 ? 1 : -1); }}>
      <p aria-live="polite">{g.t}</p><Anillo l={g.l} n={g.n} />
      {total ? <div className="ley">{g.l.map(([t, n, c]) => <div key={t}><i style={{ background: c }} /><span>{t}</span><b>{n}<small>{por(n, total)}</small></b></div>)}</div> : <Nadie>{g.nada}</Nadie>}
      <div className="ptos" role="img" aria-label={`Gráfico ${i + 1} de ${l.length}`}>{l.map((x, k) => <i key={x.t} className={k === i ? 'on' : ''} />)}</div>
      <button type="button" className="ida i" aria-label="Gráfico anterior" onClick={() => va(-1)}><Ic n="izq" /></button><button type="button" className="ida d" aria-label="Gráfico siguiente" onClick={() => va(1)}><Ic n="der" /></button></div>
  );
}
/** Dos barras por mes, con su cifra encima. Tocar un mes lo elige. */
function SeisMeses({ l, sel, elige, uno, hec }: { l: Punto[]; sel: string; elige: (m: string) => void; uno: string; hec: string }) {
  const max = Math.max(1, ...l.flatMap((p) => [p.abiertas, p.hechas]));
  return (
    <><div className="an-ley"><span><i className="a" />{uno}</span><span><i className="h" />{hec}</span></div>
      <div className="an-meses">{l.map((p) => <button type="button" key={p.mes} aria-pressed={p.mes === sel} aria-label={`${nombreMes(p.mes)}: ${p.abiertas} ${uno.toLowerCase()}, ${p.hechas} ${hec.toLowerCase()}`} onClick={() => elige(p.mes)}>
        <span>{([['a', p.abiertas], ['h', p.hechas]] as const).map(([c, n]) => <span key={c}><b className={n ? '' : 'cero'}>{n}</b><i className={c} style={{ height: `${(n / max) * 100}%` }} /></span>)}</span><small>{corto(p.mes)}</small></button>)}</div></>
  );
}
/** De más a menos, siete y «Ver los N». */
function Rango({ t, l, total, nada = 'Nada este mes.' }: { t: string; l: Par[]; total: number; nada?: string }) {
  const [todo, pon] = useState(false), max = Math.max(1, ...l.map(([, n]) => n));
  return <Sec t={t}>{l.length ? <ol className="rank an-rank">{l.slice(0, todo ? undefined : 7).map(([k, n], i) => <li key={k}><i>{i + 1}</i><b>{k}</b><em>{numero(n)}</em><u><i style={{ width: `${(n / max) * 100}%` }} /></u><small>{por(n, total)} del total</small></li>)}</ol> : <Nadie>{nada}</Nadie>}{l.length > 7 && <button type="button" className="b2 mas-l" aria-expanded={todo} onClick={() => pon(!todo)}>{todo ? 'Ver menos' : `Ver los ${l.length}`}</button>}</Sec>;
}

/* ---------- Superficie desbrozada ---------- */
const pc = (c: CuentaZ) => (c.total ? Math.round((c.cubierta / c.total) * 100) : 0), ent = (n: number) => numero(Math.round(n));
const suma = (l: CuentaZ[]): CuentaZ => l.reduce((a, c) => ({ trabajada: a.trabajada + c.trabajada, cubierta: a.cubierta + c.cubierta, total: a.total + c.total, veces: a.veces + c.veces }), { trabajada: 0, cubierta: 0, total: 0, veces: 0 });
const Linea = ({ t, c, u, on, toca }: { t: string; c: CuentaZ; u: string; on?: boolean; toca?: () => void }) => {
  const d = <><b className="una" title={t}>{t}</b><u aria-hidden="true"><i style={{ width: `${pc(c)}%` }} /></u><em>{pc(c)} %</em><span>{ent(c.cubierta)} de {ent(c.total)} {u}</span><span>{ent(c.trabajada)} {u} trabajados</span></>;
  return toca ? <button type="button" className="an-zona" aria-expanded={!!on} onClick={toca}>{d}<Ic n={on ? 'arriba' : 'abajo'} /></button> : <div className="an-zona hija">{d}</div>;
};
/** «Cubierto» cuenta cada metro una vez; «trabajado», todas las pasadas. */
function Superficie({ mes }: { mes: string }) {
  const s = useEstado(), [ab, ponAb] = useState(''), Z = useMemo(() => (zonas(s) ?? []).filter((z) => z.clase !== 'senal' && !z.baja).map((z) => ({ z, c: cuentaMes(z, mes) })), [s.zonas, s.crudos, s.envios, mes]);
  if (!s.zonas) return null;
  const de = (k: string) => suma(Z.filter((x) => x.z.clase === k).map((x) => x.c)), a = de('area'), v = de('vallado'), cats = CATEGORIAS_Z.map((k) => ({ k, l: Z.filter((x) => x.z.categoria === k) })).filter((x) => x.l.length);
  return (
    <Sec t={`Superficie desbrozada en ${enMes(mes, s.hoy)}`}>{!cats.length ? <Nadie>El plano no tiene ninguna zona.</Nadie> : <>
      <div className="an-cels" ref={aLaPar}>{([[`${pc(a)} %`, 'Cubierto', 't-verde'], [`${ent(a.cubierta)} m²`, 'Cubiertos', ''], [`${ent(a.trabajada)} m²`, 'Trabajados', ''], [`${ent(v.trabajada)} m`, 'De vallado', '']] as const).map(([n, t, c]) => <div className="cel" key={t}><b className={c}>{n}</b><span>{t}</span></div>)}</div>
      <div className="an-zonas">{cats.map(({ k, l }) => { const u = k === 'vallado' ? 'm' : 'm²'; return <Fragment key={k}><Linea t={CATEGORIA[k]} c={suma(l.map((x) => x.c))} u={u} on={ab === k} toca={() => ponAb(ab === k ? '' : k)} />{ab === k && l.map((x) => <Linea key={x.z.id} t={`${x.z.codigo} ${x.z.nombre}`} c={x.c} u={u} />)}</Fragment>; })}</div>
      <p className="an-pie">Cubierto cuenta cada metro una vez. Trabajado suma todas las pasadas.</p></>}</Sec>
  );
}

/* ---------- La pantalla ---------- */
const ORDINAL = ['color-mix(in srgb,var(--g1) 45%,var(--pan))', 'color-mix(in srgb,var(--g1) 72%,var(--pan))', 'var(--g1)', 'color-mix(in srgb,var(--g1) 55%,var(--tx))'], SERIE = ['var(--g3)', 'var(--g2)', 'var(--g1)', 'var(--viola-f)'];
/** Cuatro renglones como mucho: los primeros con su color y el resto junto, en gris. */
const cuatro = (l: Par[], resto: string): Graf['l'] => [...(l.length > 4 ? l.slice(0, 3) : l).map(([t, n], i) => [t, n, SERIE[i] ?? 'var(--g4)'] as [string, number, string]), ...(l.length > 4 ? [[resto, l.slice(3).reduce((a, [, n]) => a + n, 0), 'var(--g4)'] as [string, number, string]] : [])];
/** Qué entra en la cuenta: el Resumen y Actuaciones lo dan por partes, y llegan a dentro de dos semanas. */
const ABARCA: Partial<Record<Modulo, string>> = { vegetacion: 'Desbroce, vallado, alturas, revisiones y avisos juntos. Los abiertos son los previstos hasta hoy.', preventivos: 'Los abiertos son los previstos hasta hoy.', limpieza: 'Los abiertos son los previstos hasta hoy.' };
export function Analisis() {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], act = mesDe(s.hoy), [mod0, ponMod] = useRecuerdo<Modulo>('analisis-mod', mods[0]!), mod = mods.includes(mod0) ? mod0 : mods[0]!, [mes, ponMes] = useRecuerdo('analisis-mes', act), [d, pon] = useState<D | null | 'mal'>(null), [otra, ponOtra] = useState(0), vez = useRef(0), marco = usePendiente() as Pendiente | null, suyas = usaLejanas(!marco && mod === 'incidencias'), lejos = marco?.lejos ?? suyas; // el técnico no tiene marco que se las traiga
  useEffect(() => {
    if (!mod) return;
    const yo = ++vez.current, inc = mod === 'incidencias', campo = inc ? 'creado.en' : 'previsto', r = collection(db, `aeropuertos/${s.ap}/trabajos`), m = where('modulo', '==', mod), meses = Array.from({ length: 6 }, (_, i) => mesMas(mes, i - 5));
    // Al cambiar de mes se queda lo de antes, apagado y con su mes escrito, hasta que llega lo nuevo.
    pon((x) => (x === 'mal' || x?.ap !== s.ap ? null : x));
    const cuantas = async (...f: ReturnType<typeof where>[]) => (await getCountFromServer(query(r, m, ...f))).data().count;
    void Promise.all([
      Promise.all(meses.map(async (x) => ({ mes: x, abiertas: await cuantas(where(campo, '>=', primerDia(x)), where(campo, '<', primerDia(mesMas(x, 1)))), hechas: await cuantas(where('estado', '==', 'completado'), where('cerrado', '>=', primerDia(x)), where('cerrado', '<=', ultimoDia(x))) }))),
      getDocsFromServer(query(r, m, where('cerrado', '>=', primerDia(mes)), where('cerrado', '<=', ultimoDia(mes)))),
      // Lo dado de baja no cuenta, y el recuento del servidor no sabe distinguirlo: se resta aquí.
      getDocsFromServer(query(r, m, where('baja.en', '>=', primerDia(mesMas(mes, -17))))),
      // Las que llevan la fecha de apertura puesta a mano cuentan en su mes, no en el que se apuntaron.
      inc ? getDocsFromServer(query(r, m, where('apertura', '>', ''))) : null,
    ]).then(([todo, h, bajas, aMano]) => {
      if (vez.current !== yo) return;
      const B = bajas.docs.map((x) => x.data() as Trabajo), en = (x: string | undefined, a: string) => !!x && x >= primerDia(a) && x < primerDia(mesMas(a, 1)), M = (aMano?.docs ?? []).map((x) => x.data() as Trabajo).filter((t) => !t.baja), movidas = (a: string) => M.filter((t) => en(t.apertura || undefined, a)).length - M.filter((t) => en(t.creado.en, a)).length;
      const serie = todo.map((p) => ({ mes: p.mes, abiertas: p.abiertas + movidas(p.mes) - B.filter((t) => en(inc ? t.creado.en : t.previsto, p.mes)).length, hechas: p.hechas - B.filter((t) => t.estado === 'completado' && en(t.cerrado ?? undefined, p.mes)).length }));
      pon({ ap: s.ap, mod, mes, serie, hechas: h.docs.map((x) => x.data() as Trabajo).filter((t) => t.estado === 'completado' && !t.baja) });
    }, () => vez.current === yo && pon('mal'));
  }, [s.ap, mod, mes, otra]);
  let c;
  if (d === 'mal' || sinLeer(s, mod) || (mod === 'incidencias' && lejos === 'mal')) c = <Vacio mal i="sinred" t="No se han podido calcular" b="Reintentar" haz={() => { if (sinLeer(s, mod) || lejos === 'mal') vuelveACargar(); ponOtra(otra + 1); }}>Las estadísticas necesitan conexión.</Vacio>;
  else if (!d || d.ap !== s.ap || !s.leidos.includes(d.mod) || (d.mod === 'incidencias' && !lejos)) c = <Hueco altos={[112, 560, 480, 286, 330]} />;
  else {
    // Todo sale de lo que se leyó: mientras llega otro mes, los rótulos siguen diciendo de cuál es.
    const H = d.hechas, inc = d.mod === 'incidencias', hec = inc ? 'Completadas' : 'Completados', uno = inc ? 'Abiertas' : 'Previstos', cual = enMes(d.mes, s.hoy), nadie = inc ? 'Ninguna este mes.' : 'Ninguno este mes.', nada = inc ? 'No hay ninguna abierta.' : 'No hay ninguno abierto.';
    const media = (l: number[]) => Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10, min = H.map((t) => minutos(t.horaInicio, t.horaFin) ?? 0).filter(Boolean), dias = H.map((t) => Math.max(0, diasEntre(aperturaDe(t), t.completado!.dia))), mat = resumenMaterial(H), fuera = H.filter(estaFuera).length, antes = H.filter((t) => t.completado!.dia <= t.previsto).length, n = (f: (t: Trabajo) => unknown) => H.filter(f).length;
    const firma = orden(cuenta(H.flatMap((t) => { const l = Object.values(t.tecnicos); return l.length ? l : [t.completado!.nombre === ANTERIOR ? 'Sin firmar' : t.completado!.nombre]; }))), gente = [...firma.filter(([k]) => k !== 'Sin firmar'), ...firma.filter(([k]) => k === 'Sin firmar')];
    // Lo abierto sale de la misma lista que cuentan Resumen y Actuaciones. Una incidencia está abierta tenga el día que tenga; lo demás, desde que le toca.
    const A = trabajos(s).filter((t) => t.modulo === d.mod && t.abierto && (inc || t.previsto <= s.hoy)), clase = (t: Trabajo) => t.categoria || (inc ? 'Sin categoría' : t.titulo), edad = (t: Trabajo) => diasEntre(inc ? aperturaDe(t) : t.previsto, s.hoy), tramo = (a: number, b: number) => A.filter((t) => edad(t) >= a && edad(t) <= b).length, E = (e: Estado) => A.filter((t) => t.estado === e).length;
    const graficos: Graf[] = [
      { t: `${inc ? 'Abiertas' : 'Abiertos'} hoy y ${hec.toLowerCase()} en ${cual}`, nada: inc ? 'Ninguna abierta ni completada.' : 'Ninguno abierto ni completado.', l: [[ESTADO.previsto, E('previsto'), 'var(--g1)'], [ESTADO.curso, E('curso'), 'var(--g2)'], [ESTADO.completado, H.length, 'var(--g3)'], [ESTADO.material, E('material'), 'var(--g4)']] },
      { t: inc ? 'Cuánto llevan las abiertas hoy' : 'Abiertos hoy, según el día previsto', nada, l: (inc ? ['Hasta 3 días', 'De 4 a 7 días', 'De 8 a 30 días', 'Más de 30 días'] : ['De hace 3 días o menos', 'De hace 4 a 7 días', 'De hace 8 a 30 días', 'De hace más de 30 días']).map((t, i) => [t, tramo([-999, 4, 8, 31][i]!, [3, 7, 30, 99999][i]!), ORDINAL[i]!]) },
      { t: `${inc ? 'Abiertas' : 'Abiertos'} hoy por técnico`, nada, n: A.length, l: cuatro(orden(cuenta(A.flatMap((t) => (Object.keys(t.tecnicos).length ? Object.values(t.tecnicos) : ['Sin técnico'])))), 'Los demás') },
      { t: inc ? 'Abiertas hoy por categoría' : 'Abiertos hoy por tipo', nada, l: cuatro(orden(cuenta(A.map(clase))), inc ? 'Otras' : 'Otros') },
    ];
    const horas: [Icono, string, ReactNode, string] = ['hora', 'Horas anotadas', min.length ? <>{numero(Math.round(min.reduce((a, b) => a + b, 0) / 6) / 10)}<small> h</small></> : '0', min.length ? `En ${min.length} de ${H.length} trabajos` : 'Nadie las ha anotado'], de = H.length ? `De ${H.length} ${hec.toLowerCase()}` : `${inc ? 'Ninguna completada' : 'Ninguno completado'}`;
    const rend: [Icono, string, ReactNode, string, string?][] = inc
      ? [['plan', 'Hasta resolver', dias.length ? <>{numero(media(dias))}<small>{media(dias) === 1 ? ' día' : ' días'}</small></> : 'Sin datos', dias.length ? `De media en ${dias.length}` : de], horas, ['caja', 'Con material', n((t) => gastosDe(t).length), de], ['sello', 'MÁXIMO', n((t) => t.maximo), 'Resueltas este mes']]
      : [['ok', 'En su día', antes, H.length ? `O antes, de ${H.length}` : de], horas, ['alerta', 'Fuera de límite', fuera, de, fuera ? 't-rojo' : ''], ['plan', 'Previstos', d.serie.at(-1)!.abiertas, `En ${cual}`]];
    c = <div className="an-todo" aria-busy={d.mod !== mod || d.mes !== mes}>
      <section className="caja grande an-grande"><b>{H.length}</b><span>{QUE[d.mod][2]} en {cual}</span></section>
      <Sec t="Análisis interactivo">{mods.length > 1 && <Seg nombre="Qué se mide" c="an-mod" v={mod} pon={ponMod} ops={mods.map((m) => [m, <><Ic n={QUE[m][1]} />{QUE[m][0]}</>] as const)} />}<Carrusel key={d.mod} l={graficos} />{ABARCA[d.mod] && <p className="an-pie an-abarca">{ABARCA[d.mod]}</p>}</Sec>
      {d.mod === 'vegetacion' && <Superficie mes={d.mes} />}
      <Sec t="Rendimiento"><div className="rend an-rend">{rend.map(([i, t, v, p, k]) => <div key={t}><Tile n={i} /><h3>{t}</h3><Et c="quien">{QUE[d.mod][0]}</Et><b className={k ?? ''}>{v}</b><p>{p}</p></div>)}</div>
        {inc && <div className="an-cels" ref={aLaPar}>{([[`Abiertas en ${cual}`, d.serie.at(-1)!.abiertas], ['Obra menor completada', n((t) => t.menor)]] as const).map(([t, x]) => <div className="cel" key={t}><b>{x}</b><span>{t}</span></div>)}</div>}</Sec>
      {mods.includes('incidencias') && puedo('importes', s) && <Economico key={s.ap} mes={mes} />}
      <Sec t="Seis meses"><SeisMeses l={d.serie} sel={d.mes} elige={ponMes} uno={uno} hec={hec} /></Sec>
      <div className="junto an-junto">
        <Rango t={inc ? 'Completadas por categoría' : 'Completados por tipo'} l={orden(cuenta(H.map(clase)))} total={H.length} nada={nadie} />
        <Rango t={inc ? 'Lugares con más completadas' : 'Lugares con más completados'} l={orden(cuenta(H.map((t) => t.lugar || 'Sin lugar')))} total={H.length} nada={nadie} />
        <Rango t={`${hec} por técnico`} l={gente} total={H.length} nada={nadie} />
        {!inc && mat.total > 0 && <><Rango t={`Material puesto: ${numero(mat.total)}`} l={mat.materiales} total={mat.total} /><Rango t="Dónde se gasta más" l={mat.lugares.map((y) => [y.lugar, y.n])} total={mat.total} /></>}</div></div>;
  }
  return <><Meses mes={mes} pon={ponMes} max={act} hoy={s.hoy} nota={s.aeropuertos[s.ap]?.nombre} />{c}</>;
}

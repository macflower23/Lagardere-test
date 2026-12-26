// Lo que lleva toda lista: pestañas, vistas, fecha, total, buscador con filtros, grupos y «Ver más».
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { enCorto, enLargo, lunesDe, mesDe, primerDia, sumaDias, ultimoDia, type Dia } from '../../comun/fechas.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { Campo, Casilla } from './campos.tsx';
import { Trozos } from './trozos.tsx';
import { Hoja } from './ventanas.tsx';

/* ---------- Pestañas ---------- */
export type OpP<T extends string> = readonly [clave: T, nombre: string, icono?: Icono];
/** Pestañas con flechas, Inicio y Fin. Cada una con su `Panel`, que se oculta sin desmontarse. */
export function Pes<T extends string>({ id, ops, v, pon, nombre }: { /** El mismo que llevan sus `Panel` */ id: string; ops: readonly OpP<T>[]; v: T; pon: (v: T) => void; nombre: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const tecla = (e: React.KeyboardEvent) => {
    const i = ops.findIndex(([k]) => k === v), n = { ArrowRight: (i + 1) % ops.length, ArrowLeft: (i - 1 + ops.length) % ops.length, Home: 0, End: ops.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault(); pon(ops[n]![0]);
    caja.current?.querySelectorAll<HTMLElement>('button')[n]?.focus();
  };
  return <div className="pes" role="tablist" aria-label={nombre} ref={caja} onKeyDown={tecla}>{ops.map(([k, t, i]) => <button type="button" role="tab" key={k} id={`${id}-t-${k}`} aria-controls={`${id}-${k}`} aria-selected={k === v} tabIndex={k === v ? 0 : -1} onClick={() => pon(k)}>{i && <Ic n={i} />}{t}</button>)}</div>;
}
/** Lo de una pestaña. Se monta la primera vez que se abre (o ya, con `ya`) y después solo se oculta: no se pierde lo escrito. */
export function Panel<T extends string>({ id, k, v, ya, children }: { id: string; k: T; v: T; ya?: boolean; children: ReactNode }) {
  const visto = useRef(!!ya);
  if (k === v) visto.current = true;
  return <div role="tabpanel" id={`${id}-${k}`} aria-labelledby={`${id}-t-${k}`} hidden={k !== v}>{visto.current && children}</div>;
}
/** Varias opciones y una elegida, con el aspecto de las pestañas pero sin serlo: filtra o cambia algo, no de apartado. */
export function Seg<T extends string>({ ops, v, pon, c = '', nombre }: { ops: (readonly [T, ReactNode])[]; v: T; pon: (v: T) => void; c?: string; nombre: string }) {
  return <div className={`pes ${ops.length > 4 ? 'varios' : ''} ${c}`} role="group" aria-label={nombre}>{ops.map(([k, t]) => <button type="button" key={k} aria-pressed={k === v} onClick={() => pon(k)}>{t}</button>)}</div>;
}
/** Lista, Kanban, Calendario… */
export const Vis = <T extends string>({ ops, v, pon }: { ops: readonly OpP<T>[]; v: T; pon: (v: T) => void }) => (
  <div className="vis" role="group" aria-label="Vista">{ops.map(([k, t, i]) => <button type="button" key={k} aria-pressed={k === v} onClick={() => pon(k)}>{i && <Ic n={i} />}{t}</button>)}</div>
);

/* ---------- Fechas ---------- */
export type Periodo = 'd' | 's' | 'm';
const mesMas = (d: Dia, n: number): Dia => { const f = new Date(`${primerDia(mesDe(d))}T12:00:00Z`); f.setUTCMonth(f.getUTCMonth() + n); return f.toISOString().slice(0, 10); };
/** «Jueves 24 de diciembre» y, donde no cabe, «Jue 24 dic». Lo mismo la semana y el mes. */
const nombreDe = (d: Dia, p: Periodo, corto = false) => {
  const mes = (x: Dia) => new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' }).format(new Date(`${x}T12:00:00Z`)).slice(0, corto ? 3 : undefined), de = corto ? ' ' : ' de ', dia = (x: Dia) => `${Number(x.slice(8))}${de}${mes(x)}`;
  if (p === 'd') return corto ? `${enLargo(d).slice(0, 3)} ${dia(d)}` : enLargo(d);
  if (p === 'm') return `${mes(d).replace(/^./, (x) => x.toUpperCase())}${de}${d.slice(0, 4)}`;
  const l = lunesDe(d), f = sumaDias(l, 6);
  return `${mesDe(l) === mesDe(f) ? Number(l.slice(8)) : dia(l)} a ${dia(f)}`;
};
/** Paso de día, semana o mes. Tocar la fecha abre el calendario del sistema; si no es la de hoy, sale además «Hoy». */
export function Fecha({ v, pon, hoy, p = 'd', nota, max }: { v: Dia; pon: (d: Dia) => void; hoy: Dia; p?: Periodo; /** Segundo renglón: «Hoy · Navidad» */ nota?: string | undefined; max?: Dia }) {
  const campo = useRef<HTMLInputElement>(null), mueve = (n: number) => pon(p === 'd' ? sumaDias(v, n) : p === 's' ? sumaDias(lunesDe(v), 7 * n) : mesMas(v, n)), aqui = p === 'd' ? v === hoy : p === 's' ? lunesDe(v) === lunesDe(hoy) : mesDe(v) === mesDe(hoy), [que, ya, Que] = { d: ['día', 'Hoy', 'Día'], s: ['semana', 'Esta semana', 'Semana'], m: ['mes', 'Este mes', 'Mes'] }[p] as [string, string, string], fin = p === 'm' ? ultimoDia(mesDe(v)) : v, de = (p === 's' ? lunesDe(v) : v).slice(0, 4), a = (p === 's' ? sumaDias(lunesDe(v), 6) : v).slice(0, 4), este = hoy.slice(0, 4),
    // El mes ya lleva su año. En el día y la semana solo se dice si no es el de hoy.
    ano = p === 'm' || (de === este && a === este) ? '' : de === a ? a : `${de} a ${a}`, resto = nota ?? (aqui ? ya : '');
  return (
    <div className={`caja fecha${aqui ? '' : ' no'}`} role="group" aria-label={Que}><button type="button" aria-label={`${Que} anterior`} onClick={() => mueve(-1)}><Ic n="izq" /></button>
      <span className="cen"><span><b aria-live="polite"><span className="largo">{nombreDe(v, p)}</span><span className="corto">{nombreDe(v, p, true)}</span>{ano && <span className="sr">, {ano}</span>}</b>{(ano || resto) && <small className="una">{ano && <span className={resto ? 'ano' : ''}>{ano}{resto && ' · '}</span>}{resto}</small>}</span>
        <input ref={campo} type="date" tabIndex={-1} aria-hidden="true" value={v} max={max} onChange={(e) => e.target.value && pon(e.target.value)} />
        <button type="button" className="toca-f" aria-label={`Elegir ${que}`} onClick={() => { try { campo.current?.showPicker(); } catch { campo.current?.focus(); } }} /></span>
      {!aqui && <button type="button" className="ahora" aria-label={`Ir a ${ya.toLowerCase()}`} onClick={() => pon(hoy)}>Hoy</button>}
      <button type="button" aria-label={`${Que} siguiente`} disabled={!!max && fin >= max} onClick={() => mueve(1)}><Ic n="der" /></button></div>
  );
}
/** Mes anterior y siguiente. `mes` es «2026-12». */
export const Meses = ({ mes, pon, max, hoy, nota }: { mes: string; pon: (m: string) => void; max?: string | undefined; hoy?: Dia; nota?: string | undefined }) => (
  <Fecha p="m" v={`${mes}-01`} hoy={hoy ?? new Date().toISOString().slice(0, 10)} pon={(d) => pon(mesDe(d))} {...(nota !== undefined && { nota })} {...(max && { max: ultimoDia(max) })} />
);

/* ---------- Total y celdas que filtran ---------- */
export interface Celda<K extends string = string> { k: K; n: number | string; t: string; /** Color de la cifra. Un cero no lleva */ c?: string }
const lienzo = document.createElement('canvas').getContext('2d')!;
/** Lo que ocupa un texto en un renglón con la letra de `y`, esté como esté puesto ahora. */
const mideTexto = (t: string, y: Element) => { const c = getComputedStyle(y), x = c.textTransform === 'uppercase' ? t.toUpperCase() : t; lienzo.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; return lienzo.measureText(x).width + x.length * (parseFloat(c.letterSpacing) || 0); };
/** Un total en euros guarda sitio para cinco cifras: no cambia de forma de un mes a otro. */
const HOLGURA = ['14.880,00 €', '+ 4.880,00 €'];
/** Reparte unas celdas para que cifra y rótulo quepan con su aire (el `padding` de la celda), y deja las cifras a la misma altura. Va por `ref`.
 *  `--de`, cuántas por renglón en principio (lo dice el estilo); `--n`, las que caben: la mitad o un tercio si no; `--u`, lo que ocupa la última si queda suelta. Un rótulo se parte solo donde el estilo lo deja, nunca una palabra.
 *  `--ren`, los renglones del rótulo más largo de todo el panel: todos guardan ese sitio, con el suyo en medio, y las filas de un grupo y de otro miden lo mismo.
 *  Todo sale del ancho de la caja y de la letra, no de cómo hayan quedado las celdas: así no puede ir y venir. */
export const aLaPar = (x: HTMLElement | null) => {
  if (!x) return;
  const r = document.createRange(), cels = () => [...x.querySelectorAll('.cel:not(.toda)')], rot = () => [...x.querySelectorAll('.cel:not(.toda)>span')], pon = (k: string, v: number) => { if (v === 1 && k !== '--n') x.style.removeProperty(k); else if (x.style.getPropertyValue(k) !== `${v}`) x.style.setProperty(k, `${v}`); };
  const reparte = () => {
    const l = cels(), una = l[0], c = getComputedStyle(x), de = parseInt(c.getPropertyValue('--de')) || l.length, total = x.clientWidth;
    if (!una || !total) return;
    const e = getComputedStyle(una), aire = parseFloat(e.paddingLeft) * 2 + parseFloat(e.borderLeftWidth) * 2;
    const pide = Math.max(...l.flatMap((y) => { const b = y.querySelector('b')!, s = y.querySelector('span')!, n = b.textContent, t = s.textContent; return [...[n, ...(n.endsWith('€') ? HOLGURA : [])].map((z) => mideTexto(z, b)), ...(getComputedStyle(s).whiteSpace === 'nowrap' ? [t] : t.split(' ')).map((z) => mideTexto(z, s))]; }));
    const n = [...new Set([de, ...[3, 2, 1].filter((k) => k < de && (l.length % k === 0 || k === 2))])].find((k) => (total - (parseFloat(c.columnGap) || 0) * (k - 1)) / k >= pide + aire) ?? 1, resto = l.length % n;
    pon('--n', n); pon('--u', resto ? n - resto + 1 : 1);
  };
  const cuenta = () => {
    reparte();
    x.style.removeProperty('--ren');
    x.dataset.ren = `${Math.max(1, ...rot().map((y) => { r.selectNodeContents(y); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size; }))}`;
    const juntos = [...(x.closest('.g')?.querySelectorAll<HTMLElement>('.celdas[data-ren]') ?? [x])], ren = Math.max(...juntos.map((y) => Number(y.dataset.ren)));
    for (const y of juntos) if (ren === 1) y.style.removeProperty('--ren'); else if (y.style.getPropertyValue('--ren') !== `${ren}`) y.style.setProperty('--ren', `${ren}`);
  };
  // Con el ancho, y también con cada rótulo: al llegar la letra o al cambiar un texto, se vuelve a mirar.
  const o = new ResizeObserver(cuenta), mira = () => { o.disconnect(); for (const y of [x, ...rot()]) o.observe(y); }, m = new MutationObserver(mira);
  mira(); m.observe(x, { subtree: true, childList: true, characterData: true });
  return () => { o.disconnect(); m.disconnect(); };
};
export const Celdas = <K extends string>({ l, on, pon, m, nombre }: { l: readonly Celda<K>[]; on: (k: K) => boolean; pon: (k: K) => void; /** Columnas en móvil */ m?: number; nombre?: string }) => (
  <div className="celdas" ref={aLaPar} role="group" aria-label={nombre ?? 'Filtrar'} style={{ '--c': l.length, '--m': m ?? l.length } as React.CSSProperties}>
    {l.map((x) => <button type="button" className="cel" key={x.k} aria-pressed={on(x.k)} onClick={() => pon(x.k)}><b className={x.c && x.n !== 0 ? `t-${x.c}` : ''}>{x.n}</b><span>{x.t}</span></button>)}
  </div>
);
/** Cuánto hay en total y de qué. Tocar una celda filtra; otra vez, quita; tocar el total quita todo. Las cifras no cambian al filtrar. */
export const Total = <K extends string>({ n, t, grupos, on, pon, limpia, m, dinero }: { n: number | string; t: string; grupos: readonly { t?: string; l: readonly Celda<K>[] }[]; on: (k: K) => boolean; pon: (k: K) => void; limpia: () => void; m?: number; dinero?: boolean }) => (
  <section className={`caja total${dinero ? ' dinero' : ''}`} aria-label={t}><button type="button" className="n" aria-label={`${n} ${t}, quitar filtros`} onClick={limpia}><b>{n}</b><span>{t}</span></button>
    <div className="g">{grupos.map((g, i) => <div key={i}>{g.t && <p>{g.t}</p>}<Celdas l={g.l} on={on} pon={pon} {...(m && { m })} nombre={g.t ?? t} /></div>)}</div></section>
);
/** Las seis cuentas de «Requiere atención». A cero, apagada. */
export interface Contador { k: string; i: Icono; /** `null`: aún no se sabe */ n: number | null; t: string; c: string; haz: () => void }
export const Contadores = ({ l }: { l: readonly Contador[] }) => (
  <div className="conts">{l.map((x) => <button type="button" key={x.k} className={`p-${x.n ? x.c : 'gris'}${x.n ? '' : ' cero'}`} disabled={!x.n} onClick={x.haz}><i><Ic n={x.i} /></i><b className={x.n ? `t-${x.c}` : ''}>{x.n ?? '…'}</b><span>{x.t}</span></button>)}</div>
);

/* ---------- Buscar y filtrar ---------- */
/** Buscador con el botón Filtros. `n`, cuántos hay puestos. Sin `filtros`, solo busca. `hay`, cuántos quedan: se dice de viva voz al escribir, también si no queda ninguno. Quien ya lo diga por su cuenta, o aún no lo sepa, no lo pasa. */
export function Busca({ v, pon, que, corto = que, n = 0, filtros, foco, hay }: { hay?: number | undefined; v: string; pon: (v: string) => void; /** «Buscar incidencia…» */ que: string; /** Lo que se lee en el campo si `que` no cabe. El nombre accesible no cambia */ corto?: string; n?: number; filtros?: () => void; foco?: boolean }) {
  const campo = useRef<HTMLInputElement>(null);
  const c = <label className={`campo${v ? ' con' : ''}`}><input ref={campo} type="search" placeholder={corto} aria-label={que.replace('…', '')} autoComplete="off" autoFocus={foco} value={v} onChange={(e) => pon(e.target.value)} />{v && <button type="button" className="limpia" aria-label="Borrar lo escrito" onClick={(e) => { e.preventDefault(); pon(''); campo.current?.focus(); }}><Ic n="x" /></button>}</label>;
  return <><div className={`caja busca${filtros ? '' : ' sola'}`}>{c}{filtros && <button type="button" className={`fil${n ? ' con' : ''}`} aria-haspopup="dialog" onClick={filtros}><Ic n="embudo" />Filtros{n > 0 && ` · ${n}`}</button>}</div><p className="sr" role="status">{v.trim() && hay !== undefined && (hay ? `${hay} ${hay === 1 ? 'resultado' : 'resultados'}` : 'Ningún resultado')}</p></>;
}
/** Los filtros puestos, cada uno con su aspa. */
export const Puestos = ({ l, todo }: { l: readonly (readonly [string, () => void])[]; todo: () => void }) => l.length > 0 && (
  <div className="puestos">{l.map(([t, quita]) => <button type="button" key={t} aria-label={`Quitar el filtro ${t}`} onClick={quita}>{t}<Ic n="x" /></button>)}<button type="button" className="quita" onClick={todo}>Quitar todo</button></div>
);
export interface FiltroF { k: string; t: string; /** Lista para elegir; sin ella, es de sí o no */ ops?: readonly (readonly [string, string])[]; /** De dos en dos en el mismo renglón */ par?: boolean; /** No cuenta como filtro: el orden */ orden?: boolean; fecha?: boolean; max?: string }
export type Filtros = Record<string, string>;
export const cuantos = (campos: readonly FiltroF[], v: Filtros) => campos.filter((c) => !c.orden && v[c.k]).length;
/** Los filtros puestos, listos para `Puestos`. */
export const enPuestos = (campos: readonly FiltroF[], v: Filtros, pon: (v: Filtros) => void) => campos.filter((c) => !c.orden && v[c.k]).map((c) => [c.ops?.find(([k]) => k === v[c.k])?.[1] ?? (c.fecha ? `${c.t}: ${enCorto(v[c.k]!)}` : c.t), () => pon({ ...v, [c.k]: '' })] as const);
/** Ventana de filtros. Se elige con calma: nada cambia detrás hasta pulsar «Ver N». */
export function VentanaFiltros({ campos, v, pon, cuenta, cierra, vacio = {} }: { campos: readonly FiltroF[]; v: Filtros; pon: (v: Filtros) => void; /** Cuántos saldrían con esos filtros */ cuenta: (v: Filtros) => number; cierra: () => void; /** Lo que queda al limpiar: el orden de siempre */ vacio?: Filtros }) {
  const [d, ponD] = useState(v), n = cuantos(campos, d), sale = cuenta(d);
  const uno = (c: FiltroF) => (c.fecha ? <Campo key={c.k} t={c.t}>{(id) => <input id={id} type="date" max={c.max} value={d[c.k] ?? ''} onChange={(e) => ponD({ ...d, [c.k]: e.target.value })} />}</Campo>
    : c.ops ? <Campo key={c.k} t={c.t}>{(id) => <select id={id} value={d[c.k] ?? ''} onChange={(e) => ponD({ ...d, [c.k]: e.target.value })}>{c.ops!.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}</Campo>
      : <Casilla key={c.k} t={c.t} on={!!d[c.k]} pon={(on) => ponD({ ...d, [c.k]: on ? '1' : '' })} />);
  const elige = campos.filter((c) => (c.ops || c.fecha) && !c.par), si = campos.filter((c) => !c.ops && !c.fecha), par = campos.filter((c) => (c.ops || c.fecha) && c.par);
  return (
    <Hoja t="Filtros" c="auto" sub={n ? `${n} ${n === 1 ? 'filtro puesto' : 'filtros puestos'}` : 'Ninguno puesto'} cierra={cierra} pie={<><button type="button" className="b2" onClick={() => ponD(vacio)}>Limpiar</button><button type="button" className="b1" onClick={() => { pon(d); cierra(); }}>Ver {sale}</button></>}>
      <div className="filas junta">{elige.map(uno)}{si.length > 0 && <div className="filas">{si.map(uno)}</div>}{par.length > 0 && <div className="par">{par.map(uno)}</div>}</div>
    </Hoja>
  );
}

/* ---------- Grupos, listas y «Ver más» ---------- */
/** Cabecera de un grupo del Kanban. Se pliega. */
export const Fase = ({ i, t, n, k, abierta, toca }: { i: number; t: string; /** Sin ella no se sabe cuántos son */ n?: number; k: string; abierta: boolean; toca: () => void }) => <button type="button" className={`fase k-${k}`} aria-expanded={abierta} onClick={toca}><i>{i}</i><b>{t}</b>{n !== undefined && <em>{n}</em>}<Ic n={abierta ? 'arriba' : 'abajo'} /></button>;
export const VerMas = ({ n, haz, de = '' }: { n: number; haz: () => void; /** «avisos»: «Ver 4 avisos más» */ de?: string }) => n > 0 && <button type="button" className="b2 mas-l" onClick={haz}>Ver {n}{de && ` ${de}`} más</button>;
const vistos = new Map<string, number>();
/** Lista larga: enseña `paso` y, con «Ver N más», otros `mas` cada vez. `clave` vuelve a empezar (al cambiar un filtro); con ella, lo desplegado se recuerda al volver. */
export function ListaLarga<T>({ l, children, paso = 60, mas = paso, clave = '', nombre, c = 'lista', caja }: { l: readonly T[]; children: (x: T, i: number) => ReactNode; paso?: number; mas?: number; clave?: string; nombre?: string; c?: string; caja?: RefObject<HTMLDivElement | null> }) {
  const [v, pon] = useState({ clave, n: 0 }), n = Math.max(paso, v.clave === clave ? v.n : 0, (clave && vistos.get(clave)) || 0), yo = useRef<HTMLDivElement>(null), lista = caja ?? yo, foco = useRef(-1);
  // Quien va con teclado sigue por la primera de las nuevas, no por el principio.
  useEffect(() => { if (foco.current < 0) return; const x = lista.current?.children[foco.current] as HTMLElement | undefined; (x?.matches('button') ? x : x?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); foco.current = -1; }, [n]);
  return <><div className={c} ref={lista} {...(nombre && { role: 'group', 'aria-label': nombre })} onKeyDown={flechas}>{l.slice(0, n).map(children)}</div><VerMas n={Math.min(mas, l.length - n)} haz={() => { foco.current = n; if (clave) vistos.set(clave, n + mas); pon({ clave, n: n + mas }); }} /></>;
}
/** Flechas arriba y abajo para ir de tarjeta en tarjeta. */
export function flechas(e: React.KeyboardEvent<HTMLElement>) {
  if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !(e.target instanceof HTMLButtonElement)) return;
  const l = [...e.currentTarget.querySelectorAll<HTMLElement>('.num,.fa,.opt,.per,.man')].filter((x) => x.tagName === 'BUTTON'), i = l.findIndex((x) => x === e.target || x.closest('article')?.contains(e.target as Node)), k = l[i + (e.key === 'ArrowDown' ? 1 : -1)];
  if (k) { e.preventDefault(); k.focus(); }
}

/* ---------- Accesos, notas y renglones sueltos ---------- */
/** Tarjeta de un renglón que lleva a otro sitio o abre una ventana. */
export const Acceso = ({ i, t, s, haz }: { i: Icono; t: string; s?: string; haz: () => void }) => <button type="button" className="caja acceso" onClick={haz}><Tile n={i} /><span><b className="una">{t}</b>{s && <small className="una">{s}</small>}</span><span className="fl"><Ic n="der" /></span></button>;
/** Frase suelta. Con icono va a la izquierda; con color, el de su estado. */
export const Nota = ({ i, k, children }: { i?: Icono; k?: string; children: ReactNode }) => <p className={`nota${i ? ' i' : ''}${k ? ` c p-${k}` : ''}`}>{i && <Ic n={i} />}{i ? <span>{children}</span> : children}</p>;
/** Renglón que avisa y se toca: copia fallida, algo sin enviar. */
export const Franja = ({ i, k, t, s, haz }: { i: Icono; k: string; t: ReactNode; s?: ReactNode; haz: () => void }) => <button type="button" className={`franja k-${k}`} onClick={haz}><span className={`t-${k} fl`}><Ic n={i} /></span><b className="una">{t}</b><span>{s}</span><Ic n="der" /></button>;
/** Fila corta con punto de color: actividad, resultados, historial. `s`: una frase o una lista de datos (sale con `Trozos`). */
export const Fa = ({ id, k, t, s, haz }: { id?: string; k: string; t: ReactNode; s: ReactNode | readonly ReactNode[]; haz: () => void }) => <button type="button" data-k={id} className={`fa k-${k}`} onClick={haz}><i /><span className="una"><b className="una">{t}</b>{Array.isArray(s) ? <Trozos l={s} /> : <small className="una">{s as ReactNode}</small>}</span><Ic n="der" /></button>;
/** Fila de menú o de cajón: icono, título, una línea y lo que lleve a la derecha. `s`: una frase o una lista de datos (sale con `Trozos`). */
export const Opt = ({ i, t, s, k, crece, nuevo, haz, children }: { i: Icono; t: ReactNode; s?: ReactNode | readonly ReactNode[]; /** Color de la segunda línea */ k?: string | undefined; /** 76 de alto, con dos renglones */ crece?: boolean; /** Sin ver */ nuevo?: boolean; haz: () => void; children?: ReactNode }) => (
  <button type="button" className={`opt${crece ? ' crece' : ''}${nuevo ? ' nuevo' : ''}`} onClick={haz}><Tile n={i} c="p" /><span className={crece ? '' : 'una'}><b className="una">{t}</b>{Array.isArray(s) ? <Trozos l={s} c={k ? `t-${k}` : ''} /> : s && <small className={`${crece ? 'dosl' : 'una'}${k ? ` t-${k}` : ''}`}>{s as ReactNode}</small>}</span>{children || (nuevo ? <i role="img" aria-label="Sin ver" /> : <span className="fl"><Ic n="der" /></span>)}</button>
);
export const Subt = ({ t, n }: { t: string; n?: ReactNode }) => <p className="subt">{t}{n !== undefined && <b>{n}</b>}</p>;
/** Los elegidos: sustituye a la pastilla y al «+» mientras se eligen varios. `cuantos` botones caben en móvil. */
export const Elegidos = ({ t, fuera, children, n = 4 }: { t: string; fuera: () => void; children: ReactNode; n?: number }) => <div className="elegidos" role="toolbar" aria-label="Con los elegidos" style={{ '--n': n } as React.CSSProperties}><b>{t} <button type="button" className="enl t-elig" onClick={fuera}>Cancelar</button></b>{children}</div>;
/** El identificador que comparten unas pestañas y sus paneles. */
export const usePes = () => useId();

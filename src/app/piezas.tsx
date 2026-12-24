import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { estaAtrasado, estaFuera } from '../comun/operaciones.ts';
import { mesMas } from '../comun/certificacion.ts';
import { enLargo, nombreMes, relativo, type Dia } from '../comun/fechas.ts';
import type { Trabajo } from '../comun/tipos.ts';
import { Ic, Tile, type Icono } from './iconos.tsx';
import { callaToast, lee, ponAp, useEstado, type Vista } from './nucleo.ts';
import logo from './logo.jpg';

export const QUIETO = matchMedia('(prefers-reduced-motion:reduce)');
export const mueve = (el: Element | null | undefined, k: Keyframe[], o: KeyframeAnimationOptions = {}) =>
  !el || QUIETO.matches ? null : el.animate(k, { easing: 'cubic-bezier(.3,0,.1,1)', duration: 280, ...o });

export const Logo = () => <span className="logo"><img src={logo} width="600" height="273" alt="Saidres de Trasdeza" /></span>;

/* ---------- Selector de opciones de igual ancho ---------- */
export function Seg<T extends string>({ ops, v, pon, c = '', nombre }: { ops: (readonly [T, ReactNode])[]; v: T; pon: (v: T) => void; c?: string; nombre: string }) {
  const caja = useRef<HTMLDivElement>(null), marca = useRef<HTMLElement>(null), antes = useRef<{ l: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const coloca = (anima: boolean) => {
      const b = caja.current?.querySelector<HTMLElement>('[aria-pressed=true]'), i = marca.current;
      if (!i) return;
      i.style.display = b ? '' : 'none';
      if (!b) return;
      const n = { l: b.offsetLeft, w: b.offsetWidth }, a = antes.current;
      i.style.left = `${n.l}px`;
      i.style.width = `${n.w}px`;
      if (anima && a && a.l !== n.l) mueve(i, [{ left: `${a.l}px`, width: `${a.w}px` }, { left: `${n.l}px`, width: `${n.w}px` }], { duration: 240 });
      antes.current = n;
    };
    coloca(true);
    const o = new ResizeObserver(() => coloca(false));
    o.observe(caja.current!);
    return () => o.disconnect();
  }, [v, ops.length]);
  return (
    <div className={`seg ${c}`} ref={caja} role="group" aria-label={nombre}><i ref={marca} />
      {ops.map(([k, t]) => <button type="button" key={k} aria-pressed={k === v} onClick={() => pon(k)}>{t}</button>)}
    </div>
  );
}
export function Aeropuertos({ largo = false }: { largo?: boolean }) {
  const s = useEstado(), l = s.yo?.aeropuertos ?? [], n = (a: string) => s.aeropuertos[a]?.nombre ?? a;
  if (l.length < 2) return <span className="aero">{n(s.ap)} <b>{s.ap}</b></span>;
  return <Seg nombre="Aeropuerto" c="corto" v={s.ap} pon={ponAp} ops={l.map((a) => [a, largo ? <>{n(a)} <b>{a}</b></> : <b>{a}</b>] as const)} />;
}

/* ---------- Bloques ---------- */
export const Pil = ({ c, children }: { c: string; children: ReactNode }) => <span className={`pil ${c}`}><i />{children}</span>;
export const Apt = ({ i, t, c = '', children, n }: { i: Icono; t: string; c?: string; children: ReactNode; n?: ReactNode }) => (
  <section className="apt"><div className="sec"><Tile n={i} /><h2>{t}</h2>{n !== undefined && <b>{n}</b>}</div><div className={`grupo ${c}`}>{children}</div></section>
);
export const Datos = ({ l }: { l: ([ReactNode, ReactNode] | false | '' | undefined | null)[] }) => (
  <dl className="dl">{l.map((f, i) => f && <div key={i}><dt>{f[0]}</dt><dd>{f[1]}</dd></div>)}</dl>
);
export function Campo({ t, children, ayuda }: { t: string; children: (id: string) => ReactNode; ayuda?: string }) {
  const id = useId();
  return <div className="campo"><label className="rot" htmlFor={id}>{t}</label>{children(id)}{ayuda && <small>{ayuda}</small>}</div>;
}
export const Vacio = ({ i, t, children, b, haz }: { i: Icono; t: string; children: ReactNode; b?: string; haz?: () => void }) => (
  <section className="vac"><Tile n={i} c="xl" /><h2>{t}</h2><p>{children}</p>{b && <button className="b2" onClick={haz}>{b}</button>}</section>
);
export interface Kpi<K extends string> { k: K; n: number; t: string; c: string }
export const Kpis = <K extends string>({ l, v, pon }: { l: Kpi<K>[]; v: K; pon: (k: K) => void }) => (
  <div className="kpis" role="group" aria-label="Filtro por estado">
    {l.map((x) => <button type="button" key={x.k} className={x.c} aria-pressed={v === x.k} onClick={() => pon(x.k)}><b>{x.n}</b><span>{x.t}</span></button>)}
  </div>
);
const Lineas = () => <><i style={{ width: '30%' }} /><i style={{ width: '72%' }} /><i style={{ width: '52%' }} /></>;
export const HuecoMovil = () => (
  <div className="esq" role="status" aria-label="Cargando"><div className="tar" style={{ height: 56 }} /><div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="tar" style={{ height: 72 }} />)}</div>
    <div className="apt"><div className="sec"><i style={{ width: '40%' }} /></div><div className="pila">{[0, 1, 2, 3].map((i) => <div key={i} className="tar"><Lineas /></div>)}</div></div></div>
);
export const HuecoPc = () => (
  <><div className="tar" style={{ height: 56 }} /><div className="tar" style={{ height: 96 }} />
    <div className="mesa esq" role="status" aria-label="Cargando"><div className="lista">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="tar" style={{ height: 88 }}><Lineas /></div>)}</div><div className="tar lin">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</div></div></>
);

/* ---------- Estado de un trabajo ---------- */
export type Sit = [Icono, string, string];
export function situacion(t: Vista, hoy: Dia, oficina = false): Sit {
  if (t.rechazados) return ['alerta', 'rojo', 'No enviado'];
  if (t.porEnviar) return ['nube', 'azul', 'Por enviar'];
  if (oficina && estaFuera(t)) return ['alerta', 'rojo', 'Fuera de límite'];
  if (oficina && t.presupuesto === 'aprobar') return ['sello', 'viola', 'Por aprobar'];
  if (t.estado === 'completado') return ['ok', 'verde', 'Completado'];
  if (t.estado === 'noaplica') return ['x', 'gris', 'No aplica'];
  if (t.estado === 'material') return ['pausa', 'gris', 'Sin material'];
  if (t.estado === 'curso') return ['hora', 'azul', 'En curso'];
  return estaAtrasado(t, hoy) ? ['alerta', 'rojo', 'Atrasado'] : ['hora', 'ambar', 'Pendiente'];
}
export const Est = ({ s }: { s: Sit }) => <Pil c={s[1]}>{s[2]}</Pil>;
const OFICIO: [RegExp, Icono][] = [[/font|agua|grifo|ba[ñn]o|bomba/i, 'agua'], [/elect|lumin|alumb/i, 'luz'], [/temperatura|acs|clima|calef/i, 'calor'], [/puerta|carpint|cerraj|vallado|persiana/i, 'puerta'], [/pozo|fosa|grasas|arqueta|sanea/i, 'fosa'], [/limpi|aseo/i, 'limpio'], [/alba[ñn]il|techo|pintura|obra/i, 'obra']];
export const oficio = (t: Trabajo): Icono => (t.modulo === 'vegetacion' ? 'verde' : (OFICIO.find(([r]) => r.test(t.categoria)) ?? OFICIO.find(([r]) => r.test(t.titulo)))?.[1] ?? (t.modulo === 'preventivos' ? 'plan' : 'lista'));
export const tecnicosDe = (t: Trabajo) => Object.values(t.tecnicos).join(', ');
export const cuando = (t: Trabajo, hoy: Dia) => t.sinFecha ? 'Sin fecha' : t.hasta && t.hasta > t.previsto ? `Hasta el ${enLargo(t.hasta).toLowerCase()}` : [relativo(t.previsto, hoy), t.hora].filter(Boolean).join(', ');

/* ---------- Movimiento de las tarjetas al cambiar de sitio ---------- */
export function useMudanza(dep: unknown) {
  const caja = useRef<HTMLDivElement>(null), antes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const y = new Map<string, number>(), base = caja.current!.getBoundingClientRect().top - caja.current!.scrollTop, prim = !antes.current.size;
    caja.current!.querySelectorAll<HTMLElement>('[data-k]').forEach((x, i) => {
      const k = x.dataset.k!, b = x.getBoundingClientRect().top - base, a = antes.current.get(k);
      y.set(k, b);
      if (prim) { if (i < 12) mueve(x, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { delay: i * 35, duration: 320, fill: 'backwards' }); }
      else if (a === undefined) mueve(x, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }]);
      else if (Math.abs(a - b) > 1) mueve(x, [{ transform: `translateY(${a - b}px)` }, { transform: 'none' }], { duration: 340 });
    });
    antes.current = y;
  }, [dep]);
  return caja;
}

/* ---------- Hoja que sube desde abajo (o entra por la derecha en ordenador) ---------- */
export function Hoja({ t, sub, cierra, children, pie, nombre, sucia = false }: { t: string; sub?: ReactNode; cierra: () => void; children: ReactNode; pie?: ReactNode; nombre?: string; /** Hay algo escrito sin guardar */ sucia?: boolean }) {
  const yo = useRef<HTMLElement>(null), velo = useRef<HTMLDivElement>(null), y0 = useRef<number | null>(null), dy = useRef(0), yendo = useRef(false), [sal, ponSal] = useState(false);
  const fuera = () => (matchMedia('(min-width:900px)').matches && !!yo.current?.closest('.pc') ? 'translateX(100%)' : 'translateY(100%)');
  const vete = (ya?: unknown) => {
    if (yendo.current) return;
    if (sucia && !sinPreguntar && ya !== true) { mueve(yo.current, [{ transform: yo.current!.style.transform || 'none' }, { transform: 'none' }]); yo.current!.style.transform = ''; return ponSal(true); }
    yendo.current = true;
    mueve(velo.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });
    const a = mueve(yo.current, [{ transform: yo.current!.style.transform || 'none' }, { transform: fuera() }], { duration: 240, fill: 'forwards' });
    if (a) a.onfinish = cierra; else cierra();
  };
  useLayoutEffect(() => {
    const volver = document.activeElement as HTMLElement | null;
    mueve(yo.current, [{ transform: fuera() }, { transform: 'none' }], { duration: 340 });
    mueve(velo.current, [{ opacity: 0 }, { opacity: 1 }]);
    yo.current!.focus({ preventScroll: true });
    return () => { if (volver?.isConnected) volver.focus({ preventScroll: true }); };
  }, []);
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); vete(); }
    if (e.key !== 'Tab') return;
    const l = [...yo.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea,select,a[href]')].filter((x) => x.offsetParent), a = document.activeElement;
    const [p, u] = [l[0], l.at(-1)];
    if (e.shiftKey && (a === p || a === yo.current)) { e.preventDefault(); u?.focus(); } else if (!e.shiftKey && a === u) { e.preventDefault(); p?.focus(); }
  };
  const suelta = () => {
    if (y0.current === null) return;
    y0.current = null;
    if (dy.current > 110) return vete();
    mueve(yo.current, [{ transform: yo.current!.style.transform || 'none' }, { transform: 'none' }]);
    yo.current!.style.transform = '';
  };
  const arrastra = {
    onPointerDown: (e: React.PointerEvent) => { if (!(e.target as Element).closest('button') && e.pointerType !== 'mouse') { y0.current = e.clientY; dy.current = 0; e.currentTarget.setPointerCapture(e.pointerId); } },
    onPointerMove: (e: React.PointerEvent) => { if (y0.current !== null) { dy.current = Math.max(0, e.clientY - y0.current); yo.current!.style.transform = `translateY(${dy.current}px)`; } },
    onPointerUp: suelta, onPointerCancel: suelta,
  };
  return (
    <><div className="velo" ref={velo} onClick={vete} />
      <section className="ficha" ref={yo} role="dialog" aria-modal="true" aria-label={nombre ?? t} tabIndex={-1} onKeyDown={tecla}>
        <div className="asa" {...arrastra} />
        <header {...arrastra}><div><h1>{t}</h1>{sub && <p>{sub}</p>}</div><button className="red" onClick={vete} aria-label="Cerrar"><Ic n="x" /></button></header>
        <div className="cuerpo">{children}</div>
        {pie && <footer>{pie}</footer>}
      </section>
      {sal && <Pregunta t="¿Salir sin guardar?" texto="Lo que has escrito se perderá." b="Salir" haz={() => vete(true)} cierra={() => ponSal(false)} />}</>
  );
}

let sinPreguntar = false;
/** Cierra la hoja de delante después de guardar: ahí ya no hay nada que perder. */
export const cierraHoja = () => { sinPreguntar = true; document.querySelector<HTMLElement>('.ficha .red')?.click(); sinPreguntar = false; };

/* ---------- Pregunta breve: motivo o confirmación ---------- */
export function Pregunta({ t, texto, b, motivo, haz, cierra }: { t: string; texto?: string; b: string; motivo?: string; haz: (motivo: string) => unknown; cierra: () => void }) {
  const [v, pon] = useState(''), [mal, ponMal] = useState(''), d = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { d.current?.showModal(); }, []);
  return (
    <dialog ref={d} className="preg" onClose={cierra} onCancel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} aria-labelledby={id}>
      <form onSubmit={(e) => { e.preventDefault(); if (motivo && !v.trim()) return ponMal('Escríbelo para continuar'); haz(v.trim()); d.current?.close(); }}>
        <h2 id={id}>{t}</h2>{texto && <p>{texto}</p>}
        {motivo && <Campo t={motivo}>{(c) => <input id={c} value={v} onChange={(e) => pon(e.target.value)} autoFocus autoComplete="off" maxLength={300} aria-invalid={!!mal} />}</Campo>}
        {mal && <p className="mal" role="alert">{mal}</p>}
        <div className="dos"><button type="button" className="b2" onClick={() => d.current?.close()}>Cancelar</button><button className="b1">{b}</button></div>
      </form>
    </dialog>
  );
}

/** Dos o más salidas, sin que ninguna sea la de cancelar. */
export function Elegir({ t, texto, ops, cierra }: { t: string; texto?: string; ops: [string, () => unknown][]; cierra: () => void }) {
  const d = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { d.current?.showModal(); }, []);
  return <dialog ref={d} className="preg" onClose={cierra} onCancel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} aria-labelledby={id}><div className="opc"><h2 id={id}>{t}</h2>{texto && <p>{texto}</p>}{ops.map(([n, haz], i) => <button type="button" key={n} className={i ? 'b2' : 'b1'} onClick={() => { haz(); d.current?.close(); }}>{n}</button>)}<button type="button" className="enlace" onClick={() => d.current?.close()}>Cancelar</button></div></dialog>;
}
export function Avisito() {
  const t = useEstado().toast;
  if (!t) return null;
  return <div className="toast" role="status" key={t.id}><Ic n={t.icono} /><span>{t.texto}</span>{t.accion && <button onClick={() => { t.accion!.haz(); callaToast(); }}>{t.accion.nombre}</button>}</div>;
}
/** Situación de los envíos, siempre a la vista. */
export function sitRed(s = lee()): [string, string] {
  const mal = s.envios.filter((x) => x.estado === 'rechazado').length, n = s.envios.length - mal;
  if (mal) return ['rojo', `${mal} sin enviar`];
  if (!s.enLinea) return ['azul', n ? `Sin red, ${n}` : 'Sin conexión'];
  return n ? ['azul', `Enviando ${n}`] : ['verde', 'Todo enviado'];
}

/* ---------- Ventana con varios campos ---------- */
export interface CampoF { k: string; t: string; tipo?: 'texto' | 'fecha' | 'importe' | 'numero' | 'elige'; v?: string; ops?: (readonly [string, string])[]; opcional?: boolean; max?: number }
/** `haz` devuelve un mensaje si algo va mal: la ventana sigue abierta con lo escrito. */
export function Formulario({ t, texto, b, campos, haz, cierra, otro }: { t: string; texto?: string; b: string; campos: CampoF[]; haz: (v: Record<string, string>) => Promise<string>; cierra: () => void; otro?: { b: string; haz: () => Promise<string> } }) {
  const [v, pon] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.k, c.v ?? '']))), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), d = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { d.current?.showModal(); }, []);
  const lanza = async (f: () => Promise<string>) => { if (va) return; ponVa(true); const m = await f(); ponVa(false); if (m) ponMal(m); else d.current?.close(); };
  return (
    <dialog ref={d} className="preg" onClose={cierra} onCancel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} aria-labelledby={id}>
      <form noValidate onSubmit={(e) => {
        e.preventDefault();
        const f = campos.find((c) => !c.opcional && !v[c.k]?.trim());
        if (f) { document.getElementById(`${id}-${f.k}`)?.focus(); return ponMal(`Falta: ${f.t.toLowerCase()}`); }
        void lanza(() => haz(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]))));
      }}>
        <h2 id={id}>{t}</h2>{texto && <p>{texto}</p>}
        {campos.map((c, i) => <div className="campo" key={c.k}><label className="rot" htmlFor={`${id}-${c.k}`}>{c.t}</label>
          {c.tipo === 'elige' ? <select id={`${id}-${c.k}`} value={v[c.k]} onChange={(e) => pon({ ...v, [c.k]: e.target.value })}>{c.ops!.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
            : <span className={c.tipo === 'importe' ? 'unid' : 'solo'}><input id={`${id}-${c.k}`} type={c.tipo === 'fecha' ? 'date' : 'text'} inputMode={c.tipo === 'importe' || c.tipo === 'numero' ? 'decimal' : undefined} value={v[c.k]} autoFocus={!i} autoComplete="off" maxLength={c.max ?? 300} onChange={(e) => { ponMal(''); pon({ ...v, [c.k]: e.target.value }); }} />{c.tipo === 'importe' && <b>€</b>}</span>}</div>)}
        {mal && <p className="mal" role="alert">{mal}</p>}
        <div className="dos"><button type="button" className="b2" onClick={() => d.current?.close()}>Cancelar</button><button className="b1" disabled={va}>{b}</button></div>
        {otro && <button type="button" className="enlace" disabled={va} onClick={() => void lanza(otro.haz)}>{otro.b}</button>}
      </form>
    </dialog>
  );
}
/** Campo que propone mientras se escribe. Lo que se propone son botones: valen con teclado y con guantes. */
export function Sugiere<T>({ t, v, pon, busca, elige, texto, max = 5, todas }: { /** Lo que se enseña antes de escribir */ todas?: T[] | undefined; t: string; v: string; pon: (v: string) => void; busca: (v: string) => T[]; elige: (x: T) => void; texto: (x: T) => ReactNode; max?: number }) {
  const [foco, ponFoco] = useState(false), l = !foco ? [] : v.trim().length > 1 ? busca(v).slice(0, max) : v.trim() ? busca(v).slice(0, max) : (todas ?? []).slice(0, max), caja = useRef<HTMLDivElement>(null);
  return (
    <div className="sugiere" ref={caja} onFocus={() => ponFoco(true)} onBlur={(e) => { if (!caja.current?.contains(e.relatedTarget as Node)) ponFoco(false); }}>
      <Campo t={t}>{(id) => <input id={id} value={v} autoComplete="off" maxLength={160} onChange={(e) => pon(e.target.value)} />}</Campo>
      {l.length > 0 && <ul>{l.map((x, i) => <li key={i}><button type="button" onClick={() => { elige(x); ponFoco(false); }}>{texto(x)}</button></li>)}</ul>}
    </div>
  );
}
export const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Mes anterior y siguiente, con el nombre en medio. */
export const Meses = ({ mes, pon, max }: { mes: string; pon: (m: string) => void; max?: string }) => (
  <div className="meses" role="group" aria-label="Mes"><button aria-label="Mes anterior" onClick={() => pon(mesMas(mes, -1))}><Ic n="izq" /></button><b aria-live="polite">{nombreMes(mes)}</b><button aria-label="Mes siguiente" disabled={!!max && mes >= max} onClick={() => pon(mesMas(mes, 1))}><Ic n="der" /></button></div>
);

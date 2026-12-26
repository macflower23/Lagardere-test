// Lo que sale por encima de la pantalla: ficha, cajón, menú, preguntas y aviso breve.
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { leeImporte } from '../../comun/dinero.ts';
import { corto } from '../../comun/plan.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { callaToast, di, lee, paraToast, sigueToast, trabajo, useEstado } from '../nucleo.ts';
import { abreCapa, CAMPO, capas, quitaCapa, useRuta, type Capa } from '../ruta.ts';
import { Campo } from './campos.tsx';
import { aTarjeta, origen, tocables, vuelve } from './foco.ts';
import { Trozos } from './trozos.tsx';

export const QUIETO = matchMedia('(prefers-reduced-motion:reduce)');
export const mueve = (el: Element | null | undefined, k: Keyframe[], o: KeyframeAnimationOptions = {}) =>
  !el || QUIETO.matches ? null : el.animate(k, { easing: 'cubic-bezier(.3,0,.1,1)', duration: 240, ...o });
const movil = () => matchMedia('(max-width:700px)').matches;

// Escape cierra lo de encima, y el tabulador no se sale de ahí. Los <dialog> ya lo hacen solos.
addEventListener('keydown', (e) => {
  const c = capas.at(-1), x = c?.el();
  if (!c || !x || c.dialogo || (e.key !== 'Escape' && e.key !== 'Tab')) return;
  // De un menú se sale también con el tabulador.
  if (e.key === 'Escape' || x.matches('.menu')) { e.preventDefault(); return c.cierra(); }
  const l = tocables(x), a = document.activeElement, dentro = x.contains(a), p = l[0], u = l.at(-1);
  if (e.shiftKey && (!dentro || a === p || a === x)) { e.preventDefault(); u?.focus(); } else if (!e.shiftKey && (!dentro || a === u)) { e.preventDefault(); p?.focus(); }
});

let sinPreguntar = false;
/** Cierra la ventana de delante después de guardar: ahí ya no hay nada que perder. Nunca en un botón de cancelar o cerrar: ese lleva `capaCierra`. */
export const cierraHoja = () => { sinPreguntar = true; capas.findLast((c) => !c.dialogo)?.cierra(true); sinPreguntar = false; };

/** Como tocar la «x»: si hay algo escrito, pregunta antes. */
export const capaCierra = () => capas.findLast((c) => !c.dialogo)?.cierra();

/** El segundo toque de un doble clic no es para lo que acaba de salir debajo del ratón: ni elige, ni confirma, ni lo cierra. */
function useUnClic() {
  useLayoutEffect(() => {
    // Cuenta cuándo se tocó, no cuándo se atiende: en un aparato lento el segundo toque espera su turno. Con el dedo no hay cuenta de toques.
    const en = performance.now(), f = (e: MouseEvent) => { const x = e.timeStamp - en; if ((e.detail > 1 && x < 500) || (e.detail && (e as PointerEvent).pointerType === 'touch' && x < 350)) { e.preventDefault(); e.stopImmediatePropagation(); } };
    addEventListener('click', f, true);
    return () => removeEventListener('click', f, true);
  }, []);
}
/** Lo común a toda ventana: foco, teclas, «atrás» y salida con movimiento. */
function useVentana(yo: RefObject<HTMLElement | null>, velo: RefObject<HTMLElement | null> | null, cierra: () => void, sale: () => Keyframe, { sucia = false, aviso = 'Lo que has escrito se perderá.', conRuta = false, foco = true, de }: { sucia?: boolean; aviso?: string | undefined; conRuta?: boolean; foco?: boolean; /** Quien la abre, si no es quien tiene el foco */ de?: HTMLElement } = {}) {
  // Se apunta al pintarla por primera vez: después, un campo con `autoFocus` ya se lo habría quedado.
  const [antes] = useState(() => origen(de)), yendo = useRef(false), capa = useRef<Capa>(null), [pregunta, ponPregunta] = useState(false);
  const vete = (ya?: unknown) => {
    if (yendo.current) return;
    if (sucia && !sinPreguntar && ya !== true) { if (yo.current) yo.current.style.transform = ''; return ponPregunta(true); }
    yendo.current = true;
    if (capa.current) quitaCapa(capa.current);
    yo.current?.setAttribute('data-sale', '');
    vuelve(antes);
    mueve(velo?.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    const k = mueve(yo.current, [{ transform: yo.current?.style.transform || 'none' }, sale()], { duration: 200, fill: 'forwards' });
    if (k) k.onfinish = cierra; else cierra();
  };
  const ult = useRef(vete);
  ult.current = vete;
  useUnClic();
  useLayoutEffect(() => {
    const c: Capa = { el: () => yo.current, cierra: (ya) => ult.current(ya), paso: !conRuta };
    capa.current = c;
    abreCapa(c);
    if (foco && !yo.current?.contains(document.activeElement)) yo.current?.focus({ preventScroll: true });
    return () => { quitaCapa(c); yo.current?.setAttribute('data-sale', ''); vuelve(antes); };
  }, []);
  return { vete, salir: pregunta && <Pregunta t="¿Salir sin guardar?" texto={aviso} b="Salir" haz={() => vete(true)} cierra={() => ponPregunta(false)} /> };
}

/** En el móvil, la hoja se arrastra hacia abajo para cerrarla. Va en su asa y en su cabecera. */
function usaArrastre(yo: RefObject<HTMLElement | null>, vete: () => void) {
  const y0 = useRef<number | null>(null), dy = useRef(0), suelta = () => {
    if (y0.current === null) return;
    y0.current = null;
    if (dy.current > 110) return vete();
    mueve(yo.current, [{ transform: yo.current!.style.transform || 'none' }, { transform: 'none' }]);
    yo.current!.style.transform = '';
  };
  return {
    onPointerDown: (e: React.PointerEvent) => { if (movil() && !(e.target as Element).closest('button') && e.pointerType !== 'mouse') { y0.current = e.clientY; dy.current = 0; e.currentTarget.setPointerCapture(e.pointerId); } },
    onPointerMove: (e: React.PointerEvent) => { if (y0.current !== null) { dy.current = Math.max(0, e.clientY - y0.current); yo.current!.style.transform = `translateY(${dy.current}px)`; } },
    onPointerUp: suelta, onPointerCancel: suelta,
  };
}
export interface PropsHoja {
  t: string; sub?: ReactNode; cierra: () => void; children: ReactNode;
  /** Botones del pie: `b1`, `b2` y, para pasar de una a otra, `Paso` */ pie?: ReactNode;
  nombre?: string | undefined;
  /** Hay algo escrito sin guardar */ sucia?: boolean;
  /** `auto`: tan alta como lo que lleva · `ancha`: 640 */ c?: string;
  /** Lo que se queda fijo bajo la cabecera: pestañas y franja de error */ fijo?: ReactNode;
  /** Tiene dirección propia (`#/…/id`): «atrás» ya la cierra */ conRuta?: boolean;
  /** Clase de más para el cuerpo */ cuerpo?: string;
}
/** Ventana centrada; en móvil, hoja que sube desde abajo y se arrastra para cerrar. */
export function Hoja({ t, sub, cierra, children, pie, nombre, sucia = false, c = '', fijo, conRuta = false, cuerpo = '' }: PropsHoja) {
  const yo = useRef<HTMLElement>(null), velo = useRef<HTMLDivElement>(null);
  const { vete, salir } = useVentana(yo, velo, cierra, () => (movil() ? { transform: 'translateY(100%)' } : { transform: 'translateY(24px)', opacity: 0 }), { sucia, conRuta });
  const arrastra = usaArrastre(yo, vete);
  return createPortal(
    <><div className="velo" ref={velo} onClick={(e) => { if (e.target === velo.current) vete(); }}>
      <section className={`ficha ${c}`} ref={yo} role="dialog" aria-modal="true" aria-label={nombre ?? t} tabIndex={-1}>
        <div className="asa" {...arrastra} />
        <header {...arrastra}><div><h1>{t}</h1>{sub && <p>{sub}</p>}</div><button type="button" className="cierra" onClick={vete} aria-label="Cerrar"><Ic n="x" /></button></header>
        {fijo}
        <div className={`cuerpo ${cuerpo}`}>{children}</div>
        {pie && <footer>{pie}</footer>}
      </section></div>{salir}</>, document.body);
}

/** Panel a la derecha, para mirar y seguir: mis tareas, notificaciones. */
export function Cajon({ t, i, sub, falta, c = '', cierra, children, pie }: { t: string; i: Icono; /** Cuánto hay, bajo el título. Con varios datos, la lista: si no caben se parten entre uno y otro */ sub?: ReactNode | readonly ReactNode[]; /** Lo que aún no se sabe: en su renglón, siempre entero */ falta?: string; c?: string; cierra: () => void; children: ReactNode; pie?: ReactNode }) {
  const yo = useRef<HTMLElement>(null), velo = useRef<HTMLDivElement>(null), { vete } = useVentana(yo, velo, cierra, () => ({ transform: 'translateX(100%)' }));
  return createPortal(
    <div className="velo der" ref={velo} onClick={(e) => { if (e.target === velo.current) vete(); }}><section className={`cajon ${c}`} ref={yo} role="dialog" aria-modal="true" aria-label={t} tabIndex={-1}>
      <header><Tile n={i} /><div><h1>{t}</h1>{Array.isArray(sub) ? <Trozos l={sub} /> : sub && <p className="una">{sub as ReactNode}</p>}{falta && <p className="t-ambar">{falta}</p>}</div><button type="button" className="cierra" onClick={vete} aria-label="Cerrar"><Ic n="x" /></button></header>
      <div className="cuerpo">{children}</div>{pie && <footer>{pie}</footer>}</section></div>, document.body);
}

/** Pantalla completa: cámara, visor, documento o plano. `c` es su aspecto (`camara`, `camara ver`, `plena`); los hijos reciben cómo cerrarla. Con `sucia` pregunta antes, también al ir atrás. */
export function Pantalla({ t, c, cierra, sucia, aviso, children, ...otros }: { t: string; c: string; cierra: () => void; sucia?: boolean; /** Lo que se pierde al salir */ aviso?: string; children: (fuera: () => void) => ReactNode } & Omit<HTMLAttributes<HTMLDivElement>, 'children'>) {
  const yo = useRef<HTMLDivElement>(null), { vete, salir } = useVentana(yo, null, cierra, () => ({ opacity: 0 }), { ...(sucia && { sucia }), aviso });
  return createPortal(<><div className={c} role="dialog" aria-modal="true" aria-label={t} ref={yo} tabIndex={-1} {...otros}>{children(() => vete())}</div>{salir}</>, document.body);
}

export interface OpcionM { t: string; haz: () => unknown; /** Punto de color: rojo, ambar, verde, azul, viola o gris */ k?: string; i?: Icono; /** La que está puesta */ on?: boolean; no?: boolean; /** Cuántos hay; en rojo si urgen */ n?: number; urge?: boolean; /** Segunda línea */ s?: string }
/** Menú pequeño pegado al botón que lo abre; en móvil, hoja desde abajo. `junto` es ese botón. */
export function Menu({ t, l, junto, cierra, globo }: { t: string; l: OpcionM[]; junto: HTMLElement; cierra: () => void; /** También en el móvil, pegado a su botón */ globo?: boolean }) {
  const yo = useRef<HTMLDivElement>(null), velo = useRef<HTMLDivElement>(null), lista = useRef<HTMLDivElement>(null), { vete } = useVentana(yo, velo, cierra, () => (movil() && !globo ? { transform: 'translateY(100%)' } : { opacity: 0 }), { foco: false, de: junto }), arrastra = usaArrastre(yo, vete);
  const marca = l.some((x) => x.on !== undefined);
  useLayoutEffect(() => {
    const x = yo.current!, b = junto.getBoundingClientRect();
    if (!movil() || globo) {
      // Nunca tapa su botón: debajo, encima o a su lado; y si es tan ancho que a los lados no hay sitio, donde quepa más, y se desplaza.
      const alto = x.offsetHeight, ancho = x.offsetWidth, sub = b.top - 14, baj = innerHeight - b.bottom - 14, cabe = alto <= Math.max(sub, baj), izq = b.left - ancho - 6, der = b.right + 6, lado = cabe ? null : izq >= 8 ? izq : der + ancho <= innerWidth - 8 ? der : null, h = lado === null ? Math.min(alto, Math.max(sub, baj)) : alto;
      if (h < alto) x.style.maxHeight = `${h}px`;
      x.style.left = `${lado ?? Math.max(8, Math.min(b.right - ancho, innerWidth - ancho - 8))}px`;
      x.style.top = `${lado !== null ? Math.max(8, Math.min(b.top, innerHeight - alto - 8)) : baj >= h ? b.bottom + 6 : b.top - h - 6}px`;
    }
    const l = lista.current!;
    (l.querySelector<HTMLElement>('[aria-checked=true]') ?? l.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
    junto.setAttribute('aria-expanded', 'true');
    const fuera = () => { if (!movil() || globo) vete(); };
    addEventListener('resize', fuera);
    return () => { junto.setAttribute('aria-expanded', 'false'); removeEventListener('resize', fuera); };
  }, []);
  return createPortal(
    <><div className={`velo claro${globo ? ' nada' : ''}`} ref={velo} onClick={vete} /><div className={`menu${globo ? ' cae' : ''}`} ref={yo}><div className="asa" {...arrastra} /><header {...arrastra}><b>{t}</b><button type="button" className="cierra" onClick={vete} aria-label="Cerrar"><Ic n="x" /></button></header>
      <div role="menu" aria-label={t} ref={lista} onKeyDown={porBotones}>{l.map((x) => <button type="button" key={x.t} role={marca ? 'menuitemradio' : 'menuitem'} aria-checked={marca ? !!x.on : undefined} disabled={x.no} tabIndex={-1} className={x.k ? `k-${x.k}` : ''} onClick={() => { vete(true); x.haz(); }}>{x.k ? <i /> : x.i && <Ic n={x.i} />}<span>{x.t}{x.s && <small>{x.s}</small>}</span>{!!x.n && <b className={`cuantos${x.urge ? ' rojo' : ''}`}>{x.n > 99 ? '99+' : x.n}</b>}{x.on && <span className="t-verde fl"><Ic n="ok" /></span>}</button>)}</div></div></>, document.body);
}

/** Flechas, Inicio y Fin entre los botones de una caja. */
export function porBotones(e: React.KeyboardEvent<HTMLElement>) {
  // Lo que no se puede elegir se salta, y en un campo de dentro las flechas son del campo.
  if (!(e.target instanceof HTMLElement) || e.target.matches('input')) return;
  const b = [...e.currentTarget.querySelectorAll<HTMLElement>('button[role]:not(:disabled,[aria-disabled=true])')], i = b.indexOf(document.activeElement as HTMLElement), mas = (i + 1) % b.length, menos = (Math.max(i, 0) - 1 + b.length) % b.length, n = { ArrowDown: mas, ArrowRight: mas, ArrowUp: menos, ArrowLeft: menos, Home: 0, End: b.length - 1 }[e.key];
  if (n === undefined) return;
  e.preventDefault(); b[n]?.focus();
}
/** Opciones y una elegida, cada una con `role="radio"`: una sola parada de tabulador, en la elegida, y flechas, Inicio y Fin. Moverse no elige: eso es Intro o Espacio. */
export function Radios({ nombre, c = '', children }: { nombre: string; c?: string; children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null), para = () => {
    const l = [...(caja.current?.querySelectorAll<HTMLElement>('[role=radio]') ?? [])], en = l.find((x) => x === document.activeElement) ?? l.find((x) => x.getAttribute('aria-checked') === 'true') ?? l.find((x) => x.getAttribute('aria-disabled') !== 'true');
    for (const x of l) x.tabIndex = x === en ? 0 : -1;
  };
  useLayoutEffect(para);
  return <div className={`filas ${c}`} role="radiogroup" aria-label={nombre} ref={caja} onKeyDown={porBotones} onFocus={para} onBlur={para}>{children}</div>;
}

/* ---------- Preguntas breves ---------- */
/** Pregunta en medio de la pantalla: icono, título, una frase, campos y botones. */
export function Dialogo({ t, texto, i = 'info', c = 'ambar', cierra, children, manda, pila, sucia = false }: { t: string; /** Hay algo escrito: «atrás» y Escape preguntan antes */ sucia?: boolean; texto?: ReactNode; i?: Icono; c?: string; cierra: () => void; /** Al pulsar el botón principal o Intro */ manda?: (fuera: () => void) => unknown; /** Campos, y al final un `<footer>`. `cancela` es como Escape: si hay algo escrito, pregunta antes */ children: (fuera: () => void, cancela: () => void) => { cuerpo?: ReactNode; pie: ReactNode }; pila?: boolean }) {
  const d = useRef<HTMLDialogElement>(null), id = useId(), capa = useRef<Capa>(null), [antes] = useState(() => origen()), [pide, ponPide] = useState(false), con = useRef(sucia);
  con.current = sucia;
  useUnClic();
  // Primero deja el historial como estaba: lo que venga después puede ir a otra pantalla.
  const fuera = () => { if (capa.current) quitaCapa(capa.current); d.current?.close(); }, x = children(fuera, () => capa.current?.cierra());
  useLayoutEffect(() => {
    const c: Capa = { el: () => d.current, cierra: (ya) => (con.current && !ya ? ponPide(true) : fuera()), paso: true, dialogo: true };
    capa.current = c;
    abreCapa(c);
    d.current?.showModal();
    return () => { quitaCapa(c); vuelve(antes); };
  }, []);
  const dentro = <><div className="cuerpo"><span className={`cuad red p-${c}`}><Ic n={i} /></span><h1 id={id}>{t}</h1>{texto && <p>{texto}</p>}{x.cuerpo}</div><footer className={pila ? 'pila-b' : ''}>{x.pie}</footer></>;
  return createPortal(
    <><dialog ref={d} className="ficha auto" onClose={cierra} onCancel={(e) => { e.stopPropagation(); if (e.target !== d.current) return; e.preventDefault(); capa.current?.cierra(); }} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} aria-labelledby={id}><div className="asa" />
      {manda ? <form noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); void manda(fuera); }}>{dentro}</form> : <div className="todo">{dentro}</div>}</dialog>{pide && <Pregunta t="¿Salir sin guardar?" texto="Lo que has escrito se perderá." b="Salir" haz={fuera} cierra={() => ponPide(false)} />}</>, document.body);
}
const DE: [RegExp, Icono, string][] = [[/quitar|borrar|baja|descartar|rechazar|retirar|salir/i, 'alerta', 'rojo'], [/reabrir|abrir/i, 'volver', 'azul'], [/material/i, 'caja', 'ambar']];
const aspecto = (t: string): [Icono, string] => { const x = DE.find(([r]) => r.test(t)); return x ? [x[1], x[2]] : ['alerta', 'ambar']; };
/** Una pregunta con motivo o sin él. El botón de la derecha dice lo que hace. */
export function Pregunta({ t, texto, b, motivo, haz, cierra, largo }: { t: string; texto?: string; b: string; /** Rótulo del motivo; si está, hace falta escribirlo */ motivo?: string; haz: (motivo: string) => unknown; cierra: () => void; largo?: boolean }) {
  const [v, pon] = useState(''), [mal, ponMal] = useState(''), [i, c] = aspecto(t), id = useId();
  const at = { value: v, onChange: (e: { target: { value: string } }) => { ponMal(''); pon(e.target.value); }, autoFocus: true, autoComplete: 'off', maxLength: 300, 'aria-invalid': !!mal };
  return (
    <Dialogo t={t} {...(texto && { texto })} i={i} c={c} cierra={cierra} sucia={!!motivo && !!v.trim()} manda={(fuera) => { if (motivo && !v.trim()) { document.getElementById(id)?.focus(); return ponMal('Escríbelo para continuar'); } fuera(); haz(v.trim()); }}>{(_, cancela) => ({
      cuerpo: motivo && <Campo t={motivo} mal={mal} id={id}>{(id) => (largo ? <textarea id={id} {...at} /> : <input id={id} {...at} />)}</Campo>,
      pie: <><button type="button" className="b2" onClick={cancela}>Cancelar</button><button className="b1">{b}</button></>,
    })}</Dialogo>
  );
}
/** Dos o más salidas, sin que ninguna sea la de cancelar. */
export const Elegir = ({ t, texto, ops, cierra }: { t: string; texto?: string; ops: [string, () => unknown][]; cierra: () => void }) => (
  <Dialogo t={t} {...(texto && { texto })} cierra={cierra} pila>{(fuera) => ({ pie: <>{ops.map(([n, haz], i) => <button type="button" key={n} className={i ? 'b2' : 'b1'} onClick={() => { fuera(); haz(); }}>{n}</button>)}<button type="button" className="enl" onClick={fuera}>Cancelar</button></> })}</Dialogo>
);

/* ---------- Ventana con varios campos ---------- */
export interface CampoF { k: string; t: string; tipo?: 'texto' | 'fecha' | 'importe' | 'numero' | 'elige'; v?: string; ops?: (readonly [string, string])[]; opcional?: boolean; max?: number }
/** Lo que va mal: un mensaje, o `[campo, mensaje]` si es de un campo. Vacío, nada. */
export type MalF = string | readonly [string, string];
export const MALIMP = 'Escribe el importe así: 1234,50';
/** `haz` devuelve lo que va mal: la ventana sigue abierta con lo escrito. Que un importe sea un número ya se mira aquí. */
export function Formulario({ t, texto, b, campos, haz, cierra, otro, i = 'lapiz' }: { t: string; texto?: string; b: string; campos: CampoF[]; haz: (v: Record<string, string>) => Promise<MalF>; cierra: () => void; otro?: { b: string; haz: () => Promise<MalF> }; i?: Icono }) {
  const [v, pon] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.k, c.v ?? '']))), [mal, ponMal] = useState<readonly [string, string]>(['', '']), [va, ponVa] = useState(false), id = useId();
  // El fallo sale en su campo, y se queda ahí para corregirlo.
  const falla = (k: string, m: string) => { ponMal([k, m]); if (k) document.getElementById(`${id}-${k}`)?.focus(); };
  const lanza = async (f: () => Promise<MalF>, fuera: () => void) => { if (va) return; ponVa(true); const m = await f(); ponVa(false); if (!m) fuera(); else if (typeof m === 'string') falla('', m); else falla(...m); };
  return (
    <Dialogo t={t} {...(texto && { texto })} i={i} c="verde" cierra={cierra} sucia={campos.some((c) => (v[c.k] ?? '') !== (c.v ?? ''))} pila={!!otro} manda={(fuera) => {
      for (const c of campos) { const x = v[c.k]?.trim(), m = !x ? !c.opcional && 'Hace falta rellenarlo' : c.tipo === 'importe' && leeImporte(x) === null && MALIMP; if (m) return falla(c.k, m); }
      void lanza(() => haz(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]))), fuera);
    }}>{(fuera, cancela) => ({
      cuerpo: <>{campos.map((c, n) => <Campo key={c.k} t={c.t} id={`${id}-${c.k}`} mal={mal[0] === c.k ? mal[1] : ''}>{(k) => { const at = { id: k, value: v[c.k], 'aria-invalid': mal[0] === c.k }, cambia = (x: string) => { ponMal(['', '']); pon({ ...v, [c.k]: x }); };
        return c.tipo === 'elige' ? <select {...at} onChange={(e) => cambia(e.target.value)}>{c.ops!.map(([o, x]) => <option key={o} value={o}>{x}</option>)}</select>
          : <span className={c.tipo === 'importe' ? 'unid' : 'solo'}><input {...at} type={c.tipo === 'fecha' ? 'date' : 'text'} inputMode={c.tipo === 'importe' || c.tipo === 'numero' ? 'decimal' : undefined} autoFocus={!n} autoComplete="off" maxLength={c.max ?? 300} onChange={(e) => cambia(e.target.value)} />{c.tipo === 'importe' && <b>€</b>}</span>; }}</Campo>)}
        {!mal[0] && mal[1] && <p className="nota i c p-rojo" role="alert"><Ic n="alerta" />{mal[1]}</p>}</>,
      pie: otro ? <><button className="b1" aria-busy={va}>{b}</button><button type="button" className="b2" aria-busy={va} onClick={() => void lanza(otro.haz, fuera)}>{otro.b}</button><button type="button" className="enl" onClick={cancela}>Cancelar</button></>
        : <><button type="button" className="b2" onClick={cancela}>Cancelar</button><button className="b1" aria-busy={va}>{b}</button></>,
    })}</Dialogo>
  );
}

/** Aviso breve abajo, con una acción como mucho. Se lanza con `di()` de nucleo.ts. Solo se para con el ratón si hay algo que pulsar; el que solo informa deja pasar los toques a lo de debajo. */
export function Avisito() {
  const t = useEstado().toast, a = t?.accion, deshacer = a?.nombre === 'Deshacer';
  // Al deshacer se dice, con lo que se ha deshecho: si no, el aviso se va y no se sabe si ha funcionado. Si falla, manda su aviso.
  const haz = (tecla: boolean) => {
    const x = a?.id && trabajo(a.id);
    callaToast();
    a!.haz();
    if (deshacer && !lee().toast) di(a!.que ? `Deshecho: ${a!.que}` : x ? `Deshecho: ${x.modulo === 'vegetacion' || x.modulo === 'limpieza' ? corto(x) : (x.numero ?? x.titulo)}` : 'Deshecho', 'volver');
    if (tecla && a!.id) aTarjeta(a!.id);
  };
  // En el campo, al abrir la ficha de otro trabajo el aviso del anterior taparía lo que hay que rellenar, con «Deshacer» debajo del dedo.
  const r = useRuta(), nace = useRef<[number, string]>([0, '']);
  if (nace.current[0] !== t?.id) nace.current = [t?.id ?? 0, r[1] ?? ''];
  useEffect(() => { if (deshacer && r[1] && r[1] !== nace.current[1] && r[1] !== a!.id && CAMPO.includes(r[0] || 'hoy')) callaToast(); }, [r[1]]);
  // Seis segundos no dan para llegar con el tabulador: Ctrl Z hace lo mismo desde cualquier sitio. En un campo sigue siendo lo suyo.
  useEffect(() => {
    if (!deshacer) return;
    const f = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || (e.target as Element).closest?.('input:not([type=date]),textarea,select')) return; e.preventDefault(); haz(true); };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [t?.id]);
  const para = a && { onPointerEnter: paraToast, onPointerLeave: sigueToast, onFocus: paraToast, onBlur: sigueToast };
  return <div role="status">{t && <div className={`toast${a ? '' : ' solo-dice'}`} key={t.id} {...para}><Ic n={t.icono} /><span>{t.texto}</span>{t.accion && <button type="button" {...(deshacer && { 'aria-keyshortcuts': 'Control+Z', title: 'Ctrl Z' })} onClick={(e) => haz(!e.detail)}>{t.accion.nombre}</button>}</div>}</div>;
}

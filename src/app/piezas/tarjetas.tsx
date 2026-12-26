// Tarjetas: la actuación, la línea de importe y el trabajo del técnico. Aquí solo se pintan: qué dicen lo decide cada pantalla.
import type { ReactNode } from 'react';
import { Ic, type Icono } from '../iconos.tsx';

/** Pastilla de estado: texto con punto o con icono. Nunca solo color. */
export const Pil = ({ c, i, children }: { c: string; i?: Icono; children: ReactNode }) => <span className={`pil p-${c}`}>{i ? <Ic n={i} /> : <i />}{children}</span>;
export const Chip = ({ i, children }: { i: Icono; children: ReactNode }) => <span className="chip"><Ic n={i} /><span className="una">{children}</span></span>;
/** Etiqueta: `max` naranja, `obra` verde, `quien` técnico, `sin` ámbar, `az` azul, `gr` gris. */
export const Et = ({ c, i, children }: { c: 'max' | 'obra' | 'quien' | 'sin' | 'az' | 'gr'; i?: Icono; children: ReactNode }) => <span className={`et ${c}`}>{i && <Ic n={i} />}{i ? <span className="una">{children}</span> : children}</span>;
/** De quién es, o «Sin técnico» en ámbar. */
export const Quien = ({ children }: { children: string }) => (children ? <Et c="quien" i="persona">{children}</Et> : <Et c="sin" i="persona">Sin técnico</Et>);
/** Iniciales de una persona. `yo` es la cuenta propia; `sin`, nadie. */
export const iniciales = (n: string) => n.split(' ').filter((x) => /^\p{L}/u.test(x) && !/^(de|del|la|las|los|el|y|do|da)$/i.test(x)).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('') || '?';
export const Ava = ({ n, c = '' }: { n: string; c?: string }) => <span className={`ava ${c}`} aria-hidden="true">{iniciales(n)}</span>;
/** Importe, o lo que falta para tenerlo. */
export const Eur = ({ v, no = 'Sin importe' }: { v: string | null; no?: string }) => (v === null ? <span className="eur no"><Ic n="alerta" />{no}</span> : <span className="eur">{v}</span>);

export interface PropsAct {
  /** Número. Es el botón de verdad; su zona cubre la tarjeta */ n: string; abre: () => void; k: string; /** `data-k`, para el foco y las pruebas */ id?: string;
  est: { t: string; c: string; /** Abre el menú de estado. Sin él, la pastilla no se toca */ menu?: ((b: HTMLElement) => void) | undefined };
  /** Etiquetas del segundo renglón */ ets: ReactNode; t: string; /** Uno o dos: `<Chip>` */ chips: ReactNode; cat: string;
  /** Fotos, mensajes…: icono, cuántos y qué son */ cont: readonly (readonly [Icono, number, string])[]; fecha: string; /** Va tarde: la fecha sale en rojo con icono */ mal?: boolean;
  /** En el Kanban: subir y bajar de grupo, o un solo botón con el paso siguiente */
  kan?: { sube?: Flecha | null; baja?: Flecha | null } | { paso: string; i: Icono; haz: () => void } | 'fija';
}
export interface Flecha { a: string; haz: () => void }
/** Tarjeta de actuación: cinco renglones, siempre el mismo alto. */
export function Act({ n, abre, k, id, est, ets, t, chips, cat, cont, fecha, mal, kan }: PropsAct) {
  const f = kan && kan !== 'fija' ? kan : null, di = (x: Flecha | null | undefined, no: string) => (!x ? no : x.a === 'Completado' ? `Completar ${n}` : `Pasar a ${x.a}: ${n}`);
  return (
    <article className={`act k-${k}${f ? ' kan' : ''}${f && 'paso' in f ? ' con-paso' : ''}`} data-k={id}>
      <div><button type="button" className="num" aria-label={`${n}, ${t}`} onClick={abre}>{n}</button>{!kan && (est.menu ? <button type="button" className={`pil est p-${est.c}`} aria-haspopup="menu" aria-expanded="false" aria-label={`Cambiar estado: ${est.t}, ${n}`} onClick={(e) => est.menu!(e.currentTarget)}><i /><span className="una">{est.t}</span><Ic n="abajo" /></button> : <Pil c={est.c}>{est.t}</Pil>)}</div>
      <div>{ets}</div><h3 title={t}>{t}</h3><div>{chips}</div>
      <div>{cat ? <span className="cat"><span className="una">{cat}</span></span> : <span />}<span className="cont">{cont.map(([i, x, que]) => <span key={que} className={x ? '' : 'cero'} title={`${x} ${que}`}><Ic n={i} /><span aria-label={`${x} ${que}`}>{x}</span></span>)}<time className={mal ? 't-rojo' : ''}>{mal && <Ic n="alerta" />}{fecha}</time></span></div>
      {f && ('paso' in f ? <div className="flecha"><button type="button" className="sig" aria-label={`${f.paso} ${n}`} onClick={f.haz}><Ic n={f.i} />{f.paso}</button></div>
        : <div className="flecha"><button type="button" aria-label={di(f.sube, 'No hay fase anterior')} disabled={!f.sube} onClick={() => f.sube?.haz()}><Ic n="sube" /></button><button type="button" aria-label={di(f.baja, 'No hay fase siguiente')} disabled={!f.baja} onClick={() => f.baja?.haz()}><Ic n="baja" /></button></div>)}
    </article>
  );
}
/** Presupuesto, cobro, albarán o zona: datos a la izquierda; a la derecha, `eur` y un solo botón con el paso siguiente. */
export const Fact = ({ n, abre, k, id, arriba, t, chips, eur, b }: { n: string; /** Sin él, la tarjeta no se abre */ abre?: () => void; k: string; id?: string; /** Lo que va al lado del número: `<Pil>` o `<Et>` */ arriba: ReactNode; t: string; chips: ReactNode; /** `<Eur>` o una frase */ eur: ReactNode; b?: ReactNode }) => (
  <article className={`fact k-${k}`} data-k={id}><div>{abre ? <button type="button" className="num" aria-label={`${n}, ${t}`} onClick={abre}>{n}</button> : <span className="num">{n}</span>}{arriba}</div><h3 title={t}>{t}</h3><div>{chips}</div><div className="imp">{eur}{b ?? <span />}</div></article>
);
/** Trabajo del técnico: 168 de alto y la cámara, siempre en su sitio. `nota`: lo que hay que leer sin abrirla, debajo del lugar. */
export const Tar = ({ n, abre, id, k, est, ei, max, t, i = 'lugar', lugar, nota, cat, hora, mal, cam }: { n: string; abre: () => void; id?: string; k: string; est: string; ei?: Icono | undefined; /** «MÁXIMO», «EXTRA» */ max?: string; t: string; i?: Icono; lugar: string; nota?: ReactNode; /** Vacía, no se pinta */ cat: string; hora: string; mal?: boolean; /** Qué hace el botón: foto, abrir, o nada porque ya está hecho */ cam: { foto: () => void } | 'abre' | 'ver' | 'hecho' | 'no' }) => (
  <article className={`tar k-${k}${nota ? ' con-nota' : ''}`} data-k={id}><div><button type="button" className="num" aria-label={`${n}, ${t}`} onClick={abre}>{n}</button>{max && <Et c="max">{max}</Et>}<Pil c={k} {...(ei && { i: ei })}>{est}</Pil></div>
    <h3 className="dosl" title={t}>{t}</h3><div className="lug"><Chip i={i}>{lugar}</Chip></div>{nota}
    {typeof cam === 'object' ? <button type="button" className="cam" aria-label={`Hacer foto: ${t}`} onClick={cam.foto}><Ic n="foto" /></button> : cam === 'hecho' || cam === 'no' ? <span className="cam h"><Ic n={cam === 'no' ? 'x' : 'ok'} /></span> : <button type="button" className="cam ab" aria-label={`${cam === 'ver' ? 'Abrir' : 'Rellenar'}: ${t}`} onClick={abre}><Ic n="der" /></button>}
    <div>{cat && <span className="cat"><span className="una">{cat}</span></span>}<time className={mal ? 't-rojo' : ''}>{hora}</time></div></article>
);

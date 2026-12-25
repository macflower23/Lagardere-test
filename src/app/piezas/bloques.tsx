// Lo que llena una pantalla o una ficha: apartados, datos, pasos y los estados de carga, vacío y error.
import type { ReactNode } from 'react';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { useEstado, vuelveACargar } from '../nucleo.ts';
import { horaDe } from '../../comun/fechas.ts';

/** Apartado: insignia, título, cuenta y raya de marca. `c="suelto"` no mete lo de dentro en un panel; `filas`, solo datos. */
export const Apt = ({ i, t, c = '', children, n, b }: { i: Icono; t: string; c?: string; children?: ReactNode; n?: ReactNode; /** Botón a la derecha del título */ b?: ReactNode }) => (
  <section className="apt" aria-label={t}><div className="ap"><Tile n={i} /><h2>{t}</h2>{n !== undefined && n !== '' && (typeof n === 'object' ? n : <b>{n}</b>)}{b}</div>{children !== undefined && (/suelto|filas/.test(c) ? children : <div className={`panel ${c}`}>{children}</div>)}</section>
);
/** Rótulo a la izquierda y valor a la derecha. Lo que sea falso no sale. */
export const Datos = ({ l, c = '' }: { l: ([ReactNode, ReactNode] | false | '' | undefined | null)[]; c?: string }) => <dl className={`panel dl ${c}`}>{l.map((f, i) => f && <div key={i}><dt>{f[0]}</dt><dd>{f[1]}</dd></div>)}</dl>;
/** Un paso: hecho o por hacer, una línea debajo y su botón. Van dentro de `<ul className="panel pasos">`. */
export const PasoL = ({ ok, i, t, s, children }: { ok: boolean; i?: Icono; t: ReactNode; s?: ReactNode; children?: ReactNode }) => <li><span className={ok ? 't-verde' : 't-mut'}><Ic n={i ?? (ok ? 'ok' : 'hora')} /></span><span><b>{t}</b>{s && <small>{s}</small>}</span>{children}</li>;

/* ---------- Estados de pantalla ---------- */
/** Nada que enseñar. `mal`: ha fallado. */
export const Vacio = ({ i, t, children, b, haz, mal, c = 'b2' }: { i: Icono; t: string; children: ReactNode; b?: string; haz?: () => void; mal?: boolean; c?: 'b1' | 'b2' }) => (
  <section className={`caja vac${mal ? ' mal' : ''}`} role={mal ? 'alert' : undefined}><Tile n={i} /><h2>{t}</h2><p>{children}</p>{b && <button type="button" className={c} onClick={haz}>{b}</button>}</section>
);
/** Con filtros o palabra puestos y sin resultado. */
export const NoCoincide = ({ quita, uno = 'Ninguna' }: { quita: () => void; uno?: 'Ninguna' | 'Ninguno' }) => <Vacio i="buscar" t={`${uno} coincide`} b="Quitar filtros" haz={quita}>Prueba con otra palabra o quita los filtros puestos.</Vacio>;
/** Sin datos por un fallo. No se pinta ningún cero. */
export const Fallida = ({ t = 'No se han podido cargar', children = 'Comprueba la conexión. No significa que no haya ninguna.' }: { t?: string; children?: ReactNode }) => <Vacio mal i="alerta" t={t} b="Reintentar" haz={vuelveACargar}>{children}</Vacio>;
/** Con datos guardados: se ven, y arriba se dice que pueden no estar al día. */
export function Atrasada() {
  const s = useEstado();
  return s.enLinea ? <div className="sinred" role="status"><Ic n="sinred" /><span>Lo que ves puede no estar al día</span><button type="button" className="enl" onClick={vuelveACargar}>Actualizar</button></div>
    : <p className="sinred" role="status"><Ic n="sinred" /><span>Sin conexión. {s.visto ? `Guardado a las ${horaDe(s.visto)}` : 'Puede no estar al día'}</span></p>;
}
/** Huecos con la forma y el alto de verdad. Salen a los 200 ms: si llega antes, no parpadea. */
export const Hueco = ({ altos, c = '' }: { altos: readonly number[]; c?: string }) => <div className={`esq aparece ${c}`} role="status" aria-busy="true" aria-label="Cargando">{altos.map((h, i) => <div key={i} className="hue" style={{ height: h }} />)}</div>;
export const HuecoPc = () => <Hueco altos={[192, 64, 68, 194, 194, 194]} />;
export const HuecoMovil = () => <Hueco altos={[64, 82, 168, 168, 168, 168]} />;
export const Nadie = ({ children }: { children: ReactNode }) => <p className="nada">{children}</p>;

// Lo que se rellena: campos, sugerencias, interruptores y opciones.
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Ic } from '../iconos.tsx';

/** Rótulo, control y, debajo, la ayuda o el motivo por el que no vale. Dentro va un input, textarea o select con ese `id`. */
export function Campo({ t, children, ayuda, mal, id: fijo }: { t: string; children: (id: string) => ReactNode; ayuda?: ReactNode; /** Qué falla. Vacío, nada */ mal?: string | undefined; id?: string }) {
  const suyo = useId(), id = fijo ?? suyo, debajo = `${id}-a`, hay = !!(mal || ayuda), pide = t.endsWith('*');
  // El control lo pone cada pantalla: aquí se une a lo que lleva debajo, para que el lector de pantalla lo diga con él.
  useLayoutEffect(() => { const x = document.getElementById(id); if (hay) x?.setAttribute('aria-describedby', debajo); else x?.removeAttribute('aria-describedby'); if (pide) x?.setAttribute('aria-required', 'true'); });
  return <div className="campo-f"><label className="rot" htmlFor={id}>{t}</label>{children(id)}{mal ? <p className="falla" id={debajo} role="alert"><Ic n="alerta" />{mal}</p> : ayuda && <small id={debajo}>{ayuda}</small>}</div>;
}
/** Campo que propone mientras se escribe. Lo que se propone son botones: valen con teclado y con guantes. Al abrirse se ve la lista entera, y Escape cierra la lista y no la ventana. */
export function Sugiere<T>({ t, v, pon, busca, elige, texto, max = 5, todas, mal, ayuda, otros, lista }: { /** Se nota que hay una lista donde elegir */ lista?: boolean; /** Lo que se enseña antes de escribir */ todas?: T[] | undefined; t: string; v: string; pon: (v: string) => void; busca: (v: string) => T[]; elige: (x: T) => void; texto: (x: T) => ReactNode; max?: number; mal?: string; ayuda?: string | undefined; otros?: React.InputHTMLAttributes<HTMLInputElement> }) {
  const [foco, ponFoco] = useState(false), l = !foco ? [] : (v.trim() ? busca(v) : (todas ?? [])).slice(0, max), caja = useRef<HTMLDivElement>(null);
  return (
    <div className={`sugiere${lista ? ' con-l' : ''}`} ref={caja} onFocus={() => { ponFoco(true); setTimeout(() => caja.current?.querySelector('ul')?.scrollIntoView({ block: 'nearest' })); }} onKeyDown={(e) => { if (e.key === 'Escape' && l.length) { e.stopPropagation(); e.preventDefault(); ponFoco(false); } }} onBlur={(e) => { if (!caja.current?.contains(e.relatedTarget as Node)) ponFoco(false); }}>
      <Campo t={t} mal={mal} ayuda={ayuda}>{(id) => <input id={id} autoComplete="off" maxLength={160} aria-invalid={!!mal} {...otros} value={v} onChange={(e) => { ponFoco(true); pon(e.target.value); }} />}</Campo>
      {l.length > 0 && <ul>{l.map((x, i) => <li key={i}><button type="button" onClick={() => { elige(x); ponFoco(false); }}>{texto(x)}</button></li>)}</ul>}
    </div>
  );
}
/** Marca cuadrada, o redonda (`r`) si solo se elige una. */
export const Marcada = ({ on, r }: { on: boolean; r?: boolean }) => <span className={`marca-c${on ? ' on' : ''}${r ? ' r' : ''}`} aria-hidden="true">{on && <Ic n="ok" />}</span>;
/** Sí o no, en una fila entera: formularios y filtros. */
export const Casilla = ({ t, s, on, pon, no }: { t: string; s?: string; on: boolean; pon: (v: boolean) => void; no?: boolean }) => (
  <button type="button" className="opt conm" role="switch" aria-checked={on} disabled={no} onClick={() => pon(!on)}><span><b>{t}</b>{s && <small>{s}</small>}</span><Marcada on={on} /></button>
);
/** Interruptor suelto, para las filas de Configuración (`Ajuste`). */
export const Interruptor = ({ t, on, pon, no }: { t: string; on: boolean; pon: (v: boolean) => void; no?: boolean }) => <button type="button" className="inter" role="switch" aria-label={t} aria-checked={on} disabled={no} onClick={() => pon(!on)} />;
/** Fila de Configuración: qué es, una frase y su control a la derecha. */
export const Ajuste = ({ t, s, children }: { t: ReactNode; s?: ReactNode; children?: ReactNode }) => <div className="aju"><span><b>{t}</b>{s && <small>{s}</small>}</span>{children}</div>;

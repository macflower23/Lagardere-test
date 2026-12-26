// Lo que se rellena: campos, sugerencias, interruptores y opciones.
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Ic } from '../iconos.tsx';
import { capas } from '../ruta.ts';

/** Rótulo, control y, debajo, la ayuda o el motivo por el que no vale. Dentro va un input, textarea o select con ese `id`. */
export function Campo({ t, children, ayuda, mal, id: fijo }: { t: string; children: (id: string) => ReactNode; ayuda?: ReactNode; /** Qué falla. Vacío, nada */ mal?: string | undefined; id?: string }) {
  const suyo = useId(), id = fijo ?? suyo, debajo = `${id}-a`, hay = !!(mal || ayuda), pide = t.endsWith('*');
  // El control lo pone cada pantalla: aquí se une a lo que lleva debajo, para que el lector de pantalla lo diga con él.
  useLayoutEffect(() => { const x = document.getElementById(id); if (hay) x?.setAttribute('aria-describedby', debajo); else x?.removeAttribute('aria-describedby'); if (pide) x?.setAttribute('aria-required', 'true'); });
  return <div className="campo-f"><label className="rot" htmlFor={id}>{t}</label>{children(id)}{mal ? <p className="falla" id={debajo} role="alert"><Ic n="alerta" />{mal}</p> : ayuda && <small id={debajo}>{ayuda}</small>}</div>;
}
/** Tras decir qué campo está mal: el cursor va al primero y se trae a la vista, en la ventana de delante. */
export const aLoMal = () => setTimeout(() => { const x = capas.at(-1)?.el()?.querySelector<HTMLElement>('[aria-invalid=true]'); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); });
/** Campo que propone mientras se escribe. Lo que se propone son botones: valen con teclado y con guantes. Al abrirse se ve la lista entera, y Escape cierra la lista y no la ventana. */
export function Sugiere<T>({ t, v, pon, busca, elige, texto, max = 5, todas, mal, ayuda, otros, lista }: { /** Se nota que hay una lista donde elegir */ lista?: boolean; /** Lo que se enseña antes de escribir */ todas?: T[] | undefined; t: string; v: string; pon: (v: string) => void; busca: (v: string) => T[]; elige: (x: T) => void; texto: (x: T) => ReactNode; max?: number; mal?: string; ayuda?: string | undefined; otros?: React.InputHTMLAttributes<HTMLInputElement> }) {
  const [foco, ponFoco] = useState<false | 'busca' | 'todas'>(false), [en, ponEn] = useState(-1), da = foco && v.trim() ? busca(v) : [], l = !foco ? [] : (v.trim() && (da.length || foco === 'busca') ? da : (todas ?? [])).slice(0, max), caja = useRef<HTMLDivElement>(null), de = useId(), abre = (e?: unknown) => { ponFoco(e ? 'busca' : 'todas'); setTimeout(() => caja.current?.querySelector('ul')?.scrollIntoView({ block: 'nearest' })); }, cierra = () => { ponFoco(false); ponEn(-1); }, pone = (x: T) => { elige(x); cierra(); };
  // El foco no sale del campo: las flechas marcan una propuesta (o enseñan todas, si lo escrito ya es una), Intro la pone y Escape cierra la lista, no la ventana.
  const teclas = (e: React.KeyboardEvent) => {
    const para = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.key === 'Escape' && l.length) { para(); cierra(); } else if (e.key === 'Enter' && l[en]) { para(); pone(l[en]); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey) {
      para();
      if (!l.length) return abre();
      const n = e.key === 'ArrowDown' ? (en + 1) % l.length : (en <= 0 ? l.length : en) - 1;
      ponEn(n); caja.current?.querySelectorAll('li')[n]?.scrollIntoView({ block: 'nearest' });
    }
  };
  return (
    <div className={`sugiere${lista ? ' con-l' : ''}`} ref={caja} onFocus={abre} onClick={(e) => { if (e.target instanceof HTMLInputElement) abre(e); }} onKeyDown={teclas} onBlur={(e) => { if (!caja.current?.contains(e.relatedTarget as Node)) cierra(); }}>
      <Campo t={t} mal={mal} ayuda={ayuda}>{(id) => <input id={id} autoComplete="off" maxLength={160} aria-invalid={!!mal} {...otros} role="combobox" aria-autocomplete="list" aria-expanded={l.length > 0} aria-controls={`${de}-l`} aria-activedescendant={l[en] ? `${de}-${en}` : undefined} value={v} onChange={(e) => { ponFoco('busca'); ponEn(-1); pon(e.target.value); }} />}</Campo>
      {l.length > 0 && <ul id={`${de}-l`} role="listbox" aria-label={t}>{l.map((x, i) => <li key={i} role="presentation"><button type="button" role="option" id={`${de}-${i}`} aria-selected={i === en} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => pone(x)}>{texto(x)}</button></li>)}</ul>}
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

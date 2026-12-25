// Los mensajes de una actuación. Con @ se avisa a alguien.
import { useEffect, useId, useRef, useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { comentariosDe } from '../../../comun/operaciones.ts';
import { ve } from '../../../comun/permisos.ts';
import { Ic } from '../../iconos.tsx';
import { nuevoId, opera, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Ava, llano, Pregunta } from '../../piezas.tsx';
import { useBorrador } from './borrador.ts';

export function Conversacion({ t }: { t: Vista }) {
  const s = useEstado(), l = comentariosDe(t), [v, pon] = useBorrador(`${t.id}|mensaje`, ''), campo = useRef<HTMLInputElement>(null), [borra, ponBorra] = useState(''), trab = puedo('trabajar', s), de = useId(), [en, ponEn] = useState(0), [quitada, ponQuitada] = useState(''), [mal, ponMal] = useState('');
  const gente = s.equipo.filter((p) => p.activo && p.uid !== s.yo?.uid && ve(p, t.modulo)), arroba = /@([^\s@]*)$/.exec(v), props = arroba && quitada !== v ? gente.filter((p) => llano(p.nombre).includes(llano(arroba[1]!))).slice(0, 4) : [];
  useEffect(() => { if (props.length) campo.current?.scrollIntoView({ block: 'nearest' }); }, [props.length]);
  const escribe = (x: string) => { ponEn(0); ponMal(''); pon(x); }, nombra = (p: (typeof gente)[number]) => { escribe(v.replace(/@[^\s@]*$/, `@${p.nombre} `)); campo.current?.focus({ preventScroll: true }); };
  // El foco no sale del campo: la primera propuesta ya va marcada, las flechas cambian, Intro la pone sin enviar y Escape quita la lista, no la ventana.
  const teclas = (e: React.KeyboardEvent) => {
    if (!props.length || e.altKey || !['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Enter') nombra(props[en]!); else if (e.key === 'Escape') ponQuitada(v); else ponEn((en + (e.key === 'ArrowDown' ? 1 : props.length - 1)) % props.length);
  };
  const envia = async () => {
    const menciones = gente.filter((p) => v.includes(`@${p.nombre}`)).map((p) => p.uid), nadie = /(?:^|\s)(@[^\s@]+)/.exec([...gente].sort((a, b) => b.nombre.length - a.nombre.length).reduce((x, p) => x.replaceAll(`@${p.nombre}`, ''), v))?.[1];
    // Una «@» que no es de nadie no avisa: se dice una vez y, si se vuelve a enviar, va tal cual.
    if (nadie && !mal) { ponMal(nadie); return campo.current?.focus({ preventScroll: true }); }
    if (v.trim() && (await opera('comentar', t.id, { comentario: nuevoId(), texto: v, ...(menciones.length && { menciones }) }))) escribe('');
    campo.current?.focus({ preventScroll: true });
  };
  return (
    <Apt i="nota" t="Conversación" n={l.length || ''}>
      {l.map(([id, m]) => { const yo = m.por === s.yo?.uid; return <div className={`msj${yo ? ' yo' : ''}`} key={id}>{!yo && <Ava n={m.nombre} c="p" />}<div>{m.texto}<small>{yo ? 'Tú' : m.nombre} · {momentoCorto(m.movil ?? m.en)}{(yo || puedo('planificar', s)) && trab && <> · <button type="button" className="enl" aria-label={`Borrar el mensaje de ${yo ? 'ti' : m.nombre}: ${m.texto.slice(0, 40)}`} onClick={() => ponBorra(id)}>Borrar</button></>}</small></div></div>; })}
      {!l.length && !trab && <p className="t-mut">Sin mensajes.</p>}
      {props.length > 0 && <div className="elige" role="listbox" id={`${de}-l`} aria-label="A quién nombras">{props.map((p, i) => <button type="button" role="option" id={`${de}-${i}`} aria-selected={i === en} tabIndex={-1} key={p.uid} onMouseDown={(e) => e.preventDefault()} onClick={() => nombra(p)}><Ic n="persona" />{p.nombre}</button>)}</div>}
      {trab && <form className="escribe" onSubmit={(e) => { e.preventDefault(); void envia(); }}><input ref={campo} className="ent" aria-label="Mensaje" placeholder="Mensaje. Con @ avisas" autoComplete="off" maxLength={2000} value={v} role="combobox" aria-autocomplete="list" aria-expanded={props.length > 0} aria-controls={props.length ? `${de}-l` : undefined} aria-activedescendant={props[en] ? `${de}-${en}` : undefined} aria-invalid={!!mal} aria-describedby={mal ? `${de}-m` : undefined} onKeyDown={teclas} onChange={(e) => escribe(e.target.value)} /><button aria-label="Enviar"><Ic n="env" /></button></form>}
      {mal && <p className="falla" id={`${de}-m`} role="alert"><Ic n="alerta" />«{mal}» no avisa a nadie. Elige un nombre de la lista o envía otra vez para mandarlo así.</p>}
      {borra && <Pregunta t="¿Borrar el mensaje?" texto="Dejará de verse. Queda anotado en el historial." b="Borrar" haz={() => opera('borrarComentario', t.id, { comentario: borra })} cierra={() => ponBorra('')} />}
    </Apt>
  );
}

// Los mensajes de una actuación. Con @ se avisa a alguien.
import { useEffect, useRef, useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { comentariosDe } from '../../../comun/operaciones.ts';
import { ve } from '../../../comun/permisos.ts';
import { Ic } from '../../iconos.tsx';
import { nuevoId, opera, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Ava, llano, Pregunta } from '../../piezas.tsx';
import { useBorrador } from './borrador.ts';

export function Conversacion({ t }: { t: Vista }) {
  const s = useEstado(), l = comentariosDe(t), [v, pon] = useBorrador(`${t.id}|mensaje`, ''), campo = useRef<HTMLInputElement>(null), [borra, ponBorra] = useState(''), trab = puedo('trabajar', s);
  const gente = s.equipo.filter((p) => p.activo && p.uid !== s.yo?.uid && ve(p, t.modulo)), arroba = /@([^\s@]*)$/.exec(v), props = arroba ? gente.filter((p) => llano(p.nombre).includes(llano(arroba[1]!))).slice(0, 4) : [];
  useEffect(() => { if (props.length) campo.current?.scrollIntoView({ block: 'nearest' }); }, [props.length]);
  const envia = async () => {
    const menciones = gente.filter((p) => v.includes(`@${p.nombre}`)).map((p) => p.uid);
    if (v.trim() && (await opera('comentar', t.id, { comentario: nuevoId(), texto: v, ...(menciones.length && { menciones }) }))) pon('');
    campo.current?.focus({ preventScroll: true });
  };
  return (
    <Apt i="nota" t="Conversación" n={l.length || ''}>
      {l.map(([id, m]) => { const yo = m.por === s.yo?.uid; return <div className={`msj${yo ? ' yo' : ''}`} key={id}>{!yo && <Ava n={m.nombre} c="p" />}<div>{m.texto}<small>{yo ? 'Tú' : m.nombre} · {momentoCorto(m.movil ?? m.en)}{(yo || puedo('planificar', s)) && trab && <> · <button type="button" className="enl" aria-label={`Borrar el mensaje de ${yo ? 'ti' : m.nombre}: ${m.texto.slice(0, 40)}`} onClick={() => ponBorra(id)}>Borrar</button></>}</small></div></div>; })}
      {!l.length && !trab && <p className="t-mut">Sin mensajes.</p>}
      {props.length > 0 && <div className="elige" role="group" aria-label="A quién nombras">{props.map((p) => <button type="button" key={p.uid} onClick={() => { pon(v.replace(/@[^\s@]*$/, `@${p.nombre} `)); campo.current?.focus({ preventScroll: true }); }}><Ic n="persona" />{p.nombre}</button>)}</div>}
      {trab && <form className="escribe" onSubmit={(e) => { e.preventDefault(); void envia(); }}><input ref={campo} className="ent" aria-label="Mensaje" placeholder="Mensaje. Con @ avisas" autoComplete="off" maxLength={2000} value={v} onChange={(e) => pon(e.target.value)} /><button aria-label="Enviar"><Ic n="env" /></button></form>}
      {borra && <Pregunta t="¿Borrar el mensaje?" texto="Dejará de verse. Queda anotado en el historial." b="Borrar" haz={() => opera('borrarComentario', t.id, { comentario: borra })} cierra={() => ponBorra('')} />}
    </Apt>
  );
}

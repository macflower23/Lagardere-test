// Configuración › Festivos: al añadir uno, lo que caía ese día se mueve al siguiente laborable.
import { useEffect, useRef, useState } from 'react';
import { diaSemana, enCorto, enLargo } from '../../../comun/fechas.ts';
import { DIAS, type Festivos as Dias } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { Campo, Fallida, Hueco, Nota, Pregunta, Vacio } from '../../piezas.tsx';
import { pideD, useDoc } from '../../vivo.ts';
import type { Cuentas } from './Repetir.tsx';

export function Festivos() {
  const s = useEstado(), { d: f, mal } = useDoc<{ dias: Dias; version: number }>(s.ap ? `aeropuertos/${s.ap}/config/festivos` : null), [d, pon] = useState({ dia: '', nombre: '' }), [falta, ponFalta] = useState<{ dia?: string; nombre?: string; todo?: string }>({}), [va, ponVa] = useState(false), [quita, ponQuita] = useState(''), caja = useRef<HTMLFormElement>(null), espera = f === undefined, [tarda, ponTarda] = useState(false);
  // Como las listas: a los diez segundos se dice que no llega. Si llega después, sale.
  useEffect(() => { ponTarda(false); if (!espera) return; const t = setTimeout(() => ponTarda(true), 10_000); return () => clearTimeout(t); }, [espera, s.enLinea]);
  const dias = f?.dias ?? {}, l = Object.entries(dias).filter(([k]) => k >= `${s.hoy.slice(0, 4)}-01-01`).sort(), anos = [...new Set(l.map(([k]) => k.slice(0, 4)))], escribe = (c: Partial<typeof d>) => { ponFalta({}); pon({ ...d, ...c }); };
  const guarda = async (n: Dias) => {
    ponVa(true);
    const r = await pideD<Cuentas>('festivos/guardar', { version: f?.version ?? 0, dias: n });
    ponVa(false);
    if (!r.d) return r.mal;
    const c = r.d.cambiados + r.d.quitados + r.d.creados;
    di(c ? `Guardado. ${c === 1 ? '1 trabajo cambia' : `${c} trabajos cambian`} de día` : 'Guardado. Ningún trabajo cambia de día');
    return '';
  };
  const anade = async () => {
    if (va) return;
    const m = { ...(d.dia ? dias[d.dia] && { dia: `Ya está: ${dias[d.dia]}` } : { dia: 'Elige el día' }), ...(!d.nombre.trim() && { nombre: 'Escribe cómo se llama' }) };
    if (Object.keys(m).length) { ponFalta(m); return setTimeout(() => caja.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); }
    const todo = await guarda({ ...dias, [d.dia]: d.nombre.trim() });
    if (todo) return ponFalta({ todo });
    pon({ dia: '', nombre: '' }); caja.current?.querySelector('input')?.focus();
  };
  const explica = <Nota i="info">Si un trabajo cae en festivo, pasa al siguiente día laborable.</Nota>;
  if (mal || (espera && (tarda || !s.enLinea))) return <>{explica}<Fallida t="No se han podido cargar los festivos">Comprueba la conexión. No significa que no haya ninguno.</Fallida></>;
  if (espera) return <>{explica}<Hueco altos={[116, ...Array(8).fill(64)]} /></>;
  return (
    <>{explica}
      <form className="caja mt-fes" ref={caja} noValidate aria-label="Añadir un festivo" onSubmit={(e) => { e.preventDefault(); void anade(); }}><Campo t="Día" mal={falta.dia}>{(id) => <input id={id} type="date" value={d.dia} aria-invalid={!!falta.dia} onChange={(e) => escribe({ dia: e.target.value })} />}</Campo><Campo t="Nombre" mal={falta.nombre}>{(id) => <input id={id} value={d.nombre} maxLength={60} autoComplete="off" aria-invalid={!!falta.nombre} onChange={(e) => escribe({ nombre: e.target.value })} />}</Campo>
        <button className="b1" disabled={va}><Ic n="mas" />{va ? 'Guardando' : 'Añadir'}</button>{falta.todo && <p className="falla" role="alert"><Ic n="alerta" />{falta.todo}</p>}</form>
      {!l.length ? <Vacio i="plan" t="Ningún festivo">Los trabajos caerán también en festivo. Añade el primero arriba.</Vacio>
        : anos.map((a) => { const suyos = l.filter(([k]) => k.startsWith(a)); return (
          <section key={a} aria-label={`Festivos de ${a}`}><h2 className="tit">{a} <em>{suyos.length}</em></h2><ul className="caja mt-fli">{suyos.map(([k, n]) => (
            <li key={k} className={k < s.hoy ? 'pasado' : ''}><time dateTime={k}>{enCorto(k)}</time><span className="se-f">{DIAS[diaSemana(k) - 1]!.replace(/^./, (x) => x.toUpperCase())}</span><b className="dosl">{n}</b><button type="button" className="punt" aria-label={`Quitar ${n}, ${enLargo(k)}`} disabled={va} onClick={() => ponQuita(k)}><Ic n="borrar" /></button></li>))}</ul></section>); })}
      {quita && <Pregunta t="¿Quitar el festivo?" texto={`${dias[quita]}, ${enLargo(quita)}. Los trabajos que se habían movido vuelven a su día.`} b="Quitar" haz={async () => { const { [quita]: _, ...r } = dias, m = await guarda(r); if (m) di(m, 'alerta'); }} cierra={() => ponQuita('')} />}</>
  );
}

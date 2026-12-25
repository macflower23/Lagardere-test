// Configuración › Festivos: al añadir uno, lo que caía ese día se mueve al siguiente laborable.
import { useState } from 'react';
import { diaSemana, enCorto, enLargo } from '../../../comun/fechas.ts';
import { DIAS } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { Apt, Campo, HuecoPc, Pregunta } from '../../piezas.tsx';
import { pideD } from '../../vivo.ts';
import { useFestivos } from './Repetir.tsx';

export function Festivos() {
  const f = useFestivos(), s = useEstado(), [d, pon] = useState({ dia: '', nombre: '' }), [va, ponVa] = useState(false), [quita, ponQuita] = useState(''), dias = f?.dias ?? {}, l = Object.entries(dias).filter(([k]) => k >= `${s.hoy.slice(0, 4)}-01-01`).sort();
  if (f === undefined) return <HuecoPc />;
  const guarda = async (n: Record<string, string>) => { ponVa(true); const r = await pideD<{ cambiados: number; quitados: number; creados: number }>('festivos/guardar', { version: f?.version ?? 0, dias: n }); ponVa(false); if (!r.d) { di(r.mal, 'alerta'); return false; } const c = r.d.cambiados + r.d.quitados + r.d.creados; di(c ? `Guardado. ${c} trabajos cambian de día` : 'Festivos guardados'); return true; };
  return (
    <div className="estrecho"><Apt i="mas" t="Añadir festivo"><div className="dos"><Campo t="Día">{(id) => <input id={id} type="date" value={d.dia} onChange={(e) => pon({ ...d, dia: e.target.value })} />}</Campo><Campo t="Nombre">{(id) => <input id={id} value={d.nombre} maxLength={60} autoComplete="off" onChange={(e) => pon({ ...d, nombre: e.target.value })} />}</Campo></div>
      <button className="b1" disabled={va || !d.dia || !d.nombre.trim()} onClick={() => void guarda({ ...dias, [d.dia]: d.nombre.trim() }).then((ok) => ok && pon({ dia: '', nombre: '' }))}>Añadir</button></Apt>
      <Apt i="plan" t="Festivos" n={l.length}>{l.length ? <ul className="gastos fest">{l.map(([k, n]) => <li key={k}><b>{enCorto(k)}</b><span>{n}<small>{DIAS[diaSemana(k) - 1]!.replace(/^./, (x) => x.toUpperCase())}</small></span><button aria-label={`Quitar ${n}`} disabled={va} onClick={() => ponQuita(k)}><Ic n="x" /></button></li>)}</ul> : <p className="nada">Ninguno. Los trabajos caerán también en festivo.</p>}</Apt>
      {quita && <Pregunta t="¿Quitar el festivo?" texto={`${dias[quita]}, ${enLargo(quita)}. Los trabajos que se habían movido vuelven a su día.`} b="Quitar" haz={() => { const { [quita]: _, ...r } = dias; void guarda(r); }} cierra={() => ponQuita('')} />}</div>
  );
}

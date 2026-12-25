// Horas y nota para el informe. Se guarda al salir de cada campo.
import { useEffect, useRef, useState } from 'react';
import { minutos, type Parte as ParteT } from '../../../comun/operaciones.ts';
import { opera, type Vista } from '../../nucleo.ts';
import { Apt, Campo, Datos } from '../../piezas.tsx';

export function Horas({ t, fijo }: { t: Vista; fijo: boolean }) {
  const [d, pon] = useState<ParteT>({ horaInicio: t.horaInicio, horaFin: t.horaFin, informe: t.informe }), base = useRef(d);
  useEffect(() => { const n = { ...d }; for (const k of ['horaInicio', 'horaFin', 'informe'] as const) { if (d[k] === base.current[k]) n[k] = t[k]; if (d[k] === base.current[k] || d[k] === t[k]) base.current = { ...base.current, [k]: t[k] }; } pon(n); }, [t.horaInicio, t.horaFin, t.informe]);
  const guarda = (k: keyof ParteT, v: string) => { if (v.trim() === base.current[k]) return; const antes = base.current[k]; base.current = { ...base.current, [k]: v.trim() }; void opera('parte', t.id, { cambios: { [k]: v }, antes: { [k]: antes } }); };
  // Si la ficha se cierra con el campo abierto (con «atrás», por ejemplo), también se guarda.
  const ult = useRef(() => {});
  ult.current = () => { if (!fijo) for (const k of ['horaInicio', 'horaFin', 'informe'] as const) guarda(k, d[k]); };
  useEffect(() => () => ult.current(), []);
  const m = minutos(d.horaInicio, d.horaFin);
  if (fijo && !t.horaInicio && !t.horaFin && !t.informe) return null;
  const dura = m ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : undefined;
  if (fijo) return <Apt i="hora" t="Horas y nota" n={dura} c="suelto"><div className="filas">{(t.horaInicio || t.horaFin) && <Datos l={[['Empieza', t.horaInicio || 'Sin anotar'], ['Termina', t.horaFin || 'Sin anotar']]} />}{t.informe && <p className="panel saltos">{t.informe}</p>}</div></Apt>;
  return (
    <Apt i="hora" t="Horas y nota" n={dura}>
      <div className="par">{(['horaInicio', 'horaFin'] as const).map((k) => <Campo key={k} t={k === 'horaInicio' ? 'Empieza' : 'Termina'}>{(id) => <input id={id} type="time" value={d[k]} disabled={fijo} onChange={(e) => pon({ ...d, [k]: e.target.value })} onBlur={(e) => guarda(k, e.target.value)} />}</Campo>)}</div>
      <Campo t="Nota">{(id) => <textarea id={id} value={d.informe} disabled={fijo} maxLength={2000} placeholder="Escribe lo que haga falta" onChange={(e) => pon({ ...d, informe: e.target.value })} onBlur={(e) => guarda('informe', e.target.value)} />}</Campo></Apt>
  );
}

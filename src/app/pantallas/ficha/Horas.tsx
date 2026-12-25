// Horas y nota para el informe. Se guarda al salir de cada campo.
import { minutos, type Parte } from '../../../comun/operaciones.ts';
import { opera, type Vista } from '../../nucleo.ts';
import { Apt, Campo, Datos } from '../../piezas.tsx';
import { useCampo } from './borrador.ts';

export function Horas({ t, fijo }: { t: Vista; fijo: boolean }) {
  const campo = (k: keyof Parte) => useCampo(`${t.id}|${k}`, t[k], (v, antes) => fijo || v.trim() === antes || opera('parte', t.id, { cambios: { [k]: v }, antes: { [k]: antes } })), ini = campo('horaInicio'), fin = campo('horaFin'), nota = campo('informe'), m = minutos(ini.x, fin.x);
  if (fijo && !t.horaInicio && !t.horaFin && !t.informe) return null;
  const dura = m ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : undefined;
  if (fijo) return <Apt i="hora" t="Horas y nota" n={dura} c="suelto"><div className="filas">{(t.horaInicio || t.horaFin) && <Datos l={[['Empieza', t.horaInicio || 'Sin anotar'], ['Termina', t.horaFin || 'Sin anotar']]} />}{t.informe && <p className="panel saltos">{t.informe}</p>}</div></Apt>;
  return (
    <Apt i="hora" t="Horas y nota" n={dura}>
      <div className="par">{([['Empieza', ini], ['Termina', fin]] as const).map(([n, c]) => <Campo key={n} t={n}>{(id) => <input id={id} type="time" value={c.x} onChange={(e) => c.pon(e.target.value)} onBlur={c.sale} />}</Campo>)}</div>
      <Campo t="Nota">{(id) => <textarea id={id} value={nota.x} maxLength={2000} placeholder="Escribe lo que haga falta" onChange={(e) => nota.pon(e.target.value)} onBlur={nota.sale} />}</Campo></Apt>
  );
}

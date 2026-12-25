// El mes: cuánto se ha hecho cada día y, debajo, las actuaciones extraordinarias.
import { enCorto, enLargo, mesDe, type Dia } from '../../../comun/fechas.ts';
import { estaFuera } from '../../../comun/operaciones.ts';
import { cuentaEn, quienDe } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { useEstado, type Vista } from '../../nucleo.ts';
import { Fa, situacion, vaTarde } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { cuentaH } from './Semana.tsx';

export function Mes({ dias, mes, ver, fest, dia }: { dias: Dia[]; mes: string; ver: Map<Dia, Vista[]>; fest: Record<string, string>; dia: (d: Dia) => void }) {
  const s = useEstado(), X = [...ver.values()].flat().filter((t) => t.labor === 'extra').sort((a, b) => cuentaEn(b)!.localeCompare(cuentaEn(a)!));
  return (
    <><div className="mes">{DIAS.map((d) => <span key={d} aria-hidden="true">{d.slice(0, 3)}</span>)}{dias.map((d) => {
      const l = ver.get(d) ?? [], n = l.length, h = cuentaH(l), mal = l.some((t) => vaTarde(t, s.hoy) || estaFuera(t)), ok = n > 0 && h === n, x = l.some((t) => t.labor === 'extra');
      if (mesDe(d) !== mes) return <button type="button" key={d} className="fuera" disabled aria-hidden="true"><b>{Number(d.slice(8))}</b></button>;
      return <button type="button" key={d} className={d === s.hoy ? 'hoy' : ''} aria-current={d === s.hoy ? 'date' : undefined} title={fest[d]} aria-label={`${enLargo(d)}${fest[d] ? `, ${fest[d]}` : ''}, ${n ? `${h} de ${n} hechos` : 'libre'}${mal ? ', algo quedó sin hacer' : ''}${x ? ', con actuación extraordinaria' : ''}`} onClick={() => dia(d)}><b>{Number(d.slice(8))}{fest[d] && <small className="una">{fest[d]}</small>}</b>{x && <span className="ray" title="Actuación extraordinaria"><Ic n="rayo" /></span>}
        {n > 0 && <><em className={mal ? 't-rojo' : ok ? 't-verde' : ''}>{mal ? <Ic n="alerta" /> : ok && <Ic n="ok" />}<span className="largo">{h} de {n}</span><span className="corto">{h}/{n}</span></em><u><i style={{ width: `${(h / n) * 100}%`, ...(mal && { background: 'var(--rojo-f)' }) }} /></u></>}</button>;
    })}</div>
      {X.length > 0 && <><h2 className="tit">Actuaciones extraordinarias <em>{X.length}</em></h2><div className="filas">{X.map((t) => <Fa key={t.id} id={t.id} k={situacion(t, s.hoy, true)[1]} t={t.titulo} s={[enCorto(cuentaEn(t)!), t.lugar, quienDe(t) || 'Sin técnico'].filter(Boolean).join(' · ')} haz={() => abre(t.id)} />)}</div></>}</>
  );
}

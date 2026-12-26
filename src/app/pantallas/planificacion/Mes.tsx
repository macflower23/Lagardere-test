// El mes: cuánto se ha hecho cada día y, debajo, las actuaciones extraordinarias.
import { enCorto, enLargo, mesDe, type Dia } from '../../../comun/fechas.ts';
import { cuentaEn, deNadie, quedoMal, quienDe, sigueEn } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { useEstado, type Vista } from '../../nucleo.ts';
import { Fa, situacion } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { cuantosSiguen, nadaA, type Nada } from './Mando.tsx';
import { cuentaH } from './Semana.tsx';

export function Mes({ nada, dias, mes, ver, tramos, fest, sabe, dia }: { /** Qué se dice de un día sin nada */ nada: (d: Dia) => Nada; dias: Dia[]; mes: string; ver: Map<Dia, Vista[]>; /** De varios días: suman el último y los demás se dicen */ tramos: Vista[]; fest: Record<string, string>; /** Si de ese día se sabe todo. Si no, no se cuenta */ sabe: (d: Dia) => boolean; dia: (d: Dia) => void }) {
  const s = useEstado(), X = [...ver.values()].flat().filter((t) => t.labor === 'extra').sort((a, b) => cuentaEn(b)!.localeCompare(cuentaEn(a)!));
  return (
    <><div className="mes">{DIAS.map((d) => <span key={d} aria-hidden="true">{d.slice(0, 3)}</span>)}{dias.map((d) => {
      const l = ver.get(d) ?? [], z = nada(d), se = sabe(d), n = se ? l.length : 0, h = cuentaH(l), mal = se && quedoMal(l, d, s.hoy), ok = n > 0 && h === n, x = l.some((t) => t.labor === 'extra'), D = se ? tramos.filter((t) => sigueEn(t, d)) : [], k = n ? 0 : D.length, sin = se ? [...l, ...D].filter(deNadie).length : 0, nadie = sin > 0 && <span className="sin-m" title={`${sin} sin técnico`}><Ic n="persona" />{sin}</span>;
      if (mesDe(d) !== mes) return <button type="button" key={d} className="fuera" disabled aria-hidden="true"><b>{Number(d.slice(8))}</b></button>;
      return <button type="button" key={d} className={d === s.hoy ? 'hoy' : ''} aria-current={d === s.hoy ? 'date' : undefined} title={fest[d]} aria-label={`${enLargo(d)}${fest[d] ? `, ${fest[d]}` : ''}, ${!se ? 'faltan datos' : n ? `${h} de ${n} hechos` : k ? `${cuantosSiguen(k)} de varios días` : nadaA(z)}${mal ? ', quedó sin acabar' : ''}${sin ? `, ${sin} sin técnico` : ''}${x ? ', con actuación extraordinaria' : ''}`} data-dia={d} onClick={() => dia(d)}><b>{Number(d.slice(8))}{fest[d] && <small className="una">{fest[d]}</small>}{nadie}</b>{x && <span className="ray" title="Actuación extraordinaria"><Ic n="rayo" /></span>}
        {!se && (l.length > 0 || tramos.some((t) => sigueEn(t, d))) && <em><span className="largo">Hay trabajos</span><span className="corto">hay</span></em>}{k > 0 && <em><span className="largo">{cuantosSiguen(k)}</span><span className="corto">sigue</span></em>}{se && !n && !k && z.c && <em className="t-mut"><span className="largo">+{z.c}</span><span className="corto">+{parseInt(z.c)}</span></em>}{n > 0 && <><em className={mal ? 't-rojo' : ok ? 't-verde' : ''}>{mal ? <Ic n="alerta" /> : ok && <Ic n="ok" />}<span className="largo">{h} de {n}</span><span className="corto">{h}/{n}</span></em><u><i style={{ width: `${(h / n) * 100}%`, ...(mal && { background: 'var(--rojo-f)' }) }} /></u>{(mal || ok || sin > 0) && <span className={`est-m t-${mal ? 'rojo' : ok ? 'verde' : 'ambar'}`}><Ic n={mal ? 'alerta' : ok ? 'ok' : 'persona'} /></span>}</>}</button>;
    })}</div>
      {X.length > 0 && <><h2 className="tit">Actuaciones extraordinarias{dias.every(sabe) && <> <em>{X.length}</em></>}</h2><div className="filas">{X.map((t) => <Fa key={t.id} id={t.id} k={situacion(t, s.hoy, true)[1]} t={t.titulo} s={[enCorto(cuentaEn(t)!), t.lugar, quienDe(t) || 'Sin técnico'].filter(Boolean).join(' · ')} haz={() => abre(t.id)} />)}</div></>}</>
  );
}

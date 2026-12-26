// El mes: cuánto se ha hecho cada día y, debajo, las actuaciones extraordinarias. Un día se arrastra a otro con lo que tiene por hacer.
import { useRef, useState, type ReactNode } from 'react';
import { enCorto, enLargo, mesDe, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { cuantosHechos, cuentaEn, deNadie, quedoMal, quienDe, sigueEn } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { di, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Fa, situacion } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { cuantosSiguen, nadaA, type Mando, type Nada } from './Mando.tsx';

const FINO = matchMedia('(pointer:fine)');
/** Lo único que se dice de un día: cuántos y cómo van. `l`, con sitio; `m`, en el móvil. */
const Dato = ({ c, i, l, m }: { c: 'rojo' | 'verde' | 'ambar' | 'gris'; i?: Icono | null; l: ReactNode; m: ReactNode }) => <em className={`p-${c}`}>{i && <Ic n={i} />}<span className="largo">{l}</span><span className="corto">{m}</span></em>;
export function Mes({ nada, dias, mes, ver, tramos, fest, sabe, mando, dia }: { /** Qué se dice de un día sin nada */ nada: (d: Dia) => Nada; dias: Dia[]; mes: string; ver: Map<Dia, Vista[]>; /** De varios días: suman el último y los demás se dicen */ tramos: Vista[]; fest: Record<string, string>; /** Si de ese día se sabe todo. Si no, no se cuenta */ sabe: (d: Dia) => boolean; mando: Mando; dia: (d: Dia) => void }) {
  const s = useEstado(), plan = puedo('planificar', s), lleva = useRef(''), [sobre, ponSobre] = useState(''), X = [...ver.values()].flat().filter((t) => t.labor === 'extra').sort((a, b) => cuentaEn(b)!.localeCompare(cuentaEn(a)!));
  // Se lleva lo que se ve sin hacer de ese día. A uno que ya ha pasado no se lleva nada.
  const quedan = (d: Dia) => (ver.get(d) ?? []).filter((t) => t.abierto), pasa = (era: Dia, d: Dia) => { if (d < s.hoy) di('A un día que ya ha pasado no se puede llevar', 'info'); else if (era && era !== d) mando.aDia(quedan(era), d, era); }, algo = plan && dias.some((d) => sabe(d) && quedan(d).length);
  return (
    <><div className="mes">{DIAS.map((d) => <span key={d} aria-hidden="true">{d.slice(0, 3)}</span>)}{dias.map((d) => {
      const l = ver.get(d) ?? [], z = nada(d), se = sabe(d), n = se ? l.length : 0, h = cuantosHechos(l), mal = se && quedoMal(l, d, s.hoy), ok = n > 0 && h === n, x = l.some((t) => t.labor === 'extra'), D = se ? tramos.filter((t) => sigueEn(t, d)) : [], k = n ? 0 : D.length, sin = se ? [...l, ...D].filter(deNadie).length : 0, q = n - h;
      if (mesDe(d) !== mes) return <button type="button" key={d} className="fuera" disabled aria-hidden="true"><b>{Number(d.slice(8))}</b></button>;
      const va = plan && se && quedan(d).length > 0;
      return <button type="button" key={d} className={`${d === s.hoy ? 'hoy' : ''}${sobre === d ? ' sobre' : ''}`} draggable={va && FINO.matches} aria-describedby={va ? 'mueve-dia' : undefined} aria-current={d === s.hoy ? 'date' : undefined} title={fest[d]} aria-label={`${enLargo(d)}${fest[d] ? `, ${fest[d]}` : ''}, ${!se ? 'faltan datos' : n ? `${h} de ${n} hechos` : k ? `${cuantosSiguen(k)} de varios días` : nadaA(z)}${mal ? ', quedó sin acabar' : ''}${sin ? `, ${sin} sin técnico` : ''}${x ? ', con actuación extraordinaria' : ''}`} data-dia={d} onClick={() => dia(d)}
        onKeyDown={(e) => { const m = va && e.altKey && ({ ArrowRight: 1, ArrowLeft: -1 } as const)[e.key as 'ArrowRight']; if (!m) return; e.preventDefault(); const a = sumaDias(d, m); pasa(d, m < 0 && d < s.hoy ? a : m > 0 && a < s.hoy ? s.hoy : a); }}
        onDragStart={(e) => { lleva.current = d; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d); }} onDragEnd={() => { lleva.current = ''; ponSobre(''); }}
        onDragOver={(e) => { if (lleva.current && d >= s.hoy) { e.preventDefault(); if (sobre !== d) ponSobre(d); } }} onDragLeave={() => ponSobre((x) => (x === d ? '' : x))} onDrop={(e) => { e.preventDefault(); const era = lleva.current; lleva.current = ''; ponSobre(''); pasa(era, d); }}><b><i>{Number(d.slice(8))}</i>{fest[d] && <small className="una">{fest[d]}</small>}</b>{x && <span className="ray" title="Actuación extraordinaria"><Ic n="rayo" /></span>}
        {!se ? (l.length > 0 || tramos.some((t) => sigueEn(t, d))) && <Dato c="gris" l="Hay trabajos" m="hay" /> : n ? <Dato c={mal ? 'rojo' : ok ? 'verde' : sin ? 'ambar' : 'gris'} i={mal ? 'alerta' : ok ? 'ok' : sin ? 'persona' : null} l={mal ? `${q} sin hacer` : ok ? `${n} ${n === 1 ? 'hecho' : 'hechos'}` : h ? `Faltan ${q} de ${n}` : `${n} por hacer`} m={ok ? n : q} /> : k ? <Dato c="gris" l={cuantosSiguen(k)} m="sigue" /> : z.c && <Dato c="gris" l={`+${z.c}`} m={`+${parseInt(z.c)}`} />}
        {sin > 0 && <span className="sin-m" title={`${sin} sin técnico`}><Ic n="persona" />{sin}<span> sin técnico</span></span>}</button>;
    })}</div>
      <p className="ley-m" aria-hidden="true"><span className="t-verde"><Ic n="ok" />Hechos</span><span className="t-rojo"><Ic n="alerta" />Sin hacer</span><span className="t-ambar"><Ic n="persona" />Sin técnico</span></p>
      {algo && <p className="mueve-d" id="mueve-dia"><Ic n="info" /><span className="raton">Arrastra un día sobre otro para pasar lo que queda por hacer.</span><span className="sr">Con Alt y las flechas a los lados, lo que queda por hacer pasa al día anterior o al siguiente.</span></p>}
      {X.length > 0 && <><h2 className="tit">Actuaciones extraordinarias{dias.every(sabe) && <> <em>{X.length}</em></>}</h2><div className="filas">{X.map((t) => <Fa key={t.id} id={t.id} k={situacion(t, s.hoy, true)[1]} t={t.titulo} s={[enCorto(cuentaEn(t)!), t.lugar, quienDe(t) || 'Sin técnico'].filter(Boolean).join(' · ')} haz={() => abre(t.id)} />)}</div></>}</>
  );
}

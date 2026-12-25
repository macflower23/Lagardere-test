// La semana: siete columnas en el ordenador y una lista por días donde no caben. Lo abierto se arrastra a otro día.
import { Fragment, useEffect, useRef, useState } from 'react';
import { diaSemana, diasEntre, enLargo, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { corto, cuentaEn, quedoMal, quienDe, SECCION_C, seccionDe } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { di, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { flechas, situacion } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { Marca } from '../mantenimientos/Marca.tsx';
import type { Mando } from './Mando.tsx';
import { avanceDe, medidaDe, sinEnvio } from './Trabajo.tsx';

const TOPE = 7, FINO = matchMedia('(pointer:fine)');
export interface PropsSem { dias: Dia[]; /** Lo que cuenta cada día, y lo que se ve con los filtros puestos */ todo: Map<Dia, Vista[]>; ver: Map<Dia, Vista[]>; fest: Record<string, string>; /** Con el rótulo de cada apartado. En Vigo van todos por hora */ rotulos: boolean; mando: Mando; dia: (d: Dia) => void }
export const cuentaH = (l: Vista[]) => l.filter((t) => !t.abierto).length;

export function Semana({ dias, todo, ver, fest, rotulos, mando, dia }: PropsSem) {
  const s = useEstado(), plan = puedo('planificar', s), lleva = useRef<Vista | null>(null), [sobre, ponSobre] = useState(''), [largos, ponLargos] = useState<string[]>([]), [plega, ponPlega] = useState<Record<string, boolean>>({}), [antes, ponAntes] = useState(false), esta = dias.includes(s.hoy), sigue = useRef('');
  // Al moverla con el teclado, el foco va con ella: se puede volver a pulsar.
  useEffect(() => { const x = sigue.current && document.querySelector<HTMLElement>(`.carta[data-k="${sigue.current}"]`); if (x && document.activeElement !== x) { x.focus({ preventScroll: true }); sigue.current = ''; } });
  const pas = esta ? dias.filter((d) => d < s.hoy) : [], P = pas.flatMap((d) => todo.get(d) ?? []);
  // A un día que ya ha pasado no se lleva nada.
  const suelta = (d: Dia) => (plan && d >= s.hoy ? { onDragOver: (e: React.DragEvent) => { if (lleva.current) { e.preventDefault(); if (sobre !== d) ponSobre(d); } }, onDrop: (e: React.DragEvent) => { e.preventDefault(); const t = lleva.current; lleva.current = null; ponSobre(''); const era = t && cuentaEn(t); if (t && era && era !== d) mando.aDia([t], sumaDias(t.previsto, diasEntre(era, d))); } } : {});
  return (
    <>{pas.length > 0 && <button type="button" className="franja pasados k-gris" aria-expanded={antes} onClick={() => ponAntes(!antes)}><span className="t-gris fl"><Ic n="hora" /></span><b className="una">{pas.length === 1 ? '1 día anterior' : `${pas.length} días anteriores`} · {P.length ? `${cuentaH(P)} de ${P.length}` : 'libres'}</b><span /><Ic n={antes ? 'arriba' : 'abajo'} /></button>}
      <div className={`sems${antes ? ' todos' : ''}`}>{dias.map((d) => {
        const T = todo.get(d) ?? [], V = ver.get(d) ?? [], h = cuentaH(T), hoy = d === s.hoy, mal = quedoMal(T, d, s.hoy), ok = T.length > 0 && h === T.length, abierto = plega[d] ?? hoy, corta = V.length > TOPE && !largos.includes(d), W = corta ? V.slice(0, TOPE - 1) : V, nom = DIAS[diaSemana(d) - 1]!.replace(/^./, (x) => x.toUpperCase());
        return (
          <section key={d} className={`col${hoy ? ' hoy' : ''}${esta && d < s.hoy ? ' pasado' : ''}${sobre === d ? ' sobre' : ''}${abierto ? ' ab' : ''}${fest[d] || diaSemana(d) > 5 ? ' libre' : ''}`} aria-label={enLargo(d)} {...suelta(d)}>
            <header title={fest[d]}><button type="button" className="tapa" aria-label={`Abrir el ${enLargo(d).toLowerCase()}${fest[d] ? `, ${fest[d]}` : ''}: ${T.length ? `${h} de ${T.length} hechos${mal ? ', quedó sin acabar' : ''}` : 'libre'}`} onClick={() => dia(d)} /><b>{Number(d.slice(8))}</b><span>{nom}{hoy && ' · hoy'}</span><small className={mal ? 't-rojo' : ok ? 't-verde' : ''}>{mal ? <Ic n="alerta" /> : ok && <Ic n="ok" />}<span className="una">{T.length ? `${h} de ${T.length}` : 'Libre'}{fest[d] && ` · ${fest[d]}`}</span></small>
              {V.length > 0 ? <button type="button" className="abre-d" aria-expanded={abierto} aria-label={`${abierto ? 'Plegar' : 'Desplegar'} el ${nom.toLowerCase()}`} onClick={() => ponPlega({ ...plega, [d]: !abierto })}><Ic n={abierto ? 'arriba' : 'abajo'} /></button> : <span className="abre-d"><Ic n="der" /></span>}</header>
            <div className="cartas" onKeyDown={flechas}>{W.map((t, i) => <Fragment key={t.id}>{rotulos && (!i || seccionDe(W[i - 1]!) !== seccionDe(t)) && <h3>{SECCION_C[seccionDe(t)]}</h3>}<Carta t={t} plan={plan} mando={mando} sigue={() => { sigue.current = t.id; }} coge={() => { lleva.current = t; }} deja={() => { lleva.current = null; ponSobre(''); }} /></Fragment>)}
              {corta && <button type="button" className="b2" onClick={() => ponLargos([...largos, d])}>Ver {V.length - W.length} más</button>}</div>
          </section>);
      })}</div>{plan && <p className="sr" id="como-mover">Con Alt y las flechas a los lados pasa al día anterior o al siguiente. Con la tecla de menú salen más opciones.</p>}</>
  );
}
/** Un trabajo en la semana. Se arrastra con el ratón; con el dedo, pulsación larga; con el teclado, Alt y flechas o la tecla de menú. */
function Carta({ t, plan, mando, sigue, coge, deja }: { t: Vista; plan: boolean; mando: Mando; sigue: () => void; coge: () => void; deja: () => void }) {
  const s = useEstado(), e = situacion(sinEnvio(t, s.enLinea), s.hoy, true), va = plan && t.abierto, q = quienDe(t), me = medidaDe(t), a = me ? `${me.cm} cm` : avanceDe(t).replace(' de ', '/'), k = me?.mal ? 'rojo' : a && e[1] === 'ambar' ? 'azul' : e[1], reloj = useRef<ReturnType<typeof setTimeout>>(undefined), largo = useRef(false), suelta = () => clearTimeout(reloj.current);
  const quien = q.split(', ').map((x) => x.split(' ')[0]).join(', '), n = corto(t), sin = !q && t.abierto, extra = t.labor === 'extra', aria = me ? `${me.cm} centímetros${me.mal ? ', pasa del límite' : ''}` : avanceDe(t);
  const alDia = (m: 1 | -1) => { const d = sumaDias(t.previsto, m); if (m < 0 && d < s.hoy) return di('A un día que ya ha pasado no se puede llevar', 'info'); sigue(); mando.aDia([t], d < s.hoy ? s.hoy : d); };
  return (
    <button type="button" className={`carta k-${k}`} data-k={t.id} draggable={va && FINO.matches} title={[n, t.lugar, e[2]].filter(Boolean).join(' · ')} aria-describedby={va ? 'como-mover' : undefined} aria-label={[t.titulo, extra && 'extraordinaria', t.maximo && 'máximo', t.hora, q || (sin && 'sin técnico'), t.abierto ? aria || e[2] : e[2], !t.abierto && aria].filter(Boolean).join(', ')}
      onClick={() => { if (largo.current) { largo.current = false; return; } abre(t.id); }}
      onContextMenu={(x) => { if (!va) return; x.preventDefault(); suelta(); mando.menu([t], x.currentTarget); }}
      onKeyDown={(x) => { const m = x.altKey && ({ ArrowRight: 1, ArrowLeft: -1 } as const)[x.key as 'ArrowRight']; if (va && m) { x.preventDefault(); alDia(m); } }}
      onPointerDown={(x) => { largo.current = false; if (va && x.pointerType === 'touch') { const b = x.currentTarget; reloj.current = setTimeout(() => { largo.current = true; navigator.vibrate?.(12); mando.menu([t], b); }, 500); } }} onPointerMove={(x) => { if (Math.abs(x.movementX) + Math.abs(x.movementY) > 6) suelta(); }} onPointerUp={suelta} onPointerCancel={suelta}
      onDragStart={(x) => { suelta(); coge(); x.dataTransfer.effectAllowed = 'move'; x.dataTransfer.setData('text/plain', t.id); }} onDragEnd={deja}>
      <b className="dosl">{n}</b><small className={t.abierto && t.hora ? 'con-h' : ''}>{t.color && <Marca c={t.color} />}<span className="una">{t.maximo && <b className="t-nar">MÁX. </b>}{[t.abierto && t.hora, quien].filter(Boolean).join(' · ')}{sin && <b className="t-ambar">{t.hora && ' · '}Sin técnico</b>}</span><span className={`t-${k} fl`}>{(!a || !t.abierto) && <Ic n={me?.mal ? 'alerta' : extra ? 'rayo' : e[0]} />}{a && <b>{a}</b>}</span></small></button>
  );
}
export const ordenS = (secciones: readonly string[], porHora: boolean) => (a: Vista, b: Vista) => (porHora ? 0 : secciones.indexOf(seccionDe(a)) - secciones.indexOf(seccionDe(b))) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es', { numeric: true }) || a.id.localeCompare(b.id);

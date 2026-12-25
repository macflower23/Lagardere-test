// La semana: siete columnas en el ordenador y una lista por días donde no caben. Lo abierto se arrastra a otro día.
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { diaSemana, diasEntre, enLargo, mesDe, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { corto, cuentaEn, deNadie, quedoMal, quienDe, SECCION_C, seccionDe, sigueEn } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { di, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { flechas, situacion } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { Marca } from '../mantenimientos/Marca.tsx';
import { cuantosSiguen, type Mando } from './Mando.tsx';
import { avanceDe, medidaDe, sinEnvio } from './Trabajo.tsx';

const FINO = matchMedia('(pointer:fine)'), ANCHA = matchMedia('(min-width:1200px)'), oyeA = (f: () => void) => { ANCHA.addEventListener('change', f); return () => ANCHA.removeEventListener('change', f); };
export interface PropsSem { dias: Dia[]; /** Lo que cuenta cada día, y lo que se ve con los filtros puestos */ todo: Map<Dia, Vista[]>; ver: Map<Dia, Vista[]>; /** De varios días: suman el último y los demás se ven */ tramos: Vista[]; /** Los mismos, sin el filtro de estado */ duran: Vista[]; fest: Record<string, string>; /** Con el rótulo de cada apartado. En Vigo van todos por hora */ rotulos: boolean; mando: Mando; dia: (d: Dia) => void }
export const cuentaH = (l: Vista[]) => l.filter((t) => !t.abierto).length;

export function Semana({ dias, todo, ver, tramos, duran, fest, rotulos, mando, dia }: PropsSem) {
  const s = useEstado(), plan = puedo('planificar', s), lleva = useRef<Vista | null>(null), [sobre, ponSobre] = useState(''), [plega, ponPlega] = useState<Record<string, boolean>>({}), [antes, ponAntes] = useState(false), esta = dias.includes(s.hoy), sigue = useRef(''), ancha = useSyncExternalStore(oyeA, () => ANCHA.matches), fin = dias.at(-1)!;
  // Al moverla con el teclado, el foco va con ella: se puede volver a pulsar.
  useEffect(() => { const x = sigue.current && document.querySelector<HTMLElement>(`.carta[data-k="${sigue.current}"]`); if (x && document.activeElement !== x) { x.focus({ preventScroll: true }); sigue.current = ''; } });
  // Si algún día de la semana tiene algo por repartir, todas las cabeceras guardan ese renglón: las columnas empiezan a la vez.
  const haySin = dias.some((d) => [...(todo.get(d) ?? []), ...duran.filter((t) => sigueEn(t, d))].some(deNadie));
  const pas = esta ? dias.filter((d) => d < s.hoy) : [], P = pas.flatMap((d) => todo.get(d) ?? []);
  // Uno de varios días es uno solo aunque se vea en varios sitios: la clave la lleva la carta de su último día o, si cae en otra semana, el primer sitio en que sale.
  const carta = (t: Vista, mas: { col?: string; llave?: boolean } = {}) => <Carta t={t} plan={plan} dias={!ancha || !!mas.col} mando={mando} {...mas} sigue={() => { sigue.current = t.id; }} coge={() => { lleva.current = t; }} deja={() => { lleva.current = null; ponSobre(''); }} />;
  const cartas = (V: Vista[], M: Vista[], d: Dia) => <>{V.map((t, i) => { const k = seccionDe(t); return <Fragment key={t.id}>{rotulos && (!i || seccionDe(V[i - 1]!) !== k) && <h3>{SECCION_C[k]} · {V.filter((y) => seccionDe(y) === k).length}</h3>}{carta(t)}</Fragment>; })}{M.length > 0 && <h3>Siguen otros días · {M.length}</h3>}{M.map((t) => <Fragment key={t.id}>{carta(t, { llave: t.hasta! > fin && d === (t.previsto < dias[0]! ? dias[0] : t.previsto) })}</Fragment>)}</>;
  // A un día que ya ha pasado no se lleva nada.
  const suelta = (d: Dia) => (plan && d >= s.hoy ? { onDragOver: (e: React.DragEvent) => { if (lleva.current) { e.preventDefault(); if (sobre !== d) ponSobre(d); } }, onDrop: (e: React.DragEvent) => { e.preventDefault(); const t = lleva.current; lleva.current = null; ponSobre(''); const era = t && cuentaEn(t); if (t && era && era !== d) mando.aDia([t], sumaDias(t.previsto, diasEntre(era, d))); } } : {});
  return (
    <>{pas.length > 0 && <button type="button" className="franja pasados k-gris" aria-expanded={antes} onClick={() => ponAntes(!antes)}><span className="t-gris fl"><Ic n="hora" /></span><b className="una">{pas.length === 1 ? '1 día anterior' : `${pas.length} días anteriores`} · {P.length ? `${cuentaH(P)} de ${P.length}` : 'libres'}</b><span /><Ic n={antes ? 'arriba' : 'abajo'} /></button>}
      <div className={`sems${antes ? ' todos' : ''}`}>{ancha && tramos.length > 0 && <div className="tramos" role="group" aria-label="De varios días">{tramos.map((t) => { const i = Math.max(0, dias.indexOf(t.previsto)), j = t.hasta! > fin ? 6 : dias.indexOf(t.hasta!); return <Fragment key={t.id}>{carta(t, { col: `${i + 1} / ${j + 2}`, llave: t.hasta! > fin })}</Fragment>; })}</div>}{dias.map((d) => {
        const T = todo.get(d) ?? [], V = ver.get(d) ?? [], h = cuentaH(T), hoy = d === s.hoy, mal = quedoMal(T, d, s.hoy), ok = T.length > 0 && h === T.length, abierto = plega[d] ?? d >= s.hoy, D = duran.filter((t) => sigueEn(t, d)), M = ancha ? [] : tramos.filter((t) => sigueEn(t, d)), sin = [...T, ...D].filter(deNadie).length, lo = T.length ? `${h} de ${T.length}` : D.length ? cuantosSiguen(D.length) : 'Libre', nom = DIAS[diaSemana(d) - 1]!.replace(/^./, (x) => x.toUpperCase());
        return (
          <section key={d} className={`col${hoy ? ' hoy' : ''}${esta && d < s.hoy ? ' pasado' : ''}${sobre === d ? ' sobre' : ''}${abierto ? ' ab' : ''}${fest[d] || diaSemana(d) > 5 ? ' libre' : ''}`} aria-label={enLargo(d)} {...suelta(d)}>
            <header title={fest[d]}><button type="button" className="tapa" aria-label={`Abrir el ${enLargo(d).toLowerCase()}${fest[d] ? `, ${fest[d]}` : ''}: ${T.length ? `${lo} hechos${mal ? ', quedó sin acabar' : ''}` : D.length ? `${lo} de varios días` : 'libre'}${sin ? `, ${sin} sin técnico` : ''}`} data-dia={d} onClick={() => dia(d)} /><h2 className="sr">{nom} {Number(d.slice(8))}{hoy && ', hoy'}</h2><b aria-hidden="true">{Number(d.slice(8))}</b><span aria-hidden="true">{nom}{hoy && ' · hoy'}</span><small className={mal ? 't-rojo' : ok ? 't-verde' : ''}>{mal ? <Ic n="alerta" /> : ok && <Ic n="ok" />}<span className="una">{lo}{fest[d] && ` · ${fest[d]}`}</span></small>{(sin > 0 || (ancha && haySin)) && <small className="sin-t t-ambar" aria-hidden="true">{sin > 0 && <><Ic n="persona" />{sin}<span className="largo"> sin técnico</span></>}</small>}
              {V.length + M.length > 0 ? <button type="button" className="abre-d" aria-expanded={abierto} aria-label={`${abierto ? 'Plegar' : 'Desplegar'} el ${nom.toLowerCase()}`} onClick={() => ponPlega({ ...plega, [d]: !abierto })}><Ic n={abierto ? 'arriba' : 'abajo'} /></button> : <span className="abre-d"><Ic n="der" /></span>}</header>
            <div className="cartas" onKeyDown={flechas}>{cartas(V, M, d)}</div>
          </section>);
      })}</div>{plan && <p className="sr" id="como-mover">Con Alt y las flechas a los lados pasa al día anterior o al siguiente. Con la tecla de menú salen más opciones.</p>}</>
  );
}
/** «11 a 14», y con el mes si acaba en otro. */
const entre = (a: Dia, b: Dia) => (mesDe(a) === mesDe(b) ? `${Number(a.slice(8))} a ${Number(b.slice(8))}` : [a, b].map((d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`).join(' a '));
/** Un trabajo en la semana. Se arrastra con el ratón; con el dedo, pulsación larga; con el teclado, Alt y flechas o la tecla de menú. */
function Carta({ t, plan, mando, dias, col, llave = true, sigue, coge, deja }: { t: Vista; plan: boolean; mando: Mando; /** Dice de qué día a cuál va; en su columna ya lo dice la franja */ dias: boolean; /** De qué día a qué día cruza la semana */ col?: string; /** Es la carta a la que va el foco */ llave?: boolean; sigue: () => void; coge: () => void; deja: () => void }) {
  const s = useEstado(), e = situacion(sinEnvio(t, s.enLinea), s.hoy, true), va = plan && t.abierto, q = quienDe(t), me = medidaDe(t), a = me ? `${me.cm} cm` : avanceDe(t).replace(' de ', '/'), k = me?.mal ? 'rojo' : a && e[1] === 'ambar' ? 'azul' : e[1], reloj = useRef<ReturnType<typeof setTimeout>>(undefined), largo = useRef(false), suelta = () => clearTimeout(reloj.current);
  const quien = q.split(', ').map((x) => x.split(' ')[0]).join(', '), n = corto(t), sin = !q && t.abierto, extra = t.labor === 'extra', aria = me ? `${me.cm} centímetros${me.mal ? ', pasa del límite' : ''}` : avanceDe(t);
  const tramo = dias && t.hasta && t.hasta > t.previsto && seccionDe(t) !== 'mensual' ? entre(t.previsto, t.hasta) : '';
  const alDia = (m: 1 | -1) => { const d = sumaDias(t.previsto, m); if (m < 0 && d < s.hoy) return di('A un día que ya ha pasado no se puede llevar', 'info'); sigue(); mando.aDia([t], d < s.hoy ? s.hoy : d); };
  return (
    <button type="button" className={`carta k-${k}${col ? ' tramo' : ''}`} {...(llave && { 'data-k': t.id })} style={col ? { gridColumn: col } : undefined} draggable={va && !col && FINO.matches} title={[n, t.lugar, e[2]].filter(Boolean).join(' · ')} aria-describedby={va ? 'como-mover' : undefined} aria-label={[t.titulo, extra && 'extraordinaria', t.maximo && 'máximo', tramo && `del ${tramo}`, t.hora, q || (sin && 'sin técnico'), t.abierto ? aria || e[2] : e[2], !t.abierto && aria].filter(Boolean).join(', ')}
      onClick={() => { if (largo.current) { largo.current = false; return; } abre(t.id); }}
      onContextMenu={(x) => { if (!va) return; x.preventDefault(); suelta(); mando.menu([t], x.currentTarget); }}
      onKeyDown={(x) => { const m = x.altKey && ({ ArrowRight: 1, ArrowLeft: -1 } as const)[x.key as 'ArrowRight']; if (va && m) { x.preventDefault(); alDia(m); } }}
      onPointerDown={(x) => { largo.current = false; if (va && x.pointerType === 'touch') { const b = x.currentTarget; reloj.current = setTimeout(() => { largo.current = true; navigator.vibrate?.(12); mando.menu([t], b); }, 500); } }} onPointerMove={(x) => { if (Math.abs(x.movementX) + Math.abs(x.movementY) > 6) suelta(); }} onPointerUp={suelta} onPointerCancel={suelta}
      onDragStart={(x) => { suelta(); coge(); x.dataTransfer.effectAllowed = 'move'; x.dataTransfer.setData('text/plain', t.id); }} onDragEnd={deja}>
      <b className="dosl">{t.abierto && t.hora && <span className="ho">{t.hora} </span>}{n}</b><small>{t.color && <Marca c={t.color} />}<span className="una">{t.maximo && <b className="t-nar">MÁX. </b>}{[tramo, quien].filter(Boolean).join(' · ')}{sin && <b className="t-ambar">{tramo && ' · '}Sin técnico</b>}</span><span className={`t-${k} fl`}>{(!a || !t.abierto) && <Ic n={me?.mal ? 'alerta' : extra ? 'rayo' : e[0]} />}{a && <b>{a}</b>}</span></small></button>
  );
}
export const ordenS = (secciones: readonly string[], porHora: boolean) => (a: Vista, b: Vista) => (porHora ? 0 : secciones.indexOf(seccionDe(a)) - secciones.indexOf(seccionDe(b))) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es', { numeric: true }) || a.id.localeCompare(b.id);

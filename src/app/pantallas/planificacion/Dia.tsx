// La hoja de un día: todo lo que hay que cubrir, por apartados, y a un lado cuánto falta y quién lo lleva.
import { useMemo, useState, type ReactNode } from 'react';
import { diaSemana, enCorto, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { fotosDe } from '../../../comun/operaciones.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { agrupa, corto, cuentaDe, cuentaEn, desdeCuando, diaCerrado, quienDe, repartoDe, SECCION, type Grupo, type Hoja as HojaD, type Seccion } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { cifraZ } from '../../../comun/vegetacion.ts';
import { Ic, Tile, type Icono } from '../../iconos.tsx';
import { ficha, puedo, trabajoDeBaja, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Ava, desdeEl, Fa, Hoja, NoCoincide, QUIETO, recuerda, situacion, useMudanza, vaTarde, VerMas } from '../../piezas.tsx';
import { abre, ve } from '../../ruta.ts';
import { usePrevistos } from '../../vivo.ts';
import { lleva } from '../comun.tsx';
import { FormTrabajo, type Clase } from '../ficha/FormTrabajo.tsx';
import { Foto, Mete } from '../ficha/Fotos.tsx';
import { PonZonas } from './PonZonas.tsx';
import type { Mando } from './Mando.tsx';
import { Extra, Tra, Varios, type Elige } from './Trabajo.tsx';

export const ICONO_S: Record<Seccion, Icono> = { extra: 'rayo', preventivos: 'escudo', incidencias: 'alerta', avisos: 'campana', mensual: 'regla', diario: 'limpio', desbroce: 'verde', vallado: 'puerta', puntual: 'llave', parte: 'foto' };
const NADA: Record<Seccion, string> = { extra: 'Ninguna', preventivos: 'Ninguno este día', incidencias: 'Ninguna este día', avisos: 'Ninguno pendiente', mensual: 'Sin control previsto este mes', diario: 'Sin tareas', desbroce: 'Sin zonas', vallado: 'Sin tramos', puntual: 'Ninguna', parte: 'Sin fotos' };
/** El botón de cada apartado y lo que abre. El control del mes no se añade a mano si ya lo hay. */
const MAS: Record<Seccion, [string, Partial<{ mod: Modulo; clase: Clase }>]> = { extra: ['Extraordinaria', { mod: 'vegetacion', clase: 'extra' }], preventivos: ['Preventivo', { mod: 'preventivos' }], incidencias: ['Incidencia', { mod: 'incidencias' }], diario: ['Tarea', { mod: 'limpieza', clase: 'tipo' }], desbroce: ['Zonas', {}], avisos: ['Aviso', { clase: 'aviso' }], vallado: ['Tramos', {}], mensual: ['Control', { mod: 'vegetacion', clase: 'tipo' }], parte: ['Fotos', { mod: 'vegetacion', clase: 'tipo' }], puntual: ['Actuación', { mod: 'vegetacion', clase: 'actuacion' }] };

/* ---------- Filas cortas: ventanas y otras pantallas ---------- */
/** Lo que se dice de un trabajo en una línea, sin huecos rellenados con «sin». */
export function detalle(t: Vista, hoy: Dia, conDia = false): string {
  const q = quienDe(t), p = t.pasada;
  return [desdeEl(t, hoy) || (conDia || (t.abierto && !t.sinFecha && (t.hasta || t.previsto) < hoy) ? enCorto(t.previsto).slice(0, 5) : t.abierto && t.hora), t.lugar, p && t.zonaId ? `${Math.round((p.m2 / (p.total || 1)) * 100)} %, ${cifraZ({ clase: t.labor === 'corte' ? 'vallado' : 'area' }, p.m2)}` : '', q || (t.abierto && t.modulo === 'incidencias' ? 'Sin técnico' : '')].filter(Boolean).join(' · ');
}
/** `fecha`: en la lista de un mismo mantenimiento lo que distingue una fila de otra es el día, no el nombre. */
export function Fila({ t, conDia, fecha }: { t: Vista; conDia?: boolean; fecha?: boolean }) {
  const s = useEstado(), e = situacion(t, s.hoy, true), dia = diaCerrado(t), d = fecha ? [t.lugar, quienDe(t)].filter(Boolean).join(' · ') : detalle(t, s.hoy, conDia);
  return <Fa id={t.id} k={e[1]} t={!fecha ? (conDia ? t.titulo : corto(t)) : `${DIAS[diaSemana(dia) - 1]!.replace(/^./, (x) => x.toUpperCase())} ${enCorto(dia)}`} s={[t.numero, d, e[2]].filter(Boolean).join(' · ')} haz={() => abre(t.id)} />;
}
/** Lo que quedó sin hacer, junto por clase. Abre la lista de días. */
export function FilaGrupo({ g, haz }: { g: Grupo<Vista>; haz: (g: Grupo<Vista>) => void }) {
  const n = g.l.length, solo = g.l[0]!;
  return n === 1 ? <Fila t={solo} conDia /> : <Fa k="rojo" t={g.t} s={`${n} sin hacer, desde el ${enCorto(desdeCuando(g.l))}`} haz={() => haz(g)} />;
}
export const HojaGrupo = ({ g, cierra }: { g: Grupo<Vista>; cierra: () => void }) => <Hoja t={g.t} sub={`${g.l.length} sin hacer`} cierra={cierra}><div className="filas">{g.l.map((t) => <Fila key={t.id} t={t} fecha />)}</div></Hoja>;

/** Los trabajos que cuentan ese día. Lo de hoy ya está en el móvil; lo demás se pide. */
export function useDia(d: Dia): { l: Vista[] | null; mal: boolean } {
  const s = useEstado(), hoy = d === s.hoy, v = usePrevistos(ficha(s)?.modulos ?? [], hoy ? null : d, d, true), T = trabajos(s);
  return useMemo(() => (hoy ? { l: s.carga === 'cargando' ? null : T, mal: s.carga === 'error' && !T.length } : { l: v.d && [...new Map([...T, ...v.d].map((t) => [t.id, t])).values()].filter((t) => !trabajoDeBaja(t.id)), mal: v.mal }), [hoy, T, v.d, v.mal, s.carga]);
}

/* ---------- La hoja ---------- */
/** Filas que se deslizan a su sitio nuevo al darlas por hechas. */
const Filas = ({ ids, children }: { ids: string[]; children: ReactNode }) => <div className="filas" ref={useMudanza(ids.join())}>{children}</div>;
const AVISOS_V = 4;
export interface PropsDia {
  dia: Dia; /** Todo lo que se sabe de ese día */ l: Vista[]; /** Los apartados de ese día, ya calculados */ h: HojaD<Vista>; /** El control del mes: se ve cualquier día, también ya cerrado */ mensual: Vista[];
  /** Con qué se queda la vista. Las cuentas no cambian */ pasa: ((t: Vista) => boolean) | null; quitaFiltros: () => void;
  mando: Mando; reabre: (t: Vista) => void; elige?: Elige | undefined; empieza: (l: Vista[]) => void;
  /** Persona con la que se queda la vista */ quien: string; ponQuien: (k: string) => void; sueltas: number;
}
export function HojaDia({ dia, l, h, mensual, pasa, quitaFiltros, mando, reabre, elige, empieza, quien, ponQuien, sueltas }: PropsDia) {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], plan = puedo('planificar', s), vigo = mods.includes('incidencias'), [crea, ponCrea] = useState<Seccion | null>(null), [pone, ponPone] = useState<'area' | 'vallado' | null>(null), [k1, ponG] = useState<string | null>(null), [todos, ponTodos] = useState(false);
  const p = { dia, mando, reabre, elige }, si = (t: Vista) => !pasa || pasa(t), G = agrupa(h.tarde.filter(si)), g = G.find((x) => x.k === k1), solos = G.filter((x) => x.l.length === 1).flatMap((x) => x.l), C = h.secciones.flatMap((x) => x.l).filter((t) => cuentaEn(t) === dia), R = repartoDe(C);
  const parte = h.secciones.find((x) => x.k === 'parte')?.l.find((t) => t.abierto);
  // El parte de trabajos es uno por día: si ya está puesto, «Fotos» las añade a ese.
  const mas = (k: Seccion) => (k === 'parte' && parte && puedo('trabajar', s) ? mando.foto(parte) : k === 'desbroce' ? ponPone('area') : k === 'vallado' ? ponPone('vallado') : ponCrea(k));
  /** A la derecha del título: añadir o, si se está eligiendo, todos los del apartado. */
  const bot = (i: Icono, t: string, aria: string, haz: () => void) => <button type="button" className="add" aria-label={aria} onClick={haz}><Ic n={i} /><span>{t}</span></button>;
  const botS = (k: Seccion, L: Vista[], nom: string) => { const A = L.filter((t) => t.abierto); return elige ? A.length > 0 && bot('elige', 'Todos', `Elegir todo en ${nom}`, () => elige.toca(A)) : plan && k !== 'extra' && (k !== 'mensual' || !L.length) && bot('mas', MAS[k][0], `Añadir en ${nom}: ${MAS[k][0]}`, () => mas(k)); };
  const S = h.secciones.map((x) => ({ ...x, l: [...x.l, ...(x.k === 'mensual' ? mensual.filter((t) => !x.l.some((y) => y.id === t.id)) : [])] })).map((x) => ({ ...x, V: x.l.filter(si) })), nada = !!pasa && !S.some((x) => x.V.length) && !G.length;
  const baja = () => { const x = document.getElementById('sin-hacer'); x?.scrollIntoView({ behavior: QUIETO.matches ? 'auto' : 'smooth', block: 'start' }); x?.querySelector<HTMLElement>('.tra button')?.focus({ preventScroll: true }); };
  const n = h.sinTecnico.length, tarde = h.tarde.length, hoy = dia === s.hoy;
  return (
    <div className="dia"><div>
      {nada && <NoCoincide uno="Ninguno" quita={quitaFiltros} />}
      {S.map(({ k, l: L, V, hechos, total }) => {
        const nom = SECCION[k];
        if (!V.length) return !pasa && k !== 'extra' && <section className="renglon" key={k} aria-label={nom}><Tile n={ICONO_S[k]} /><div><h2>{nom}</h2><p>{NADA[k]}</p></div>{!elige && plan && bot('mas', MAS[k][0], `Añadir en ${nom}: ${MAS[k][0]}`, () => mas(k))}</section>;
        // Lo que lleva días abierto va después de lo de hoy, y con muchos no tapa lo demás.
        const O = k === 'avisos' ? [...V.filter((t) => cuentaEn(t) === dia), ...V.filter((t) => cuentaEn(t) !== dia)] : V, corta = k === 'avisos' && !todos && O.length > AVISOS_V + 1, W = corta ? O.slice(0, AVISOS_V) : O;
        return <Apt key={k} i={ICONO_S[k]} t={nom} c="suelto" n={k === 'mensual' ? '' : cuentaDe(k, { l: L, hechos, total })} b={botS(k, V, nom)}>
          <Filas ids={W.map((t) => t.id)}>{W.map((t) => (k === 'extra' ? <Extra key={t.id} t={t} {...p} /> : <Tra key={t.id} t={t} {...p} />))}</Filas>
          {corta && <VerMas n={O.length - AVISOS_V} de="avisos" haz={() => ponTodos(true)} />}
          {k === 'parte' && W.map((t) => { const F = fotosDe(t); return F.length > 0 && <div className="minis" key={t.id}>{puedo('trabajar', s) && !elige && <Mete haz={() => mando.foto(t)} aria={`Añadir foto a ${t.titulo}`} />}{F.map(([id, f], i) => <Foto key={id} t={t.id} f={f} n={i + 1} abre={() => abre(t.id, 'ejecucion')} />)}</div>; })}</Apt>;
      })}
      {G.length > 0 && <div id="sin-hacer"><Apt i="hora" t="Quedó sin hacer" c="suelto" n={tarde} b={elige ? bot('elige', 'Todos', 'Elegir todo lo que quedó sin hacer', () => elige.toca(G.flatMap((x) => x.l))) : plan && !vigo && solos.length > 1 && bot('plan', 'Pasar a hoy', `Pasar a hoy ${solos.length} trabajos`, () => mando.aDia(solos, s.hoy))}>
        <Filas ids={G.map((x) => x.k)}>{G.map((x) => (x.l.length > 1 ? <Varios key={x.k} g={x} abreG={() => ponG(x.k)} {...p} /> : <Tra key={x.k} t={x.l[0]!} entero {...p} />))}</Filas></Apt></div>}
      {sueltas > 0 && !elige && <button type="button" className="b2 mas-l ancha" onClick={() => lleva('incidencias', {})}>{sueltas === 1 ? 'Otra abierta sin día puesto' : `Otras ${sueltas} abiertas sin día puesto`}</button>}
      {!vigo && dia <= s.hoy && mods.length > 1 && !elige && <button type="button" className="b2 mas-l ancha" onClick={() => { recuerda('partes', { doc: 'diario', mes: dia.slice(0, 7) }); ve('partes'); }}><Ic n="bajar" />Resumen del día</button>}</div>
      <aside className="lateral"><section className="caja falta" aria-label="Cómo va el día"><div className="fn"><b>{!h.total ? 'Nada previsto' : h.faltan ? `${h.faltan === 1 ? 'Falta' : 'Faltan'} ${h.faltan} de ${h.total}` : 'Todo hecho'}</b><span>{h.total ? `${h.hechos} ${h.hechos === 1 ? 'hecho' : 'hechos'}${hoy ? ' hoy' : ''}` : hoy ? 'Día libre' : 'Este día está libre'}</span><u><i style={{ width: `${h.total ? (h.hechos / h.total) * 100 : 0}%` }} /></u></div>
        {(n > 0 || tarde > 0) && <div className="filas ojos">{n > 0 && (plan ? <button type="button" className="ojo p-ambar" onClick={() => { empieza(h.sinTecnico); mando.tecnico(h.sinTecnico); }}><Ic n="persona" /><span>{n} sin técnico</span><span className="fl"><Ic n="der" /></span></button> : <p className="ojo p-ambar"><Ic n="persona" /><span>{n} sin técnico</span></p>)}{tarde > 0 && <button type="button" className="ojo p-rojo" onClick={baja}><Ic n="hora" /><span>{tarde} sin hacer</span><span className="fl"><Ic n="der" /></span></button>}</div>}
        {plan && n > 0 && !elige && <button type="button" className="b1 t7" onClick={() => { empieza(h.sinTecnico); mando.tecnico(h.sinTecnico); }}><Ic n="personas" />Repartir</button>}
        {plan && vigo && !elige && C.some((t) => t.abierto) && <button type="button" className="b2" onClick={() => empieza([])}><Ic n="elige" />Seleccionar</button>}</section>
        {R.length > 0 && <section className="caja gente" aria-label="Quién lleva qué"><h2>Quién lleva qué</h2>{R.map((r) => { const k = r.uid || '-'; return <button type="button" key={k} aria-pressed={quien === k} aria-label={`${r.nombre}, ${r.hechos} de ${r.total} hechos. ${quien === k ? 'Ver todo' : 'Ver solo lo suyo'}`} onClick={() => ponQuien(quien === k ? '' : k)}><Ava n={r.uid ? r.nombre : '?'} c={r.uid ? 'p' : 'p sin'} /><b className="una">{r.nombre}</b><em>{r.hechos} de {r.total}</em></button>; })}</section>}</aside>
      {crea && <FormTrabajo dia={dia} {...MAS[crea][1]} cierra={() => ponCrea(null)} />}
      {pone && <PonZonas clase={pone} dia={dia} l={l} cierra={() => ponPone(null)} />}
      {g && <HojaGrupo g={g} cierra={() => ponG(null)} />}
    </div>
  );
}
/** Los siete días de la semana, con lo que lleva cada uno. */
export function Tira({ dia, hoja, si, pon }: { dia: Dia; hoja: (d: Dia) => HojaD<Vista> | null; /** También en el móvil */ si: boolean; pon: (d: Dia) => void }) {
  const s = useEstado(), lunes = sumaDias(dia, 1 - diaSemana(dia));
  return <div className={`tira${si ? ' si' : ''}`} role="group" aria-label="Días de la semana">{Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)).map((d) => {
    const h = hoja(d), nom = `${DIAS[diaSemana(d) - 1]!.slice(0, 3).replace(/^./, (x) => x.toUpperCase())} ${Number(d.slice(8))}`, mal = !!h && d < s.hoy && h.secciones.some((x) => x.l.some((t) => cuentaEn(t) === d && vaTarde(t, s.hoy))), ok = !!h?.total && h.hechos === h.total;
    return <button type="button" key={d} aria-current={d === dia ? 'date' : undefined} aria-label={`${nom}${d === s.hoy ? ', hoy' : ''}${!h ? '' : h.total ? `, ${h.hechos} de ${h.total} hechos` : ', libre'}`} onClick={() => pon(d)}><span>{nom}</span><em className={mal ? 't-rojo' : ok ? 't-verde' : ''}>{mal ? <Ic n="alerta" /> : ok && <Ic n="ok" />}{h && (h.total ? `${h.hechos} de ${h.total}` : 'Libre')}</em><u><i style={{ width: `${h?.total ? (h.hechos / h.total) * 100 : 0}%`, ...(mal && { background: 'var(--rojo-f)' }) }} /></u></button>;
  })}</div>;
}

/* ---------- Solo para Resumen, hasta que deje de usarlas ---------- */
export const Cuadro = ({ i, t, n, mas, haz, ancho, children }: { i: Icono; t: string; n?: ReactNode; mas?: string; haz?: () => void; ancho?: boolean; children: ReactNode }) => (
  <section className={`caja aparta ${ancho ? 'ancho' : ''}`} aria-label={t}><header><Tile n={i} /><h2>{t}</h2>{n !== undefined && <b>{n}</b>}{haz && <button className="b2" onClick={haz} aria-label={`Añadir en ${t}: ${mas}`}><Ic n="mas" /><span>{mas}</span></button>}</header><div>{children}</div></section>
);
export const Avance = ({ n, de }: { n: number; de: number }) => <><i className="via" role="img" aria-label={`${n} de ${de} hechos`}><i style={{ width: `${de ? (n / de) * 100 : 0}%` }} /></i><b className="num">{n} de {de}</b></>;

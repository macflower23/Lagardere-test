// La hoja de un día: todo lo que hay que cubrir, por apartados, y a un lado cuánto falta y quién lo lleva.
import { useMemo, useState, type ReactNode } from 'react';
import { diaSemana, enCorto, mesDe, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { fotosDe } from '../../../comun/operaciones.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { agrupa, breve, corto, cuantosHechos, deNadie, desdeCuando, diaCerrado, fijoDe, OTROS, porQueSale, quedoMal, quienDe, repartoDe, SECCION, type Grupo, type Hoja as HojaD, type Reparto, type Seccion } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { cifraZ } from '../../../comun/vegetacion.ts';
import { Ic, Tile, type Icono } from '../../iconos.tsx';
import { di, ficha, opera, puedo, trabajo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Ava, desdeEl, Fa, Hoja, NoCoincide, QUIETO, situacion, Trozos, useMudanza, VerMas } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { usePrevistos } from '../../vivo.ts';
import { VerDocumento } from '../ficha/Documento.tsx';
import { FormTrabajo, type Clase } from '../ficha/FormTrabajo.tsx';
import { Foto, Mete } from '../ficha/Fotos.tsx';
import { resumenDelDia } from '../informes/diario.ts';
import { creaControl } from './crear.ts';
import { PonZonas } from './PonZonas.tsx';
import { cuantosSiguen, deshazTodo, leeDesde, nadaA, type Mando, type Nada } from './Mando.tsx';
import { Extra, Tra, Varios, type Elige } from './Trabajo.tsx';

export const ICONO_S: Record<Seccion, Icono> = { extra: 'rayo', preventivos: 'escudo', incidencias: 'alerta', avisos: 'campana', mensual: 'regla', diario: 'limpio', desbroce: 'verde', vallado: 'puerta', puntual: 'llave', parte: 'foto' };
const NADA: Record<Seccion, string> = { extra: 'Ninguna', preventivos: 'Ninguno este día', incidencias: 'Ninguna este día', avisos: 'Ninguno pendiente', mensual: 'Sin control previsto este mes', diario: 'Sin tareas', desbroce: 'Sin zonas', vallado: 'Sin tramos', puntual: 'Ninguna', parte: 'Sin fotos' };
/** El botón de cada apartado y lo que abre. El control del mes no se añade a mano si ya lo hay. */
const MAS: Record<Seccion, [string, Partial<{ mod: Modulo; clase: Clase }>]> = { extra: ['Extra', { mod: 'vegetacion', clase: 'extra' }], preventivos: ['Preventivo', { mod: 'preventivos' }], incidencias: ['Incidencia', { mod: 'incidencias' }], diario: ['Tarea', { mod: 'limpieza', clase: 'tipo' }], desbroce: ['Zonas', {}], avisos: ['Aviso', { clase: 'aviso' }], vallado: ['Tramos', {}], mensual: ['Control', { mod: 'vegetacion', clase: 'tipo' }], parte: ['Fotos', { mod: 'vegetacion', clase: 'tipo' }], puntual: ['Actuación', { mod: 'vegetacion', clase: 'actuacion' }] };

/* ---------- Filas cortas: ventanas y otras pantallas ---------- */
/** Lo que se dice de un trabajo en una línea, dato a dato y sin huecos rellenados con «sin». */
function detalle(t: Vista, hoy: Dia, conDia = false): ReactNode[] {
  const q = quienDe(t), p = t.pasada;
  return [desdeEl(t, hoy) || (conDia || (t.abierto && !t.sinFecha && (t.hasta || t.previsto) < hoy) ? enCorto(t.previsto).slice(0, 5) : t.abierto && t.hora), t.lugar, p && t.zonaId ? `${Math.round((p.m2 / (p.total || 1)) * 100)} %, ${cifraZ({ clase: t.labor === 'corte' ? 'vallado' : 'area' }, p.m2)}` : '', q || (t.abierto && t.modulo === 'incidencias' ? 'Sin técnico' : '')];
}
/** `fecha`: en la lista de un mismo mantenimiento lo que distingue una fila de otra es el día, no el nombre. */
export function Fila({ t, conDia, fecha }: { t: Vista; conDia?: boolean; fecha?: boolean }) {
  const s = useEstado(), e = situacion(t, s.hoy, true), dia = diaCerrado(t), d = fecha ? [t.lugar, quienDe(t) || (t.abierto && 'Sin técnico')] : detalle(t, s.hoy, conDia);
  return <Fa id={t.id} k={e[1]} t={!fecha ? (conDia ? t.titulo : corto(t)) : `${DIAS[diaSemana(dia) - 1]!.replace(/^./, (x) => x.toUpperCase())} ${enCorto(dia)}`} s={[t.numero, ...d, e[2]]} haz={() => abre(t.id)} />;
}
/** Lo que quedó sin hacer, junto por clase. Abre la lista de días. */
export function FilaGrupo({ g, haz }: { g: Grupo<Vista>; haz: (g: Grupo<Vista>) => void }) {
  const n = g.l.length, solo = g.l[0]!;
  return n === 1 ? <Fila t={solo} conDia /> : <Fa k="rojo" t={g.t} s={`${n} sin hacer, desde el ${enCorto(desdeCuando(g.l))}`} haz={() => haz(g)} />;
}
export const HojaGrupo = ({ g, cierra }: { g: Grupo<Vista>; cierra: () => void }) => <Hoja t={g.t} sub={`${g.l.length} sin hacer`} cierra={cierra}><div className="filas">{g.l.map((t) => <Fila key={t.id} t={t} fecha />)}</div></Hoja>;

/** Los trabajos que cuentan ese día. Lo de hoy ya está en el móvil; lo demás se pide. */
export function useDia(d: Dia): { l: Vista[] | null; mal: boolean } {
  const s = useEstado(), hoy = d === s.hoy, v = usePrevistos(ficha(s)?.modulos ?? [], hoy ? null : leeDesde(d, s.hoy), d, true), T = trabajos(s);
  // Con un módulo sin leer, lo de hoy estaría a medias.
  const falta = (ficha(s)?.modulos ?? []).some((m) => !s.leidos.includes(m));
  return useMemo(() => (hoy ? { l: s.carga === 'cargando' || falta ? null : T, mal: falta && s.carga !== 'cargando' } : { l: v.d && !v.parte && [...new Map([...T, ...v.d].map((t) => [t.id, t])).values()] || null, mal: v.mal || v.parte }), [hoy, falta, T, v.d, v.mal, v.parte, s.carga]);
}

/* ---------- La hoja ---------- */
/** Filas que se deslizan a su sitio nuevo al darlas por hechas. */
const Filas = ({ ids, children }: { ids: string[]; children: ReactNode }) => <div className="filas" ref={useMudanza(ids.join())}>{children}</div>;
/** Cuántos de los de otros días se ven sin pedir más. */
const VISTOS = 4;
/** Lo hecho de lo que hay. Acabado lo dice con el visto, no solo con el color. */
const Cuenta = ({ l }: { l: Vista[] }) => { const h = cuantosHechos(l); return l.length > 0 && <b className={h === l.length ? 't-verde' : ''}>{h === l.length && <Ic n="ok" />}{h} de {l.length}</b>; };
/** «2 de 7 · sigue 1»: lo suyo del día y lo de varios días que tiene entre manos. */
const llevaR = (r: Reparto, que = '') => [r.total > 0 && `${r.hechos} de ${r.total}${que}`, r.sigue > 0 && `${r.total ? 's' : 'S'}igue ${r.sigue}`].filter(Boolean);
const nadie = (l: Vista[]) => l.filter(deNadie);
/** Baja a un grupo de la hoja y deja el foco en su primera fila. */
const baja = (id: string) => { const x = document.getElementById(id); x?.scrollIntoView({ behavior: QUIETO.matches ? 'auto' : 'smooth', block: 'start' }); x?.querySelector<HTMLElement>('.tra button:not(.hecho)')?.focus({ preventScroll: true }); };
export interface PropsDia {
  dia: Dia; /** Todo lo que se sabe de ese día */ l: Vista[]; /** Los apartados de ese día, ya calculados */ h: HojaD<Vista>;
  /** El control del mes: se ve cualquier día, también ya cerrado */ mensual: Vista[]; /** Aún no se sabe si este mes lo tiene: no se puede ofrecer otro */ busca: 'va' | 'mal' | ''; /** Solo lo guardado, y de ese día puede faltar algo: no se dan cifras */ parte: boolean;
  /** Con qué se queda la vista */ pasa: ((t: Vista) => boolean) | null; quitaFiltros: () => void;
  mando: Mando; reabre: (t: Vista) => void; elige?: Elige | undefined; empieza: (l: Vista[]) => void;
  /** Qué se dice si no hay nada, y lo que hay del módulo que no se está viendo */ nada: Nada; verTodo: () => void;
  /** Persona con la que se queda la vista */ quien: string; ponQuien: (k: string) => void; /** Abiertas que no salen por no tener día */ sueltas: { n: number; ve: () => void };
}
export function HojaDia({ dia, l, h, mensual, busca, parte: medio, pasa, quitaFiltros, mando, reabre, elige, empieza, nada: vacio, verTodo, quien, ponQuien, sueltas }: PropsDia) {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], plan = puedo('planificar', s), vigo = mods.includes('incidencias'), [crea, ponCrea] = useState<Seccion | null>(null), [pone, ponPone] = useState<'area' | 'vallado' | null>(null), [k1, ponG] = useState<string | null>(null), [largos, ponLargos] = useState<string[]>([]), [doc, ponDoc] = useState<{ nombre: string; b: Uint8Array } | null>(null), [va, ponVa] = useState('');
  const p = { dia, mando, reabre, elige }, si = (t: Vista) => !pasa || pasa(t), G = agrupa(h.tarde.filter(si)), g = G.find((x) => x.k === k1), solos = G.filter((x) => x.l.length === 1).flatMap((x) => x.l).filter((t) => !fijoDe(t)), C = h.secciones.flatMap((x) => x.suyo), R = repartoDe(C, [...h.duran, ...h.extras]);
  // Un doble toque no lo hace dos veces.
  const una = async (que: string, f: () => Promise<void>) => { if (va) return; ponVa(que); try { await f(); } catch (e) { di((e as Error).message, 'alerta'); } finally { ponVa(''); } };
  const control = () => una('mensual', async () => { const x = await creaControl(mesDe(dia)); if (x === 'sin') ponCrea('mensual'); else if (x && x.ya) { di('El de este mes ya estaba', 'info'); abre(x.id); } else if (x) { const t = trabajo(x.id); di(`${x.nombre}: creado`, 'ok', { nombre: 'Deshacer', id: x.id, haz: () => void deshazTodo([{ id: x.id, vuelve: () => opera('baja', x.id, { motivo: 'Quitado de la planificación' }) }]) }); if (t) mando.tecnico([t]); } });
  // El parte de trabajos es uno por día: las fotos van al que haya, abierto o cerrado, y si no lo hay nace con la primera.
  const partes = h.secciones.find((x) => x.k === 'parte')?.l ?? [], parte = partes.find((t) => t.abierto) ?? partes[0];
  const mas = (k: Seccion) => (k === 'parte' && puedo('trabajar', s) ? (parte ? mando.foto(parte) : mando.fotoDe(dia)) : k === 'mensual' ? void control() : k === 'desbroce' ? ponPone('area') : k === 'vallado' ? ponPone('vallado') : ponCrea(k));
  /** A la derecha del título: añadir o, si se está eligiendo, todos los del apartado. Donde no hay nada que añadir queda el hueco, para que las cuentas caigan en la misma vertical. */
  const bot = (i: Icono, t: string, aria: string, haz: () => void) => <button type="button" className="add" aria-label={aria} onClick={haz}><Ic n={i} /><span>{t}</span></button>, hueco = plan && <span className="add" aria-hidden="true" />;
  const botS = (k: Seccion, L: Vista[], nom: string) => { const A = L.filter((t) => t.abierto); return elige ? (A.length ? bot('elige', 'Todos', `Elegir todo en ${nom}`, () => elige.toca(A)) : hueco) : plan && (k !== 'mensual' || (!L.length && !busca)) ? bot('mas', MAS[k][0], `Añadir en ${nom}: ${MAS[k][0]}`, () => mas(k)) : hueco; };
  const S = h.secciones.map((x) => { const M = x.k === 'mensual' ? [...x.l, ...mensual.filter((t) => !x.l.some((y) => y.id === t.id))] : null; return { k: x.k, suyo: (M ?? x.suyo).filter(si), otros: M ? [] : x.otros.filter(si), cuenta: x.suyo.filter(si), L: M ?? x.l }; }), nada = !!pasa && !S.some((x) => x.suyo.length + x.otros.length) && !G.length;
  // Lo que sigue abierto de otros días no entra en «Faltan», pero hay que verlo desde arriba.
  const deAntes = (k: Seccion, r: keyof typeof OTROS) => h.secciones.find((x) => x.k === k)?.otros.filter((t) => t.abierto && porQueSale(t, dia) === r) ?? [];
  const siguen = ([['avisos', 'antes', 'aviso sigue abierto', 'avisos siguen abiertos'], ['incidencias', 'marcha', 'en curso sin día', 'en curso sin día']] as const).map(([k, r, uno, varios]) => { const x = deAntes(k, r); return { k, id: `g-${k}-${r}`, n: x.length, t: `${x.length} ${x.length === 1 ? uno : varios}`, sin: nadie(x).length, l: x }; }).filter((x) => x.n), sinT = nadie(h.tarde), resto = [...siguen.flatMap((x) => nadie(x.l)), ...sinT],
    // De dónde salen: si son de varios sitios, solo se puede decir que vienen de antes.
    deResto = resto.length === sinT.length ? 'sin hacer' : resto.every((t) => t.sinFecha) ? 'en curso' : 'de antes';
  // Lo de varios días que hoy está a medias: no suma, pero ocupa. Quien no tiene técnico ya entra en «sin técnico».
  const dura = h.duran.length, enDura = h.secciones.find((x) => x.otros.some((t) => h.duran.includes(t)))?.k;
  const n = h.sinTecnico.length, tarde = h.sinHacer.length, deTarde = [h.extras.length > 0 && tarde > 1 && `${h.extras.length} ${h.extras.length === 1 ? 'extraordinaria' : 'extraordinarias'}`, sinT.length > 0 && (sinT.length === tarde ? 'Sin técnico' : `${sinT.length} sin técnico`)].filter(Boolean).join(' · '), hoy = dia === s.hoy, quedan = tarde + siguen.length + dura > 0, reparte = (x: Vista[]) => { empieza(x); mando.tecnico(x); };
  const fila = (k: Seccion, L: Vista[]) => <Filas ids={L.map((t) => t.id)}>{L.map((t) => (k === 'extra' ? <Extra key={t.id} t={t} {...p} /> : <Tra key={t.id} t={t} {...p} />))}</Filas>;
  return (
    <div className="dia">{/* Va antes que la lista: así se lee y se recorre en el orden en que se ve. */}
      <aside className="lateral"><section className="caja falta" aria-label="Cómo va el día"><div className="fn"><b>{medio ? (s.enLinea ? 'Faltan datos' : 'Sin conexión') : !h.total ? (dura ? cuantosSiguen(dura) : vacio.t === 'Libre' ? 'Nada previsto' : vacio.t) : h.faltan ? `${h.faltan === 1 ? 'Falta' : 'Faltan'} ${h.faltan} de ${h.total}` : quedan ? 'Lo del día, hecho' : 'Todo hecho'}</b><span>{medio ? 'De este día puede faltar algo' : h.total ? `${h.hechos} ${h.hechos === 1 ? 'hecho' : 'hechos'}${hoy ? ' hoy' : ''}` : dura ? 'De varios días. Nada más' : quedan ? 'Queda lo de otros días' : vacio.t !== 'Libre' ? (vacio.mas ? 'Pero el día no está libre' : 'Puede haber otros trabajos') : hoy ? 'Día libre' : 'Este día está libre'}</span>{!medio && <u><i style={{ width: `${h.total ? (h.hechos / h.total) * 100 : 0}%` }} /></u>}</div>
        {plan && n > 0 && !elige && !medio && <button type="button" className="b1 t7" onClick={() => reparte(h.sinTecnico)}><Ic n="personas" />Repartir {n} sin técnico</button>}
        {(n > 0 || quedan || !!vacio.mas) && !medio && <div className="filas ojos">{n > 0 && (plan ? <button type="button" className="ojo p-ambar m7" aria-label={`Repartir ${n} sin técnico`} onClick={() => reparte(h.sinTecnico)}><Ic n="persona" /><span>{n} sin técnico</span></button> : <p className="ojo p-ambar"><Ic n="persona" /><span>{n} sin técnico</span></p>)}
          {tarde > 0 && <button type="button" className={`ojo p-rojo${deTarde.includes(' · ') ? ' ancho' : ''}`} onClick={() => baja(h.extras.length ? 'g-extra-antes' : 'sin-hacer')}><Ic n="hora" /><span>{tarde} sin hacer{deTarde && <small>{deTarde}</small>}</span></button>}
          {siguen.map((x) => <button type="button" key={x.id} className={`ojo p-${x.sin ? 'ambar' : 'gris'} ancho`} onClick={() => baja(x.id)}><Ic n={ICONO_S[x.k]} /><span>{x.t}{x.sin > 0 && <small>{x.sin === x.n ? 'Sin técnico' : `${x.sin} sin técnico`}</small>}</span></button>)}
          {enDura && <button type="button" className="ojo p-azul ancho" onClick={() => baja(`g-${enDura}-dura`)}><Ic n="plan" /><span>{cuantosSiguen(dura)} otros días</span></button>}
          {vacio.mas && <button type="button" className="ojo mas-o ancho" aria-label={`Además, ${vacio.mas} ${hoy ? 'hoy' : 'ese día'}. Ver todo`} onClick={verTodo}><Ic n={vacio.mod === 'preventivos' || vacio.mod === 'incidencias' ? ICONO_S[vacio.mod] : 'plan'} /><span>Además, {vacio.mas}</span><Ic n="der" /></button>}
          {plan && !n && resto.length > 0 && !elige && <button type="button" className="b2 ancho" onClick={() => reparte(resto)}><Ic n="personas" />Repartir {resto.length} {deResto}</button>}</div>}
        {plan && vigo && !elige && [...h.secciones.flatMap((x) => x.l), ...h.tarde].some((t) => t.abierto) && <button type="button" className="b2 t7" data-elegir onClick={() => empieza([])}><Ic n="elige" />Seleccionar</button>}</section>
        {R.length > 0 && <section className="caja gente" aria-label="Quién lleva qué"><h2>Quién lleva qué</h2><div>{R.map((r) => { const k = r.uid || '-'; return <button type="button" key={k} aria-pressed={quien === k} aria-label={`${r.nombre}${medio ? '' : `, ${llevaR(r, ' hechos').join(' · ')}`}. ${quien === k ? 'Ver todo' : 'Ver solo lo suyo'}`} onClick={() => ponQuien(quien === k ? '' : k)}><Ava n={r.uid ? r.nombre : '?'} c={r.uid ? 'p' : 'p sin'} /><span><b className="dosl">{breve(r.nombre)}</b>{!medio && <Trozos l={llevaR(r)} />}</span></button>; })}</div></section>}</aside>
      <div>
      {nada && <NoCoincide uno="Ninguno" quita={quitaFiltros} />}
      {S.map(({ k, suyo, otros, cuenta, L }) => {
        const nom = SECCION[k];
        if (!suyo.length && !otros.length) return !pasa && <section className="renglon" key={k} aria-label={nom}><Tile n={ICONO_S[k]} /><div><h2>{nom}</h2><p>{medio && k !== 'mensual' ? 'Sin datos guardados' : k !== 'mensual' || !busca ? NADA[k] : busca === 'va' ? 'Buscando el de este mes' : 'No se ha podido comprobar'}</p></div>{elige ? hueco : botS(k, [], nom)}</section>;
        return <Apt key={k} i={ICONO_S[k]} t={nom} c="suelto" n={medio ? '' : <Cuenta l={cuenta} />} b={botS(k, L.filter(si), nom)}>
          {suyo.length > 0 && fila(k, suyo)}
          {k === 'parte' && suyo.map((t) => { const F = fotosDe(t); return F.length > 0 && <div className="minis" key={t.id}>{puedo('trabajar', s) && !elige && <Mete haz={() => mando.foto(t)} aria={`Añadir foto a ${t.titulo}`} />}{F.map(([id, f], i) => <Foto key={id} t={t.id} f={f} n={i + 1} abre={() => abre(t.id, 'ejecucion')} />)}</div>; })}
          {/* Lo de otros días va aparte, con su título y su cuenta. Con muchos no tapa lo demás. */}
          {(Object.keys(OTROS) as (keyof typeof OTROS)[]).map((r) => { const O = otros.filter((t) => porQueSale(t, dia) === r), id = `g-${k}-${r}`, corta = O.length > VISTOS + 1 && !elige && !largos.includes(id); return O.length > 0 && <div className="de-otros" id={id} key={r}><h3>{OTROS[r]}{!medio && ` · ${O.length}`}</h3>{fila(k, corta ? O.slice(0, VISTOS) : O)}{corta && <VerMas n={O.length - VISTOS} haz={() => ponLargos([...largos, id])} />}</div>; })}</Apt>;
      })}
      {G.length > 0 && <div id="sin-hacer"><Apt i="hora" t="Quedó sin hacer" c="suelto" n={medio ? '' : G.reduce((a, x) => a + x.l.length, 0)} b={elige ? bot('elige', 'Todos', 'Elegir todo lo que quedó sin hacer', () => elige.toca(G.flatMap((x) => x.l))) : plan && !vigo && solos.length > 1 ? bot('plan', 'Pasar a hoy', `Pasar a hoy ${solos.length} trabajos`, () => mando.aDia(solos, s.hoy)) : hueco}>
        <Filas ids={G.map((x) => x.k)}>{G.map((x) => (x.l.length > 1 ? <Varios key={x.k} g={x} abreG={() => ponG(x.k)} {...p} /> : <Tra key={x.k} t={x.l[0]!} entero {...p} />))}</Filas></Apt></div>}
      {sueltas.n > 0 && !elige && <button type="button" className="b2 mas-l ancha" onClick={sueltas.ve}>{sueltas.n === 1 ? 'Otra abierta sin día puesto' : `Otras ${sueltas.n} abiertas sin día puesto`}</button>}
      {!vigo && mods.length > 1 && !elige && <button type="button" className="b2 mas-l ancha" aria-busy={va === 'pdf' || undefined} onClick={() => void una('pdf', async () => ponDoc(await resumenDelDia(dia, mods)))}><Ic n="doc" />{va === 'pdf' ? 'Preparando' : 'Resumen del día'}</button>}</div>
      {crea && <FormTrabajo dia={dia} {...MAS[crea][1]} cierra={() => ponCrea(null)} />}
      {pone && <PonZonas clase={pone} dia={dia} l={l} cierra={() => ponPone(null)} />}
      {g && <HojaGrupo g={g} cierra={() => ponG(null)} />}
      {doc && <VerDocumento a={{ archivo: '', nombre: doc.nombre, tipo: 'application/pdf' }} ya={doc.b} cierra={() => ponDoc(null)} />}
    </div>
  );
}
/** Los siete días de la semana, con lo que lleva cada uno. */
export function Tira({ dia, nada, hoja, si, pon }: { dia: Dia; nada: (d: Dia) => Nada; hoja: (d: Dia) => HojaD<Vista> | null; /** También en el móvil */ si: boolean; pon: (d: Dia) => void }) {
  const s = useEstado(), lunes = sumaDias(dia, 1 - diaSemana(dia));
  return <div className={`tira${si ? ' si' : ''}`} role="group" aria-label="Días de la semana">{Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)).map((d) => {
    const h = hoja(d), nom = `${DIAS[diaSemana(d) - 1]!.slice(0, 3).replace(/^./, (x) => x.toUpperCase())} ${Number(d.slice(8))}`, mal = !!h && quedoMal(h.secciones.flatMap((x) => x.suyo), d, s.hoy), ok = !!h?.total && h.hechos === h.total, k = h?.total ? 0 : (h?.duran.length ?? 0), [corto, num] = nom.split(' '), z = nada(d);
    return <button type="button" key={d} aria-current={d === dia ? 'date' : undefined} aria-label={`${nom}${d === s.hoy ? ', hoy' : ''}${!h ? '' : h.total ? `, ${h.hechos} de ${h.total} hechos${mal ? ', quedó sin acabar' : ''}` : k ? `, ${cuantosSiguen(k)} de varios días` : `, ${nadaA(z)}`}`} onClick={() => pon(d)}><span>{corto} <b>{num}</b></span><em className={mal ? 't-rojo' : ok ? 't-verde' : ''}>{mal ? <Ic n="alerta" /> : ok && <Ic n="ok" />}{h && (h.total ? <><span className="largo">{h.hechos} de {h.total}</span><span className="corto">{h.hechos}/{h.total}</span></> : k ? cuantosSiguen(k) : <><span className="largo">{z.c ? `+${z.c}` : z.uno}</span><span className="corto">{z.c ? `+${parseInt(z.c)}` : z.cero}</span></>)}</em><u><i style={{ width: `${h?.total ? (h.hechos / h.total) * 100 : 0}%`, ...(mal && { background: 'var(--rojo-f)' }) }} /></u></button>;
  })}</div>;
}

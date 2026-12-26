// Cada mantenimiento: cada cuánto toca, cuándo se hizo, cuándo vuelve a tocar y qué quedó sin hacer. `#/mantenimientos/m:<id>` abre su detalle.
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { enCorto, enLargo, type Dia } from '../../../comun/fechas.ts';
import { responde, type Bloque, type Tipo } from '../../../comun/fichas.ts';
import { estaAtrasado } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { quienDe } from '../../../comun/plan.ts';
import { horizonte, nombreRegla, ubicacion, veces, type Serie } from '../../../comun/series.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { sinLeer, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Busca, cuantos, Datos, enPuestos, Fallida, Fase, flechas, Hoja, Hueco, llano, Menu, Nadie, NoCoincide, NoEsta, Panel, Pes, Pil, Puestos, useRecuerdo, usePes, Vacio, VentanaFiltros, Vis, type FiltroF, type Filtros } from '../../piezas.tsx';
import { abre, cierra, useRuta, ve } from '../../ruta.ts';
import { usaOrden } from '../comun.tsx';
import { buscaEnHistorico } from '../informes/Historico.tsx';
import { Fila } from '../planificacion/Dia.tsx';
import { cadencia, cuenta, entre, iconoDe, useMantenimientos } from './datos.ts';
import { useSitioDePes } from '../../piezas/sitio.ts';
import { HojaTipo } from './Fichas.tsx';
import { HojaSerie, lineaSerie, useFestivos } from './Repetir.tsx';

const ULTIMAS = 4;
/** En los móviles «Buscar mantenimiento…» no cabe al lado de «Filtros · 2». */
const ESTRECHO = matchMedia('(max-width:430px)'), oyeE = (f: () => void) => { ESTRECHO.addEventListener('change', f); return () => ESTRECHO.removeEventListener('change', f); };
/** Las últimas veces que se hizo cada uno. Vacío, cargando; null, no ha llegado: decir «Nunca» sería mentira. */
function useUltimos(ids: { id: string; modulo: Modulo }[]): Record<string, Trabajo[] | null | undefined> {
  const s = useEstado(), k = `${s.ap}|${s.enLinea}|${ids.map((x) => x.id).join()}`, [v, pon] = useState<{ ap: string; l: Record<string, Trabajo[] | null> }>({ ap: '', l: {} });
  useEffect(() => {
    let vive = true;
    void Promise.all(ids.map(async (x) => {
      const r = await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', x.modulo), where('tipo', '==', x.id), where('estado', '==', 'completado'), orderBy('previsto', 'desc'), limit(ULTIMAS))).catch(() => null);
      return [x.id, !r || (r.empty && r.metadata.fromCache) ? null : r.docs.map((d) => d.data() as Trabajo)] as const;
    })).then((l) => vive && pon((a) => ({ ap: s.ap, l: Object.fromEntries(l.map(([id, x]) => [id, x ?? (a.ap === s.ap ? a.l[id] ?? null : null)])) })));
    return () => { vive = false; };
  }, [k]);
  return v.ap === s.ap ? v.l : {};
}
interface Mant { t: Tipo; S: Serie[]; falta: Vista[]; ultimos: Vista[] | null | undefined; proximo: Dia | null }
const diaDeHecho = (t: Trabajo) => t.completado?.dia ?? t.previsto;
/** El programa: de cada ficha en uso, sus series, lo que quedó atrás, lo último hecho y lo siguiente que toca. */
function usePrograma(T: Tipo[], S: Serie[]): Mant[] {
  const s = useEstado(), fest = useFestivos()?.dias ?? {}, A = trabajos(s), act = T.filter((t) => t.activo), ult = useUltimos(act);
  return act.map((t) => {
    const suyas = S.filter((x) => x.tipo === t.id), mios = A.filter((x) => x.tipo === t.id), abiertos = mios.filter((x) => x.abierto && x.previsto >= s.hoy).map((x) => x.previsto), regla = suyas.map((x) => veces(x.regla, x.desde, horizonte(s.hoy), fest).find((v) => v.dia > s.hoy)?.dia).filter((x): x is Dia => !!x);
    // Lo que se acaba de completar ya está en el móvil: manda sobre lo que se leyó al entrar.
    const aqui = mios.filter((x) => x.estado === 'completado'), dl = ult[t.id], ya = new Set(mios.map((x) => x.id)), ultimos = dl || aqui.length ? [...aqui, ...(dl ?? []).filter((x) => !ya.has(x.id) && !x.baja).map((x) => ({ ...x, porEnviar: 0, rechazados: 0 }))].sort((a, b) => diaDeHecho(b).localeCompare(diaDeHecho(a))).slice(0, ULTIMAS) : dl;
    return { t, S: suyas, falta: mios.filter((x) => estaAtrasado(x, s.hoy)).sort((a, b) => a.previsto.localeCompare(b.previsto)), ultimos, proximo: [...abiertos, ...regla].sort()[0] ?? null };
  });
}
type Grupo = 'falta' | 'hoy' | 'bien' | 'sin';
const grupo = (m: Mant, hoy: Dia): Grupo => (m.falta.length ? 'falta' : m.proximo === hoy ? 'hoy' : m.S.length || m.proximo ? 'bien' : 'sin');
const GRUPO: Record<Grupo, [t: string, c: string, i: Icono]> = { falta: ['Con días sin hacer', 'rojo', 'alerta'], hoy: ['Toca hoy', 'ambar', 'hora'], bien: ['Al día', 'verde', 'ok'], sin: ['Sin repetición', 'gris', 'pausa'] };
/** Para filtrar, «Toca hoy» son todos los que tocan hoy, también los que además arrastran días. En el Kanban cada uno sale una sola vez. */
const es = (m: Mant, g: string, hoy: Dia) => (g === 'hoy' ? m.proximo === hoy : grupo(m, hoy) === g);
const GRUPOS = Object.keys(GRUPO) as Grupo[];
const Situacion = ({ m, hoy }: { m: Mant; hoy: Dia }) => { const g = grupo(m, hoy); return <Pil c={GRUPO[g][1]} i={GRUPO[g][2]}>{g === 'falta' ? `${m.falta.length} sin hacer` : GRUPO[g][0]}</Pil>; };
const Espera = () => <span className="hue mt-esp" role="status" aria-label="Cargando" />;
const ultima = (m: Mant) => { const u = m.ultimos?.[0]; return u ? enCorto(diaDeHecho(u)) : m.ultimos ? 'Nunca' : m.ultimos === null ? 'Sin dato' : <Espera />; };
const proxima = (m: Mant, hoy: Dia) => (m.proximo === hoy ? 'Hoy' : m.proximo ? enCorto(m.proximo) : 'Sin fecha');
const quienes = (m: Mant) => [...new Set(m.S.flatMap((x) => Object.values(x.tecnicos)))];
const sinQuien = (m: Mant) => m.S.some((x) => !Object.keys(x.tecnicos).length);

const vacio: Filtros = { orden: '' };
type Cmp = (a: Mant, b: Mant) => number;
const nombre: Cmp = (a, b) => a.t.nombre.localeCompare(b.t.nombre, 'es'), fecha: Cmp = (a, b) => (a.proximo ?? '9').localeCompare(b.proximo ?? '9');
const ORDEN: Record<string, Cmp> = {
  '': (a, b) => b.falta.length - a.falta.length || fecha(a, b) || nombre(a, b), nombre, proxima: (a, b) => fecha(a, b) || nombre(a, b),
  // El que hace más que no se hace, primero.
  ultima: (a, b) => { const d = (m: Mant) => (m.ultimos?.[0] ? diaDeHecho(m.ultimos[0]) : ''); return d(a).localeCompare(d(b)) || nombre(a, b); },
};

export function Mantenimientos() {
  const s = useEstado(), r = useRuta(), { mods, T, S, listo, mal } = useMantenimientos(), M = usePrograma(T, S), [q, ponQ] = useRecuerdo('mant-q', ''), [f, ponF] = useRecuerdo<Filtros>('mant-f', vacio), [vista, ponVista] = useRecuerdo<'reja' | 'kanban'>('vista-mantenimientos', 'reja'), [pleg, ponPleg] = useRecuerdo<string[]>('mant-pleg', []), [pes, ponPes] = useRecuerdo<Pest>('mant-pes', 'datos');
  const [filtra, ponFiltra] = useState(false), [ed, ponEd] = useState<Tipo | null>(null), [se, ponSe] = useState<Serie | null>(null), estrecho = useSyncExternalStore(oyeE, () => ESTRECHO.matches);
  const id = r[1]?.startsWith('m:') ? r[1].slice(2) : '', x = M.find((m) => m.t.id === id), gente = [...new Set(M.flatMap(quienes))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es')), n = (g: Grupo) => M.filter((m) => es(m, g, s.hoy)).length;
  const campos: FiltroF[] = [
    { k: 'sit', t: 'Situación', ops: [['', 'Todas'], ...GRUPOS.map((g) => [g, `${GRUPO[g][0]} (${n(g)})`] as const)] },
    ...(mods.length > 1 ? [{ k: 'mod', t: 'Módulo', ops: [['', 'Todos'], ...mods.map((m) => [m, MODULO[m].nombre] as const)] as const }] : []),
    { k: 'tec', t: 'Técnico', ops: [['', 'Todos'], ['-', 'Sin técnico'], ...gente.map((g) => [g, g] as const)] },
    { k: 'orden', t: 'Ordenar', orden: true, ops: [['', 'Lo que más urge'], ['nombre', 'Nombre'], ['proxima', 'Próxima fecha'], ['ultima', 'Última vez']] },
  ];
  const pasa = (v: Filtros) => M.filter((m) => (!v.sit || es(m, v.sit, s.hoy)) && (!v.mod || m.t.modulo === v.mod) && (!v.tec || (v.tec === '-' ? sinQuien(m) : quienes(m).includes(v.tec))) && llano([m.t.nombre, m.t.lugar, ...(m.t.ciclo?.lugares ?? []), ...m.S.map((y) => y.lugar), ...m.S.map((y) => y.titulo), ...quienes(m), cadencia(m.S)].join(' ')).includes(llano(q.trim())));
  const V = pasa(f).sort(ORDEN[f.orden ?? ''] ?? ORDEN['']), limpia = () => { ponQ(''); ponF({ ...vacio, orden: f.orden ?? '' }); };
  // Si se retira la ficha estando su detalle abierto, se cierra con ella.
  const visto = useRef('');
  useEffect(() => { if (x) visto.current = id; else if (id && !ed && listo && s.carga !== 'cargando' && visto.current === id) cierra(); });
  // Al abrir uno de sus trabajos, «‹ ›» pasa por los de esta lista.
  const lista = useRef<string[]>([]);
  if (x) lista.current = (pes === 'hechos' ? x.ultimos ?? [] : x.falta).map((t) => t.id);
  usaOrden(lista.current);
  const Carta = (m: Mant) => (
    <button type="button" className="man" key={m.t.id} data-k={m.t.id} onClick={() => { ponPes('datos'); abre(`m:${m.t.id}`); }}><span className="ar"><span className="gi"><Ic n={iconoDe(m.t.nombre)} /></span><Situacion m={m} hoy={s.hoy} /></span><h3 title={m.t.nombre}><span className="dosl">{m.t.nombre}</span></h3>
      <p className="cada"><Ic n="repite" /><span className="dosl">{cadencia(m.S)}</span></p><dl><div><dt>Última vez</dt><dd>{ultima(m)}</dd></div><div><dt>Próxima</dt><dd>{proxima(m, s.hoy)}</dd></div></dl></button>
  );
  if (mal || sinLeer(s)) return <Fallida t="No se han podido cargar los mantenimientos">Comprueba la conexión. No significa que no haya ninguno.</Fallida>;
  if (!listo || s.carga === 'cargando') return <><Hueco altos={[68, 58]} /><Hueco c="reja mt-hue" altos={Array(8).fill(236)} /></>;
  return (
    <><Busca hay={V.length} v={q} pon={ponQ} que="Buscar mantenimiento…" {...(estrecho && { corto: 'Buscar…' })} n={cuantos(campos, f)} filtros={() => ponFiltra(true)} />
      <Puestos l={enPuestos(campos, f, ponF)} todo={() => ponF({ ...vacio, orden: f.orden ?? '' })} />
      <Vis v={vista} pon={ponVista} ops={[['reja', 'Cuadrícula', 'grid'], ['kanban', 'Kanban', 'kanban']]} />
      {!M.length ? <Vacio i="repite" t="Todavía no hay mantenimientos" b="Ir a Fichas" haz={() => ve('fichas')}>Cada uno sale de su ficha: qué mirar, qué medir y qué fotografiar. Crea la primera en Configuración.</Vacio>
        : !V.length ? <NoCoincide uno="Ninguno" quita={limpia} />
          : vista === 'reja' ? <><h2 className="sr">Lista de mantenimientos</h2><div className="reja" role="group" aria-label="Mantenimientos" onKeyDown={flechas}>{V.map(Carta)}</div></>
            : <div className="mt-kan">{GRUPOS.map((g, i) => { const l = V.filter((m) => grupo(m, s.hoy) === g), ab = !pleg.includes(g); return <section key={g} aria-label={GRUPO[g][0]}><h2><Fase i={i + 1} t={GRUPO[g][0]} n={l.length} k={GRUPO[g][1]} abierta={ab} toca={() => ponPleg(ab ? [...pleg, g] : pleg.filter((y) => y !== g))} /></h2>{ab && (l.length ? <div className="reja" onKeyDown={flechas}>{l.map(Carta)}</div> : <Nadie>Ninguno en este grupo</Nadie>)}</section>; })}</div>}
      {filtra && <VentanaFiltros campos={campos} v={f} pon={ponF} vacio={vacio} cuenta={(v) => pasa(v).length} cierra={() => ponFiltra(false)} />}
      {x && <Detalle key={x.t.id} m={x} v={pes} pon={ponPes} edita={() => ponEd(x.t)} plan={ponSe} />}
      {id && !x && visto.current !== id && <Hoja conRuta c="auto" t="Mantenimiento" cierra={cierra}><NoEsta ruta={`tipos/${id}`} id={`m:${id}`}>Puede que se haya retirado. Las fichas retiradas están en Configuración › Fichas.</NoEsta></Hoja>}
      {ed && <HojaTipo t={ed} mods={mods} series={S.filter((y) => y.tipo === ed.id).length} cierra={() => ponEd(null)} />}
      {se && T.find((t) => t.id === se.tipo) && <HojaSerie serie={se} tipo={T.find((t) => t.id === se.tipo)!} cierra={() => ponSe(null)} />}</>
  );
}

type Pest = 'datos' | 'falta' | 'hechos';
/** Qué se pide en cada renglón de «Qué se hace». */
const PIDE: Partial<Record<Bloque['clase'], [Icono, (b: Bloque) => string]>> = {
  numero: ['regla', entre], sino: ['ok', (b) => (b.donde ? 'Sí o no, y dónde' : 'Sí o no')], comprobar: ['ok', () => 'Bien o mal'], corto: ['nota', () => 'Una respuesta corta'], largo: ['nota', () => 'Una explicación'],
  elige: ['lista', (b) => b.opciones?.join(', ') || 'Una opción'], foto: ['foto', () => 'Una foto'], material: ['caja', () => 'Lo que se pone y dónde'], tabla: ['lista', (b) => `Una tabla de ${cuenta(b.filas?.length ?? 0, 'fila')}`],
};
const Hace = ({ b }: { b: Bloque }) => { const [i, dice] = PIDE[b.clase]!; return <li><span className="t-mut"><Ic n={b.clase === 'numero' && /[°º]/.test(b.unidad ?? '') ? 'calor' : i} /></span><span><b>{b.texto || { foto: 'Foto', material: 'Material', tabla: 'Tabla' }[b.clase as string]}</b><small>{dice(b)}{b.opcional ? ' · Opcional' : ''}</small></span></li>; };

function Detalle({ m, v, pon, edita, plan }: { m: Mant; v: Pest; pon: (v: Pest) => void; edita: () => void; plan: (x: Serie) => void }) {
  const s = useEstado(), id = usePes(), [menu, ponMenu] = useState<HTMLElement | null>(null), t = m.t, hechos = m.ultimos ?? [], que = t.bloques.filter((b) => PIDE[b.clase] && !b.oculto && (responde(b) || b.clase === 'foto' || b.clase === 'material' || b.clase === 'tabla'));
  const de = (l: string[]) => [...new Set(l.filter(Boolean))].join(' y '), quien = m.S.length ? [...quienes(m), ...(sinQuien(m) ? ['sin técnico'] : [])].join(', ').replace(/^./, (x) => x.toUpperCase()) : quienDe(hechos[0] ?? { tecnicos: {} }) || 'Sin técnico';
  useSitioDePes(id, v, t.id);
  return (
    <><Hoja conRuta t={t.nombre} sub={`${MODULO[t.modulo].uno} · ${cadencia(m.S)}`} cierra={cierra} fijo={<Pes id={id} nombre="Apartados" v={v} pon={pon} ops={[['datos', 'Datos'], ['falta', `Sin hacer ${m.falta.length}`], ['hechos', `Hechos${m.ultimos ? ` ${hechos.length}` : ''}`]]} />}
      pie={<><button type="button" className="b2 mt-cp" onClick={edita}><Ic n="lapiz" />Editar ficha</button>{m.S.length > 0 && <button type="button" className="b1 mt-cp" {...(m.S.length > 1 && { 'aria-haspopup': 'menu' })} onClick={(e) => (m.S.length > 1 ? ponMenu(e.currentTarget) : plan(m.S[0]!))}><Ic n="plan" />Cambiar el plan</button>}</>}>
      <Panel id={id} k="datos" v={v}>
        <Apt i="plan" t="Cuándo toca" c="filas"><Datos l={[...(m.S.length ? m.S.map((x, i): [string, string] => [i ? 'Y también' : 'Se repite', nombreRegla(x.regla)]) : [['Se repite', 'No se repite'] as [string, string]]), !!de(m.S.map((x) => x.hora)) && ['Hora', de(m.S.map((x) => x.hora))], ['Última vez', ultima(m)], ['Próxima', m.proximo === s.hoy ? <Pil c="ambar" i="hora">Toca hoy</Pil> : m.proximo ? enLargo(m.proximo) : 'Sin fecha']]} /></Apt>
        <Apt i="lugar" t="Dónde y quién" c="filas"><Datos l={[t.ciclo ? ['Hoy toca', ubicacion(t.ciclo, s.hoy) || 'Sin lugar'] : ['Lugar', de(m.S.map((x) => x.lugar)) || t.lugar || 'Sin lugar'], ['Técnico', quien]]} /></Apt>
        {que.length > 0 && <Apt i="regla" t="Qué se hace" n={que.length} c="filas"><ul className="panel pasos mt-hace">{que.map((b) => <Hace key={b.id} b={b} />)}</ul></Apt>}</Panel>
      <Panel id={id} k="falta" v={v}>{m.falta.length ? <div className="filas" onKeyDown={flechas}>{m.falta.map((x) => <Fila key={x.id} t={x} fecha />)}</div> : <Nadie>Nada pendiente de días anteriores</Nadie>}</Panel>
      <Panel id={id} k="hechos" v={v}>{hechos.length ? <><div className="filas" onKeyDown={flechas}>{hechos.map((x) => <Fila key={x.id} t={x} fecha />)}</div><button type="button" className="b2 mas-l ancha" onClick={() => { buscaEnHistorico(s.ap, t.modulo, t.nombre, s.hoy); ve('historico'); }}><Ic n="libro" />Ver más en el histórico</button></>
        : m.ultimos === undefined ? <Hueco altos={[60, 60, 60, 60]} /> : <Nadie>{m.ultimos ? 'Todavía no se ha hecho ninguna vez' : 'No se ha podido cargar. Hace falta conexión.'}</Nadie>}</Panel>
    </Hoja>
      {menu && <Menu t="¿Qué serie cambias?" junto={menu} cierra={() => ponMenu(null)} l={m.S.map((x) => ({ t: [x.titulo, lineaSerie(x)].filter(Boolean).join(': '), haz: () => plan(x) }))} />}</>
  );
}

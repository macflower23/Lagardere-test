// La lista de actuaciones que comparten Incidencias, Preventivos, Desbroce y Avisos: total que filtra, flujo, buscar, vistas y tarjetas.
// Cada pestaña solo dice qué entra, cómo se cuenta y en qué grupos se reparte.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Dia } from '../../../comun/fechas.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { agrupa, quienDe, type Grupo } from '../../../comun/plan.ts';
import type { Estado as EstadoT } from '../../../comun/tipos.ts';
import type { Icono } from '../../iconos.tsx';
import { useEstado, type Vista } from '../../nucleo.ts';
import { Busca, cuantos, enPuestos, Fase, Hueco, ListaLarga, Nadie, NoCoincide, Parcial, Puestos, QUIETO, Total, useRecuerdo, Vacio, vaTarde, VentanaFiltros, Vis, type Filtros, type FiltroF, type PropsAct } from '../../piezas.tsx';
import { Actuacion, coincide, LISTA, masNuevo, sinCarga, usaOrden, type EnLista } from '../comun.tsx';
import { NOMBRE_E, puedeMover, useCambio } from '../estados.tsx';
import { Planificacion } from '../planificacion/Planificacion.tsx';
import { Flujo, type PasoF } from './Flujo.tsx';

/** Una celda del total: con qué se queda y de qué color va su cifra. */
export interface CeldaL { k: string; t: string; c?: string; si: (t: Vista) => boolean }
/** Un grupo del Kanban. Con `estado`, las flechas llevan al de al lado; con `paso`, un botón con lo siguiente. */
export interface GrupoL { k: string; t: string; c: string; si: (t: Vista) => boolean; estado?: EstadoT; paso?: { t: string; i: Icono; haz: (t: Vista) => void; si?: boolean } }
export interface PropsL {
  /** `lista-<clave>` y `vista-<clave>` guardan lo elegido */ clave: string; /** «Incidencias», «incidencia», «Ninguna» */ nombre: string; uno: string; ninguna: 'Ninguna' | 'Ninguno'; l: Vista[];
  tipos: CeldaL[]; estados: CeldaL[]; /** Columnas del total en móvil */ m: number; grupos: GrupoL[]; /** Menor sale antes */ peso: (t: Vista) => number;
  flujo: { s: string; l: readonly PasoF[] }; vacio: { i: Icono; t: string; s: string; b?: string; haz?: () => void };
  /** Preventivos: de qué mes son, entre el flujo y el buscador */ mes?: ReactNode; /** Lo que va en lugar de la lista si aún no se sabe qué hay ese mes */ falta?: ReactNode; /** Solo hay trozos guardados: la lista sale, las cifras no */ parte?: boolean;
  /** Con vista Calendario, y con qué filtro se abre */ calendario?: Modulo; /** Los que llevan «Solo MÁXIMO» */ maximo?: boolean; /** Un aviso no se atrasa */ sinTarde?: boolean;
  /** Lo que lleva la tarjeta en lugar del sitio y la zona */ chips?: (t: Vista) => ReactNode; /** En «Lo urgente», lo que se repite va en una sola tarjeta */ junta?: { si: (t: Vista) => boolean; pinta: (g: Grupo<Vista>) => ReactNode };
}
type VistaL = 'lista' | 'kanban' | 'calendario';
const ORDENES: readonly (readonly [string, string])[] = [['', 'Lo urgente'], ['fecha', 'Fecha prevista'], ['numero', 'Número'], ['lugar', 'Lugar']];
const compara: Record<string, (a: Vista, b: Vista) => number> = { fecha: (a, b) => a.previsto.localeCompare(b.previsto), numero: (a, b) => (a.numero ?? '').localeCompare(b.numero ?? '', 'es', { numeric: true }), lugar: (a, b) => a.lugar.localeCompare(b.lugar, 'es') };
const opciones = (l: string[], todas: string) => [['', todas], ...[...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map((x) => [x, x] as const)] as const;

export function Listado({ clave, nombre, uno, ninguna, l, tipos, estados, m, grupos, peso, flujo, vacio, mes, falta, parte = false, calendario, maximo, sinTarde, chips, junta }: PropsL) {
  const s = useEstado(), espera = sinCarga(s), [e, ponE] = useRecuerdo<EnLista>(`lista-${clave}`, LISTA), [vista, ponVista] = useRecuerdo<VistaL>(`vista-${clave}`, 'lista'), [pleg, ponPleg] = useRecuerdo<string[]>(`pleg-${clave}`, []), [filtra, ponFiltra] = useState(false), { cambia, menu, capa } = useCambio(), movida = useRef<{ id: string; de: string; en: number; a: 'sube' | 'baja' | ''; tecla: boolean } | null>(null), caja = useRef<HTMLDivElement>(null);
  const cumple = (t: Vista, f: Filtros) => (!f.categoria || t.categoria === f.categoria) && (!f.sitio || t.lugar === f.sitio || t.zona === f.sitio) && (!f.tecnico || (f.tecnico === '-' ? !Object.keys(t.tecnicos).length : quienDe(t).split(', ').includes(f.tecnico) || Object.values(t.tecnicos).includes(f.tecnico))) && (!f.maximo || t.maximo) && (!f.tarde || vaTarde(t, s.hoy)) && (!f.dia || (t.abierto && !!t.sinFecha && (f.dia === 'no' || t.estado !== 'curso')));
  const una = (de: CeldaL[]) => { const c = de.find((x) => e.celdas.includes(x.k)); return c ? c.si : () => true; }, enCelda = [una(tipos), una(estados)], pasa = (t: Vista, f = e.f) => enCelda.every((si) => si(t)) && cumple(t, f) && (!e.q.trim() || coincide(t, e.q));
  const sentido = e.f.sentido ? -1 : 1, por = compara[e.f.orden ?? ''], V = l.filter((t) => pasa(t)).sort((a, b) => sentido * (por ? por(a, b) : peso(a) - peso(b)) || masNuevo(a, b)), K = vista === 'kanban' ? grupos.map((g) => ({ g, l: V.filter(g.si) })) : [];
  usaOrden(vista === 'kanban' ? K.flatMap((x) => x.l.map((t) => t.id)) : vista === 'lista' ? V.map((t) => t.id) : null);
  // Con el teclado, el foco va con la tarjeta a su grupo nuevo y la lista la sigue: se puede volver a pulsar la misma flecha.
  useEffect(() => {
    const m = movida.current, g = m && K.find((x) => x.l.some((t) => t.id === m.id))?.g.k;
    if (!m || g === m.de) return;
    movida.current = null;
    const x = caja.current?.querySelector<HTMLElement>(`[data-k="${m.id}"]`), F = [...(x?.querySelectorAll<HTMLButtonElement>('.flecha button') ?? [])];
    if (!m.tecla || !x || Date.now() - m.en > 60_000) return;
    (F.find((b, i) => !b.disabled && i === (m.a === 'baja' ? 1 : 0)) ?? F.find((b) => !b.disabled) ?? x.querySelector<HTMLElement>('.num'))?.focus({ preventScroll: true });
    x.scrollIntoView({ block: 'center', behavior: QUIETO.matches ? 'auto' : 'smooth' });
  });
  // Cada grupo de más de uno sale donde iba el primero de los suyos.
  const G = junta && !por && vista === 'lista' ? agrupa(V.filter(junta.si)).filter((g) => g.l.length > 1) : [], de = new Map(G.flatMap((g) => g.l.map((t) => [t.id, g] as const))), F = V.filter((t) => !de.has(t.id) || de.get(t.id)!.l[0] === t);
  const campos: FiltroF[] = [{ k: 'categoria', t: 'Categoría', ops: opciones(l.map((t) => t.categoria), 'Todas') }, { k: 'sitio', t: 'Zona o lugar', ops: opciones(l.flatMap((t) => [t.zona, t.lugar]), 'Todos') }, { k: 'tecnico', t: 'Técnico', ops: [['', 'Todos'], ['-', 'Sin técnico'], ...opciones(l.flatMap((t) => [...Object.values(t.tecnicos), ...quienDe(t).split(', ')]), '').slice(1)] },
    // Con las mismas cuentas que da el calendario de las que no salen en él.
    ...(calendario && (e.f.dia || l.some((t) => t.sinFecha)) ? [{ k: 'dia', t: 'Día puesto', ops: [['', 'Con día o sin él'], ['no', 'Sin día puesto'], ['quietas', 'Sin día, salvo en curso']] as const }] : []), ...(maximo ? [{ k: 'maximo', t: 'Solo MÁXIMO' }] : []), ...(sinTarde ? [] : [{ k: 'tarde', t: ninguna === 'Ninguna' ? 'Solo atrasadas' : 'Solo atrasados' }]), { k: 'orden', t: 'Ordenar por', ops: ORDENES, par: true, orden: true }, { k: 'sentido', t: 'Sentido', ops: [['', 'Normal'], ['1', 'Al revés']], par: true, orden: true }];
  const vistas = [['lista', 'Lista', 'lista'], ['kanban', 'Kanban', 'kanban'], ...(calendario ? [['calendario', 'Calendario', 'plan'] as const] : [])] as const, limpia = () => ponE({ ...LISTA, f: { orden: e.f.orden ?? '', sentido: e.f.sentido ?? '' } }), pulsa = (k: string) => { const de = [tipos, estados].find((x) => x.some((y) => y.k === k))!; ponE({ ...e, celdas: e.celdas.includes(k) ? e.celdas.filter((x) => x !== k) : [...e.celdas.filter((x) => !de.some((y) => y.k === x)), k] }); };
  const mueve = (t: Vista, a: EstadoT, hacia: 'sube' | 'baja' | '') => { movida.current = { id: t.id, de: K.find((x) => x.l.includes(t))?.g.k ?? '', en: Date.now(), a: hacia, tecla: !!document.activeElement?.matches(':focus-visible') }; cambia(t, a); };
  const flecha = (t: Vista, a: EstadoT | undefined, hacia: 'sube' | 'baja') => (a && puedeMover(t) ? { a: NOMBRE_E[a], haz: () => mueve(t, a, hacia) } : null), con = grupos.filter((g) => g.estado);
  const kan = (t: Vista, g: GrupoL): PropsAct['kan'] => { const i = con.indexOf(g); return t.estado === 'noaplica' ? (puedeMover(t) ? { paso: 'Volver a abrir', i: 'volver', haz: () => mueve(t, 'previsto', '') } : 'fija') : g.paso ? (g.paso.si === false ? 'fija' : { paso: g.paso.t, i: g.paso.i, haz: () => g.paso!.haz(t) }) : i < 0 ? 'fija' : { sube: flecha(t, g.estado === 'completado' ? 'curso' : con[i - 1]?.estado, 'sube'), baja: flecha(t, con[i + 1]?.estado, 'baja') }; };
  const filtros = cuantos(campos, e.f), clavos = JSON.stringify([clave, e, s.ap]), sinDia = l.filter((t) => t.abierto && t.sinFecha).length;
  const nada = !V.length && (parte && !l.length ? <Nadie>No hay nada guardado{mes && ' de este mes'}</Nadie> : l.length ? <NoCoincide uno={ninguna} quita={limpia} /> : <Vacio i={vacio.i} t={vacio.t} {...(vacio.haz && { b: vacio.b, haz: vacio.haz })}>{vacio.s}</Vacio>);
  // El Calendario lleva las vistas en otro sitio de la pantalla: quien las cambia con teclado sigue en la que ha elegido.
  const sigue = useRef(false), otra = (v: VistaL) => { sigue.current = true; ponVista(v); };
  useEffect(() => { if (sigue.current && (!document.activeElement || document.activeElement === document.body)) document.querySelector<HTMLElement>('.lienzo .vis [aria-pressed=true]')?.focus({ preventScroll: true }); sigue.current = false; }, [vista]);
  if (espera) return espera;
  if (vista === 'calendario' && calendario) return <Planificacion de={calendario} vis={<Vis v={vista} pon={otra} ops={vistas} />} sueltas={{ n: sinDia, ve: (quietas) => { ponE({ ...LISTA, f: { dia: quietas ? 'quietas' : 'no' } }); ponVista('lista'); } }} />;
  return (
    <>{falta ? <Hueco altos={[192]} /> : !parte && <Total n={l.length} t={nombre} m={m} on={(k) => e.celdas.includes(k)} pon={pulsa} limpia={() => ponE({ ...e, celdas: [] })} grupos={[{ t: 'Tipos', l: tipos.map((c) => ({ k: c.k, t: c.t, n: l.filter(c.si).length })) }, { t: 'Estados', l: estados.map((c) => ({ k: c.k, t: c.t, n: l.filter(c.si).length, ...(c.c && { c: c.c }) })) }]} />}
      <Flujo {...flujo} />{mes}{falta || <>{parte && <Parcial />}
      <Busca v={e.q} pon={(q) => ponE({ ...e, q })} que={`Buscar ${uno}…`} n={filtros} filtros={() => ponFiltra(true)} /><Puestos l={enPuestos(campos, e.f, (f) => ponE({ ...e, f }))} todo={() => ponE({ ...e, f: { orden: e.f.orden ?? '', sentido: e.f.sentido ?? '' } })} />
      <Vis v={vista} pon={otra} ops={vistas} />
      {vista === 'lista' && V.length > 0 && <h2 className="sr">Lista de {nombre.toLowerCase()}</h2>}<p className="sr" role="status">{!parte && `${V.length} ${V.length === 1 ? uno : nombre.toLowerCase()}`}</p>
      <div ref={caja}>{nada || (vista === 'lista' ? <ListaLarga l={F} clave={clavos} nombre={nombre}>{(t) => { const g = de.get(t.id); return g ? junta!.pinta(g) : <Actuacion key={t.id} t={t} menu={menu} {...(chips && { chips: chips(t) })} />; }}</ListaLarga>
        : K.map(({ g, l: suyas }, i) => { const ab = !pleg.includes(g.k); return <section key={g.k} aria-label={g.t}><h2><Fase i={i + 1} t={g.t} {...(!parte && { n: suyas.length })} k={g.c} abierta={ab} toca={() => ponPleg(ab ? [...pleg, g.k] : pleg.filter((x) => x !== g.k))} /></h2>{ab && (suyas.length ? <ListaLarga l={suyas} clave={`${clavos}${g.k}`} paso={3} mas={60} nombre={g.t}>{(t) => <Actuacion key={t.id} t={t} k={g.c} kan={kan(t, g)} {...(chips && { chips: chips(t) })} />}</ListaLarga> : <Nadie>{ninguna} en este estado</Nadie>)}</section>; }))}</div>
      {filtra && <VentanaFiltros campos={campos} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => l.filter((t) => pasa(t, f)).length} cierra={() => ponFiltra(false)} />}</>}{capa}</>
  );
}
/** ¿Se ha cerrado hoy? Lo hecho sigue en la lista hasta que acaba el día. */
export const deHoy = (t: Vista, hoy: Dia) => t.abierto || t.cerrado === hoy;

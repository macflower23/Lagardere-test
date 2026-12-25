// Técnico › Hoy: lo de hoy por apartados y, al final, lo que quedó sin hacer.
import { useState, type ReactNode } from 'react';
import { enLargo } from '../../../comun/fechas.ts';
import { aperturaDe } from '../../../comun/operaciones.ts';
import { hojaDe } from '../../../comun/plan.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, useEstado, type Vista } from '../../nucleo.ts';
import { Atrasada, cuantos, enPuestos, Fallida, HuecoMovil, Nadie, Puestos, Seg, Total, useRecuerdo, Vacio, VentanaFiltros, type Filtros, type FiltroF } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { Apartados, Bloque, Tarde } from './Tarjeta.tsx';
import { useMios } from './mios.ts';

type Cat = 'todo' | Modulo;
type Celda = '' | 'tarde' | 'pend' | 'hechos';
const NADA: Filtros = {}, opciones = (l: string[]) => [['', 'Todos'], ...[...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map((x) => [x, x] as const)] as const;
export function Hoy() {
  const s = useEstado(), uid = s.yo!.uid, mios = useMios(), mods = ficha(s)?.modulos ?? [], [cat0, ponCat] = useRecuerdo<Cat>('hoy-que', 'todo'), [f, ponF] = useRecuerdo<Celda>('hoy-celda', ''), [fi, ponFi] = useRecuerdo<Filtros>('hoy-filtros', NADA), [filtra, ponFiltra] = useState(false);
  // En vegetación y limpieza ya separan los apartados.
  const separa = mods.includes('incidencias') && mods.length > 1, cat = !separa || (cat0 !== 'todo' && !mods.includes(cat0)) ? 'todo' : cat0, pasa = (t: Vista, v: Filtros) => (cat === 'todo' || t.modulo === cat) && (!v.categoria || t.categoria === v.categoria) && (!v.lugar || t.lugar === v.lugar) && (!v.maximo || t.maximo);
  // Una incidencia sin día es de hoy si es suya. Las demás van aparte, debajo.
  const suelta = (t: Vista) => t.modulo === 'incidencias' && t.abierto && !!t.sinFecha && t.estado !== 'curso', reparte = (v: Filtros) => { const M = mios.filter((t) => pasa(t, v)); return { h: hojaDe(M.map((t) => (suelta(t) && t.tecnicos[uid] ? { ...t, sinFecha: false, previsto: s.hoy } : t)), s.hoy, s.hoy, mods), resto: M.filter((t) => suelta(t) && !t.tecnicos[uid]).sort((a, b) => aperturaDe(b).localeCompare(aperturaDe(a))) }; };
  const { h, resto } = reparte(fi), hoy = h.secciones.flatMap((x) => x.l), pend = hoy.filter((t) => t.abierto), hechos = hoy.filter((t) => !t.abierto), hay = hoy.length + h.tarde.length + resto.length, V = f === '' ? hoy : f === 'pend' ? pend : f === 'hechos' ? hechos : [], n = s.envios.length;
  const campos: FiltroF[] = [{ k: 'categoria', t: 'Categoría', ops: opciones(mios.map((t) => t.categoria)) }, { k: 'lugar', t: 'Lugar', ops: opciones(mios.map((t) => t.lugar)) }, ...(mods.includes('incidencias') ? [{ k: 'maximo', t: 'Solo máximo' }] : [])], puestos = cuantos(campos, fi);
  let c: ReactNode;
  if (s.carga === 'cargando') c = <HuecoMovil />;
  else if (s.carga === 'error' && !mios.length) c = <Fallida t="No se han podido cargar los trabajos">No significa que no tengas ninguno. Comprueba la cobertura y vuelve a intentarlo.</Fallida>;
  else c = <>
    {!s.enLinea ? <p className="sinred" role="status"><Ic n="sinred" /><span>{n ? `Sin conexión. ${n === 1 ? '1 cosa saldrá sola' : `${n} cosas saldrán solas`}` : 'Sin conexión. Puedes seguir trabajando'}</span></p> : s.carga === 'error' && <Atrasada />}
    {separa && <Seg nombre="Qué se ve" v={cat} pon={ponCat} ops={[['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)]} />}
    <Total<Celda> n={hoy.length} t="Para hoy" m={3} on={(k) => k === f} pon={(k) => ponF(k === f ? '' : k)} limpia={() => ponF('')} grupos={[{ l: [{ k: 'pend', n: pend.length, t: 'Pendientes', c: 'ambar' }, { k: 'hechos', n: hechos.length, t: 'Hechos', c: 'verde' }, { k: 'tarde', n: h.tarde.length, t: 'Sin hacer', c: 'rojo' }] }]} />
    <Puestos l={enPuestos(campos, fi, ponFi)} todo={() => ponFi(NADA)} />
    {hoy.length > 0 && !pend.length && f === '' && <p className="nota i c p-verde"><Ic n="ok" /><span>Todo hecho por hoy.</span></p>}
    <Apartados l={V} d={s.hoy} foto />
    {(f === '' || f === 'tarde') && <Tarde l={h.tarde} />}
    {f === '' && <Bloque i="lista" t="Incidencias sin día puesto" l={resto} foto max={5} />}
    {!hay ? (puestos ? <Nadie>Ninguno coincide con los filtros</Nadie> : <Vacio i="ok" t="Hoy no tienes trabajos" b="Ver la semana" haz={() => ve('semana')}>Tu lista está al día. Si te falta alguno, avisa a la oficina.</Vacio>) : !(f === 'tarde' ? h.tarde : V).length && !(f === '' && (h.tarde.length || resto.length)) && <Nadie>Ningún trabajo en este filtro</Nadie>}
  </>;
  return <><div className="hoyt"><div><h1>Hoy</h1><p>{enLargo(s.hoy)}</p></div><button type="button" className={`fil${puestos ? ' con' : ''}`} aria-haspopup="dialog" onClick={() => ponFiltra(true)}><Ic n="embudo" />Filtros{puestos > 0 && ` · ${puestos}`}</button></div>{c}
    {filtra && <VentanaFiltros campos={campos} v={fi} pon={ponFi} cuenta={(v) => { const x = reparte(v); return x.h.secciones.reduce((a, y) => a + y.l.length, 0) + x.h.tarde.length + x.resto.length; }} cierra={() => ponFiltra(false)} />}</>;
}

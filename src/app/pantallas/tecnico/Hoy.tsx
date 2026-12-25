// Técnico › Hoy: lo de hoy por apartados; debajo, sin sumar, lo que no tiene día o viene de otros, y al final lo que quedó sin hacer.
import { useState, type ReactNode } from 'react';
import { enLargo } from '../../../comun/fechas.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, useEstado, type Vista } from '../../nucleo.ts';
import { cuantos, enPuestos, Fallida, Hueco, NoCoincide, Puestos, Seg, Total, useRecuerdo, Vacio, VentanaFiltros, type Filtros, type FiltroF } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { Aparte, Apartados, Bloque, Tarde } from './Tarjeta.tsx';
import { Red, Titulo } from './Titulo.tsx';
import { delDia, useMios } from './mios.ts';

type Cat = 'todo' | Modulo;
type Celda = '' | 'tarde' | 'pend' | 'hechos';
const NADA: Filtros = {}, opciones = (l: string[]) => [['', 'Todos'], ...[...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map((x) => [x, x] as const)] as const;
export function Hoy() {
  const s = useEstado(), uid = s.yo!.uid, mios = useMios(), mods = ficha(s)?.modulos ?? [], [cat0, ponCat] = useRecuerdo<Cat>('hoy-que', 'todo'), [f, ponF] = useRecuerdo<Celda>('hoy-celda', ''), [fi, ponFi] = useRecuerdo<Filtros>('hoy-filtros', NADA), [filtra, ponFiltra] = useState(false);
  // En vegetación y limpieza ya separan los apartados.
  const separa = mods.includes('incidencias') && mods.length > 1, cat = !separa || (cat0 !== 'todo' && !mods.includes(cat0)) ? 'todo' : cat0, pasa = (t: Vista, v: Filtros) => (cat === 'todo' || t.modulo === cat) && (!v.categoria || t.categoria === v.categoria) && (!v.lugar || t.lugar === v.lugar) && (!v.maximo || t.maximo);
  const reparte = (v: Filtros) => delDia(mios.filter((t) => pasa(t, v)), s.hoy, s.hoy, mods, uid), { h, grupos, otras, ve: hay } = reparte(fi), n = f === '' ? h.total : f === 'pend' ? h.faltan : f === 'hechos' ? h.hechos : h.tarde.length;
  const campos: FiltroF[] = [{ k: 'categoria', t: 'Categoría', ops: opciones(mios.map((t) => t.categoria)) }, { k: 'lugar', t: 'Lugar', ops: opciones(mios.map((t) => t.lugar)) }, ...(mods.includes('incidencias') ? [{ k: 'maximo', t: 'Solo máximo' }] : [])], puestos = cuantos(campos, fi);
  let c: ReactNode;
  if (s.carga === 'cargando') c = <Hueco altos={[...(separa ? [58] : []), 82, 34, 168, 168, 168]} />;
  else if (s.carga === 'error' && !mios.length) c = <Fallida t="No se han podido cargar los trabajos">No significa que no tengas ninguno. Comprueba la cobertura y vuelve a intentarlo.</Fallida>;
  else c = <>
    <Red />
    {separa && <Seg nombre="Qué se ve" v={cat} pon={ponCat} ops={[['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)]} />}
    <Total<Celda> n={h.total} t="Para hoy" m={3} on={(k) => k === f} pon={(k) => ponF(k === f ? '' : k)} limpia={() => ponF('')} grupos={[{ l: [{ k: 'pend', n: h.faltan, t: 'Pendientes', c: 'ambar' }, { k: 'hechos', n: h.hechos, t: 'Hechos', c: 'verde' }, { k: 'tarde', n: h.tarde.length, t: 'Sin hacer', c: 'rojo' }] }]} />
    <Puestos l={enPuestos(campos, fi, ponFi)} todo={() => ponFi(NADA)} />
    {h.total > 0 && !h.faltan && f === '' && <p className="nota i c p-verde"><Ic n="ok" /><span>Todo hecho por hoy.</span></p>}
    {f !== 'tarde' && <Apartados l={h.secciones} d={s.hoy} foto ve={(t) => f === '' || t.abierto === (f === 'pend')} />}
    {f === '' && <Aparte l={grupos} d={s.hoy} foto />}
    {(f === '' || f === 'tarde') && <Tarde l={h.tarde} />}
    {f === '' && <Bloque i="lista" t="Otros sin fecha" l={otras} foto entero max={5} />}
    {!hay ? (puestos ? <NoCoincide uno="Ninguno" quita={() => ponFi(NADA)} /> : <Vacio i="ok" t="Hoy no tienes trabajos" b="Ver la semana" haz={() => ve('semana')}>Tu lista está al día. Si te falta alguno, avisa a la oficina.</Vacio>) : !n && f !== '' && <Vacio i="lista" t="Ningún trabajo en este filtro" b="Ver todos" haz={() => ponF('')}>{f === 'hechos' ? 'Todavía no has completado ninguno hoy.' : f === 'tarde' ? 'No ha quedado nada sin hacer.' : 'No queda nada pendiente.'}</Vacio>}
  </>;
  return <><Titulo t="Hoy" s={enLargo(s.hoy)} b={<button type="button" className={`fil${puestos ? ' con' : ''}`} aria-haspopup="dialog" onClick={() => ponFiltra(true)}><Ic n="embudo" />Filtros{puestos > 0 && ` · ${puestos}`}</button>} />{c}
    {filtra && <VentanaFiltros campos={campos} v={fi} pon={ponFi} cuenta={(v) => reparte(v).ve} cierra={() => ponFiltra(false)} />}</>;
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { enCorto, sumaDias } from '../../comun/fechas.ts';
import { comentariosDe, estaAtrasado, estaFuera, fotosDe } from '../../comun/operaciones.ts';
import { esMala } from '../../comun/fichas.ts';
import { MODULO, PERFIL, type Modulo } from '../../comun/permisos.ts';
import { ENTORNO } from '../firebase.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { ficha, puedo, trabajos, useEstado, type Vista } from '../nucleo.ts';
import { Aeropuertos, Apt, Datos, Est, HuecoPc, Kpis, Logo, mueve, oficio, Pil, Seg, sitRed, situacion, tecnicosDe, Vacio } from '../piezas.tsx';
import { abre, CONSULTA, useRuta, ve } from '../ruta.ts';
import { Albaranes } from './Albaranes.tsx';
import { Campana } from './Avisos.tsx';
import { Certificaciones } from './Certificacion.tsx';
import { Estadisticas } from './Estadisticas.tsx';
import { Historico } from './Historico.tsx';
import { Calendario } from './Calendario.tsx';
import { Tipos } from './Tipos.tsx';
import { Presupuestos } from './Presupuestos.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { Personas } from './Personas.tsx';
import { PantallaMapa, Revisiones } from './PantallaMapa.tsx';
import { Inicio, RAZON, tomaPedido, usePiden, type Razon } from './Inicio.tsx';
import { Partes } from './Partes.tsx';
import { usaSalida } from './Salida.tsx';
import { Ajustes, Atrasada, coincide, Fallida } from './Tecnico.tsx';

export const Barra = ({ t, children }: { t: string; children?: ReactNode }) => {
  const s = useEstado(), [c, x] = sitRed(s);
  return <header className="barra"><h1>{t}</h1>{ENTORNO !== 'produccion' && <b className="test">TEST</b>}<button className="pil-b" onClick={() => ve('ajustes')} aria-label={`Envíos: ${x}`}><Pil c={c}>{x}</Pil></button><Campana />{children}</header>;
};
export function Buscador({ v, pon, que }: { v: string; pon: (v: string) => void; que: string }) {
  return <label className="bus"><Ic n="buscar" /><input type="search" placeholder="Buscar" aria-label={que} value={v} onChange={(e) => pon(e.target.value)} /></label>;
}
/** Un número exacto de tarjetas: la lista acaba a la misma altura que el detalle. */
export function useEncuadre() {
  const l = useRef<HTMLElement>(null), o = useRef<ResizeObserver>(undefined);
  // La lista aparece después de la carga: se mide en cuanto está en pantalla.
  const pon = useCallback((x: HTMLElement | null) => {
    o.current?.disconnect();
    l.current = x;
    if (!x) return;
    o.current = new ResizeObserver(() => { const h = x.clientHeight + 8, n = Math.max(1, Math.floor(h / 96)); x.style.setProperty('--alto', innerWidth < 1181 ? '' : `${h / n - 8}px`); });
    o.current.observe(x);
  }, []);
  return [l, pon] as const;
}
export const Chip = ({ i, c = '', children }: { i: Icono; c?: string; children: ReactNode }) => <span className={`chip ${c}`}><Ic n={i} /><span>{children}</span></span>;
export const Cuenta = ({ i, n, t }: { i: Icono; n: number; t: string }) => <span className={n ? '' : 'cero'} aria-label={`${n} ${t}`}><Ic n={i} />{n}</span>;

/** Flechas arriba y abajo para recorrer una lista. */
export const usaTeclas = (ids: string[], sel: string | undefined, elige: (id: string) => void, lista: RefObject<HTMLElement | null>) => (e: React.KeyboardEvent) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const k = ids[ids.indexOf(sel ?? '') + (e.key === 'ArrowDown' ? 1 : -1)];
  if (k) { elige(k); lista.current?.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus(); }
};
const marcaDe = (t: Vista) => (t.maximo ? 'MÁXIMO' : t.labor === 'extra' ? 'EXTRA' : t.menor ? 'OBRA' : '');
export function Item({ t, sel, elige }: { t: Vista; sel: boolean; elige: () => void }) {
  const s = useEstado(), e: ReturnType<typeof situacion> = t.baja ? ['borrar', 'gris', 'De baja'] : situacion(t, s.hoy, true), tec = tecnicosDe(t);
  return (
    <button className={`tar it b-${e[1]}`} aria-current={sel} data-k={t.id} onClick={elige} onDoubleClick={() => abre(t.id)}><Tile n={oficio(t)} c="p" />
      <span className="l1"><b className="num">{t.numero ?? 'Nuevo'}</b><strong>{t.titulo}</strong>{marcaDe(t) && <b className="etq">{marcaDe(t)}</b>}</span><Est s={e} />
      <span className="l2"><Chip i="persona" c={tec ? 'si' : t.abierto ? 'no' : undefined}>{tec || (t.abierto ? 'Sin asignar' : 'Sin técnico')}</Chip><Chip i="lugar">{t.lugar || 'Sin lugar'}</Chip></span>
      <span className="l3"><Cuenta i="foto" n={fotosDe(t).length} t="fotos" /><Cuenta i="nota" n={comentariosDe(t).length} t="mensajes" /><time>{t.sinFecha && t.abierto ? 'Sin fecha' : enCorto(t.previsto)}</time></span></button>
  );
}
function situaTexto(t: Vista, hoy: string): string {
  if (t.rechazados) return 'Hay cambios que no se han podido enviar. Abre el trabajo para verlos.';
  const m = Object.values(t.respuestas).find((x) => x.motivo), mal = t.bloques.filter((b) => esMala(b, t.respuestas[b.id]));
  if (estaFuera(t)) return `Medida fuera de límite.${m?.motivo ? ` Motivo anotado: ${m.motivo}.` : ''}`;
  if (mal.length) return `Anotado como mal: ${mal.map((b) => `${b.texto}${t.respuestas[b.id]!.donde ? ` (${t.respuestas[b.id]!.donde})` : ''}`).join(', ')}.`;
  if (t.presupuesto === 'aprobar') return 'El presupuesto está listo y falta aprobarlo.';
  if (t.motivo) return t.motivo;
  if (!Object.keys(t.tecnicos).length && t.abierto) return 'Nadie lo tiene asignado. Ábrelo y elige técnico.';
  return t.descripcion || (estaAtrasado(t, hoy) ? 'Se ha pasado la fecha prevista.' : 'Sin más detalle.');
}
type Filtro = 'todos' | 'atencion' | 'aprobar' | 'pend' | 'curso' | 'material' | 'hechos';
function Trabajos() {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], [cat0, ponCat] = useState<'todo' | Modulo>('todo'), [f, ponF] = useState<Filtro>('todos'), [q, ponQ] = useState(''), [sel, ponSel] = useState(''), [crea, ponCrea] = useState(false), [solo, ponSolo] = useState(() => tomaPedido() as Razon | null), [lista, ponLista] = useEncuadre(), det = useRef<HTMLDivElement>(null);
  const cat = cat0 !== 'todo' && !mods.includes(cat0) ? 'todo' : cat0, todos = trabajos(s);
  const T = useMemo(() => todos.filter((t) => (cat === 'todo' || t.modulo === cat) && (solo ? RAZON[solo].si(t, s.hoy) : t.abierto ? t.previsto <= sumaDias(s.hoy, 7) : t.cerrado === s.hoy || t.presupuesto === 'aprobar')), [todos, cat, s.hoy, solo]);
  const grupo = (t: Vista): Filtro => (estaFuera(t) || t.rechazados ? 'atencion' : t.presupuesto === 'aprobar' ? 'aprobar' : (t.estado === 'previsto' && estaAtrasado(t, s.hoy)) ? 'atencion' : !t.abierto ? 'hechos' : t.estado === 'curso' ? 'curso' : t.estado === 'material' ? 'material' : 'pend');
  const n = (k: Filtro) => T.filter((t) => grupo(t) === k).length, peso = { atencion: 0, aprobar: 1, curso: 2, pend: 3, material: 4, hechos: 5, todos: 6 };
  const V = T.filter((t) => (f === 'todos' || grupo(t) === f) && (!q.trim() || coincide(t, q))).sort((a, b) => peso[grupo(a)] - peso[grupo(b)] || a.previsto.localeCompare(b.previsto) || (a.hora || '99').localeCompare(b.hora || '99'));
  const x = V.find((t) => t.id === sel) ?? V[0], plan = puedo('planificar', s);
  useLayoutEffect(() => { mueve(det.current, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 }); }, [x?.id]);
  // Con datos a medias los contadores mentirían: se espera a tenerlos todos.
  const carga = s.carga === 'cargando', mal = s.carga === 'error' && !todos.length;
  return (
    <main><Barra t={`Trabajos en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`}><Buscador v={q} pon={ponQ} que="Buscar por trabajo, lugar o técnico" />{plan && <button className="b1" onClick={() => ponCrea(true)}><Ic n="mas" />Nuevo trabajo</button>}</Barra>
      <div className="lienzo">{carga ? <HuecoPc /> : mal ? <Fallida /> : <>
        {s.carga === 'error' && <Atrasada />}
        {mods.length > 1 && <Seg nombre="Módulo" v={cat} pon={ponCat} ops={[['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)]} />}
        {solo && <button className="aviso azul quita-f" onClick={() => ponSolo(null)}><Ic n="mira" />Solo {RAZON[solo].t.toLowerCase()}<span><Ic n="x" />Ver todos</span></button>}
        <section className="tar panel"><Kpis v={f} pon={ponF} l={[{ k: 'todos', n: T.length, t: 'Trabajos', c: 'sum' }, { k: 'atencion', n: n('atencion'), t: 'Atención', c: 'k-rojo' }, ...(ficha(s)?.modulos.includes('incidencias') ? [{ k: 'aprobar' as const, n: n('aprobar'), t: 'Por aprobar', c: 'k-viola' }] : []), { k: 'pend', n: n('pend'), t: 'Pendientes', c: 'k-ambar' }, { k: 'curso', n: n('curso'), t: 'En curso', c: 'k-azul' }, { k: 'material', n: n('material'), t: 'Sin material', c: 'k-gris' }, { k: 'hechos', n: n('hechos'), t: 'Completados', c: 'k-verde' }]} /></section>
        <div className="mesa"><section className="lista" ref={ponLista} aria-label="Trabajos" onKeyDown={usaTeclas(V.map((t) => t.id), x?.id, ponSel, lista)}>{V.map((t) => <Item key={t.id} t={t} sel={t.id === x?.id} elige={() => { if (innerWidth < 1181) abre(t.id); else ponSel(t.id); }} />)}
          {!V.length && (T.length ? <p className="tar nada">Ningún trabajo coincide.</p> : <Vacio i="ok" t="No hay trabajos abiertos">Aquí salen los de hoy, los atrasados y los de los próximos siete días.</Vacio>)}</section>
          <aside className="tar det">{x && <><header><b className="num">{x.numero ?? 'Sin número'}</b><Est s={situacion(x, s.hoy, true)} /></header>
            <div className="cuerpo" ref={det}><h2 className="tt">{x.titulo}</h2><Apt i="nota" t="Situación"><p className="que">{situaTexto(x, s.hoy)}</p></Apt>
              <Apt i="lugar" t="Datos" c="filas"><Datos l={[['Lugar', x.lugar || 'Sin lugar'], ['Técnico', tecnicosDe(x) || (x.abierto ? <b className="mal">Sin asignar</b> : 'Sin técnico')], x.sinFecha && ['Abierta', enCorto(x.apertura || x.previsto)], ['Previsto', x.sinFecha ? 'Sin fecha' : enCorto(x.previsto)], ['Módulo', MODULO[x.modulo].uno]]} /></Apt></div>
            <footer><button className="b1" onClick={() => abre(x.id)}>Abrir trabajo</button></footer></>}</aside></div></>}</div>
      {crea && <FormTrabajo cierra={() => ponCrea(false)} />}</main>
  );
}
type Pant = [clave: string, icono: Icono, nombre: string, pantalla: () => ReactNode];
export function Oficina() {
  const s = useEstado(), r = useRuta(), m = ficha(s), inc = !!m?.modulos.includes('incidencias'), veg = !!m?.modulos.includes('vegetacion'), dinero = inc && puedo('importes', s), { boton, dialogo } = usaSalida('b2 sale'), consulta = !puedo('planificar', s) && m?.perfil === 'tecnico', piden = usePiden(puedo('personas', s));
  // El técnico entra aquí solo a consultar, desde «Más».
  const menu: Pant[] = ([['inicio', 'casa', 'Inicio', () => <Inicio />], ['trabajos', 'lista', 'Trabajos', () => <Trabajos key={s.ap} />], ['calendario', 'plan', 'Calendario', () => <Calendario key={s.ap} />], ...(veg ? [['mapa', 'mapa', 'Plano', () => <main><Barra t="Plano" /><div className="lienzo"><PantallaMapa key={s.ap} oficina /></div></main>], ['revisiones', 'regla', 'Revisiones', () => <main><Barra t="Revisiones" /><div className="lienzo"><Revisiones key={s.ap} oficina /></div></main>], ['partes', 'sello', 'Partes', () => <Partes key={s.ap} />]] as Pant[] : []), ['historico', 'libro', 'Histórico', () => <Historico key={s.ap} />],
    ...(dinero ? [['presupuestos', 'euro', 'Presupuestos', () => <Presupuestos key={s.ap} />] as Pant] : []), ...(inc && (dinero || puedo('planificar', s)) ? [['albaranes', 'albaran', 'Albaranes', () => <Albaranes key={s.ap} />] as Pant] : []),
    ...(dinero ? [['certificacion', 'sello', 'Certificación', () => <Certificaciones key={s.ap} />] as Pant] : []), ['estadisticas', 'grafico', 'Estadísticas', () => <Estadisticas key={s.ap} />],
    ...(puedo('planificar', s) && m?.modulos.some((x) => x !== 'incidencias') ? [['tipos', 'doc', 'Tipos y series', () => <Tipos key={s.ap} />] as Pant] : []),
    ...(puedo('personas', s) ? [['personas', 'personas', 'Personas', () => <Personas key={s.ap} />] as Pant] : []), ['ajustes', 'menu', 'Ajustes', () => <main><Barra t="Ajustes" /><div className="lienzo"><div className="estrecho"><Ajustes /></div></div></main>]] as Pant[]).filter(([k]) => !consulta || CONSULTA.includes(k));
  const v = menu.find(([k]) => k === (r[0] === 'envios' ? 'ajustes' : r[0])) ?? menu[0]!;
  const menuCaja = useRef<HTMLElement>(null);
  // En el móvil el menú se desliza: la sección abierta tiene que quedar a la vista.
  useEffect(() => { const c = menuCaja.current, x = c?.querySelector<HTMLElement>('[aria-current=page]'); if (c && x && c.scrollWidth > c.clientWidth) c.scrollTo({ left: x.offsetLeft - c.offsetLeft - (c.clientWidth - x.offsetWidth) / 2 }); }, [v[0], s.ap]);
  return (
    <div className="pc"><aside className="lado"><div className="marca"><Logo /></div><Aeropuertos largo />
      <nav aria-label="Principal" ref={menuCaja}><p className="rot">Operación</p>{menu.map(([k, i, t]) => <button key={k} aria-current={k === v[0] ? 'page' : undefined} onClick={() => ve(k)}><Tile n={i} c="p" />{t}{k === 'personas' && piden > 0 && <b className="piden" aria-label={`${piden} piden acceso`}>{piden}</b>}</button>)}<button onClick={() => ve('hoy')}><Tile n={consulta ? 'izq' : 'movil'} c="p" />{consulta ? 'Volver' : 'Campo'}</button></nav>
      <div className="yo"><span className="av">{(m?.nombre ?? '').split(' ').map((x) => x[0]).filter((x) => /\p{Lu}/u.test(x ?? '')).slice(0, 2).join('')}</span><p><b>{m?.nombre}</b><span>{m && PERFIL[m.perfil].nombre}</span></p></div>{boton}</aside>
      {v[3]()}{dialogo}</div>
  );
}

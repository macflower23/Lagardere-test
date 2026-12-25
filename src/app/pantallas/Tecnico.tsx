import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { diaDe, diaSemana, enCorto, enLargo, lunesDe, relativo, sumaDias } from '../../comun/fechas.ts';
import { aperturaDe } from '../../comun/operaciones.ts';
import { agrupa, corto, enDia, hojaDe, SECCION } from '../../comun/plan.ts';
import { MODULO, PERFIL, type Modulo } from '../../comun/permisos.ts';
import { Ic, type Icono } from '../iconos.tsx';
import { ficha, ponTema, puedo, trabajos, useEstado, vuelveACargar, type Tema, type Vista } from '../nucleo.ts';
import { ENTORNO } from '../firebase.ts';
import { Aeropuertos, Apt, Est, HuecoMovil, Kpis, Logo, Seg, situacion, llano, useMudanza, Vacio } from '../piezas.tsx';
import { abre, useRuta, ve } from '../ruta.ts';
import { Campana, PreferenciasAvisos } from './Avisos.tsx';
import { CopiasDeSeguridad, UsoGratuito } from './Copias.tsx';
import { ListaEnvios } from './Envios.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { FilaGrupo, HojaGrupo, ICONO_S } from './Dia.tsx';
import { Semanas } from './Calendario.tsx';
import { buscaEnHistorico } from './Historico.tsx';
import { llevaPlanos, usePorNumero, usePrevistos } from '../vivo.ts';
import { llevaFotos } from '../Mapa.tsx';
import { PantallaMapa } from './PantallaMapa.tsx';
import { usaSalida } from './Salida.tsx';

export const coincide = (t: Vista, q: string) => llano([t.numero, t.aviso, t.titulo, t.lugar, t.zona, t.categoria, t.descripcion, ...Object.values(t.tecnicos)].join(' ')).includes(llano(q.trim()));
const orden = (a: Vista, b: Vista) => a.previsto.localeCompare(b.previsto) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es');

/** `entero`: fuera de su apartado, «Z-05» a secas no dice si es desbroce o corte. */
export function Tarjeta({ t, foto, entero }: { t: Vista; foto?: (id: string) => void; entero?: boolean }) {
  const s = useEstado(), e = situacion(t, s.hoy), ok = !t.abierto;
  return (
    <article className={`tar b-${e[1]}`} data-k={t.id}>
      <button className="abre" onClick={() => abre(t.id)}><span className="meta"><b className="num">{t.numero ?? 'Nuevo'}</b>{(t.maximo || t.labor === 'extra') && <b className="etq">{t.maximo ? 'MÁXIMO' : 'EXTRA'}</b>}<span>{t.sinFecha && t.abierto ? 'Sin fecha' : t.hasta && t.hasta > t.previsto && t.abierto && t.hasta >= s.hoy && t.previsto <= s.hoy ? `Hasta el ${enCorto(t.hasta).slice(0, 5)}` : t.previsto < s.hoy || t.previsto > s.hoy || !t.hora ? relativo(t.previsto, s.hoy) : t.hora}</span></span><strong>{entero ? t.titulo : corto(t)}</strong><span className="lug">{t.lugar || (t.categoria !== t.titulo && t.categoria) || MODULO[t.modulo].uno}</span></button>
      <Est s={e} />{ok ? <span className="cb"><Ic n={t.estado === 'noaplica' ? 'x' : 'ok'} /></span> : foto && puedo('trabajar', s) ? <button className="cb" onClick={() => foto(t.id)} aria-label={`Hacer foto: ${t.titulo}`}><Ic n="foto" /></button> : <span className="cb"><Ic n="der" /></span>}
    </article>
  );
}
/** Con muchos, enseña los primeros: lo de hoy no puede quedar enterrado debajo. */
const Bloque = ({ i, t, l, foto, max = 99, n, entero }: { entero?: boolean; i: Icono; t: string; l: Vista[]; foto?: (id: string) => void; max?: number; n?: ReactNode }) => {
  const caja = useMudanza(l.map((x) => x.id).join()), [todo, ponTodo] = useState(false), V = todo || l.length <= max + 1 ? l : l.slice(0, max);
  return <section className="apt" hidden={!l.length}><div className="sec"><span className="tile"><Ic n={i} /></span><h2>{t}</h2><b>{n ?? l.length}</b></div><div className="pila" ref={caja}>{V.map((x) => <Tarjeta key={x.id} t={x} entero={!!entero} {...(foto && { foto })} />)}</div>{V.length < l.length && <button className="b2 ver-mas" onClick={() => ponTodo(true)}><Ic n="abajo" />Ver los {l.length}</button>}</section>;
};
/** Lo que se quedó sin hacer: una tarjeta por clase, no una por día. */
function Tarde({ l, foto }: { l: Vista[]; foto: (id: string) => void }) {
  const [k, pon] = useState<string | null>(null), G = agrupa(l), g = G.find((x) => x.k === k);
  return <section className="apt" hidden={!l.length}><div className="sec"><span className="tile"><Ic n="alerta" /></span><h2>Quedó sin hacer</h2><b>{l.length}</b></div><div className="pila">{G.map((x) => (x.l.length > 1 ? <FilaGrupo key={x.k} g={x} haz={(y) => pon(y.k)} /> : <Tarjeta key={x.k} t={x.l[0]!} foto={foto} entero />))}</div>{g && <HojaGrupo g={g} cierra={() => pon(null)} />}</section>;
}
/** Los apartados del día, en el orden en que se leen. */
const Apartados = ({ l, d, foto }: { l: Vista[]; d: string; foto?: (id: string) => void }) => { const s = useEstado(); return <>{hojaDe(l, d, s.hoy, ficha(s)?.modulos ?? []).secciones.map((x) => <Bloque key={x.k} i={ICONO_S[x.k]} t={SECCION[x.k]} l={x.l} n={d <= s.hoy ? `${x.hechos} de ${x.l.length}` : x.l.length} {...(foto && { foto })} />)}</>; };
/** Lo suyo y lo que nadie tiene asignado. */
const esMio = (t: Vista, uid: string) => !!t.tecnicos[uid] || !Object.keys(t.tecnicos).length || t.completado?.por === uid || t.creado.por === uid;
function useMios() {
  const s = useEstado(), uid = s.yo!.uid;
  return useMemo(() => trabajos(s).filter((t) => esMio(t, uid)), [s.crudos, s.envios, s.confirmados, s.fichas, s.ap]);
}
export const Fallida = () => <Vacio i="sinred" t="No se han podido cargar los trabajos" b="Volver a intentar" haz={vuelveACargar}>No significa que no tengas ninguno. Comprueba la cobertura y vuelve a intentarlo.</Vacio>;
export const Atrasada = () => <button className="aviso ambar" onClick={vuelveACargar}><Ic n="sinred" />Lo que ves puede no estar al día. Actualizar</button>;
type Cat = 'todo' | Modulo;
type Filtro = 'todos' | 'tarde' | 'pend' | 'hechos';

function Hoy({ foto }: { foto: (id: string) => void }) {
  const s = useEstado(), uid = s.yo!.uid, mios = useMios(), mods = ficha(s)?.modulos ?? [], [cat0, ponCat] = useState<Cat>('todo'), [f, ponF] = useState<Filtro>('todos');
  // En vegetación y limpieza ya separan los apartados.
  const separa = mods.includes('incidencias') && mods.length > 1, cat = !separa || (cat0 !== 'todo' && !mods.includes(cat0)) ? 'todo' : cat0, M = mios.filter((t) => cat === 'todo' || t.modulo === cat);
  // Una incidencia sin día es de hoy si es suya. Las demás van aparte, debajo.
  const suelta = (t: Vista) => t.modulo === 'incidencias' && t.abierto && !!t.sinFecha && t.estado !== 'curso', T = M.map((t) => (suelta(t) && t.tecnicos[uid] ? { ...t, estado: t.estado, sinFecha: false, previsto: s.hoy } : t)), resto = M.filter((t) => suelta(t) && !t.tecnicos[uid]).sort((a, b) => aperturaDe(b).localeCompare(aperturaDe(a)));
  const h = hojaDe(T, s.hoy, s.hoy, mods), hoy = h.secciones.flatMap((x) => x.l), pend = hoy.filter((t) => t.abierto), hechos = hoy.filter((t) => !t.abierto), hay = hoy.length + h.tarde.length + resto.length;
  const V = f === 'todos' ? hoy : f === 'pend' ? pend : f === 'hechos' ? hechos : [];
  let c: ReactNode;
  if (s.carga === 'cargando' && !hay) c = <HuecoMovil />;
  else if (s.carga === 'error' && !hay) c = <Fallida />;
  else c = <>
    {separa && <Seg nombre="Módulo" v={cat} pon={ponCat} ops={[['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)]} />}
    <Kpis v={f} pon={ponF} l={[{ k: 'todos', n: hoy.length, t: 'Para hoy', c: 'sum' }, { k: 'tarde', n: h.tarde.length, t: 'Sin hacer', c: 'k-rojo' }, { k: 'pend', n: pend.length, t: 'Pendientes', c: 'k-ambar' }, { k: 'hechos', n: hechos.length, t: 'Hechos', c: 'k-verde' }]} />
    {s.carga === 'cargando' ? <p className="aviso azul" role="status"><Ic n="nube" />Cargando el resto</p> : s.carga === 'error' && s.enLinea ? <Atrasada /> : !s.enLinea ? <p className="aviso azul"><Ic n="sinred" />Sin conexión. Se enviará solo.</p> : hoy.length > 0 && !pend.length && <p className="aviso verde"><Ic n="ok" />Todo hecho por hoy.</p>}
    <Apartados l={V} d={s.hoy} foto={foto} />
    {(f === 'todos' || f === 'tarde') && <Tarde l={h.tarde} foto={foto} />}
    {f === 'todos' && <Bloque i="lista" t="Incidencias sin día puesto" l={resto} foto={foto} max={5} />}
    {!hay ? <Vacio i="ok" t="Hoy no tienes trabajos" b="Ver la semana" haz={() => ve('semana')}>Tu lista está al día. Si te falta alguno, avisa a la oficina.</Vacio> : !(f === 'tarde' ? h.tarde : V).length && !(f === 'todos' && (h.tarde.length || resto.length)) && <p className="nada">Ningún trabajo en este filtro.</p>}
  </>;
  return <><div className="tit"><h1>Hoy</h1><span>{enLargo(s.hoy)}</span></div>{c}</>;
}
function Semana({ foto }: { foto: (id: string) => void }) {
  const s = useEstado(), uid = s.yo!.uid, cerca = useMios(), act = lunesDe(s.hoy), [lunes, ponLunes] = useState(act), [dia, ponDia] = useState(''), fin = sumaDias(lunes, 6);
  // El móvil lleva encima esta semana y la siguiente. Las demás se piden al llegar a ellas.
  const lejos = lunes < act || lunes > sumaDias(act, 7), v = usePrevistos(ficha(s)?.modulos ?? [], lejos ? lunes : null, fin, true), mios = lejos ? (v.d ?? []).filter((t) => esMio(t, uid)) : cerca;
  const dias = Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)), d = dias.includes(dia) ? dia : dias.includes(s.hoy) ? s.hoy : dias[0]!;
  const de = (x: string) => mios.filter((t) => enDia(t, x, s.hoy) === 'toca'), L = de(d);
  return (
    <><div className="tit"><h1>Semana</h1><span>{enCorto(lunes).slice(0, 5)} a {enCorto(fin).slice(0, 5)}</span></div>
      <Semanas lunes={lunes} hoy={s.hoy} pon={ponLunes} />
      <div className="dias" role="group" aria-label="Día">{dias.map((x) => <button key={x} aria-pressed={x === d} aria-label={`${enLargo(x)}, ${de(x).filter((t) => !t.abierto).length} hechos de ${de(x).length}`} className={x === s.hoy ? 'hoy' : ''} onClick={() => ponDia(x)}><span>{'LMXJVSD'[diaSemana(x) - 1]}</span><b>{Number(x.slice(8))}</b><i>{de(x).length ? (x <= s.hoy ? `${de(x).filter((t) => !t.abierto).length}/${de(x).length}` : de(x).length) : ''}</i></button>)}</div>
      {lejos && v.mal ? <Vacio i="sinred" t="Esta semana no está en el móvil">Hace falta cobertura para verla. Esta y la siguiente sí van contigo.</Vacio> : (lejos ? !v.d : s.carga === 'cargando' && !mios.length) ? <HuecoMovil /> : !lejos && s.carga === 'error' && !mios.length ? <Fallida /> : L.length ? <><p className="dia-t">{enLargo(d)}</p><Apartados l={L} d={d} {...(d <= s.hoy && !lejos && { foto })} /></> : <p className="nada">Nada previsto este día.</p>}</>
  );
}
function Buscar() {
  const s = useEstado(), [q, pon] = useState(''), mods = ficha(s)?.modulos ?? [], viejos = usePorNumero(q, mods), L = q.trim().length < 2 ? [] : [...new Map([...viejos.filter((t) => !t.baja), ...trabajos(s).filter((t) => coincide(t, q))].map((t) => [t.id, t])).values()].sort(orden).slice(0, 40);
  return (
    <><div className="tit"><h1>Buscar</h1><span>{s.aeropuertos[s.ap]?.nombre}</span></div>
      <label className="bus tar"><Ic n="buscar" /><input type="search" autoFocus placeholder="Número, trabajo o lugar" aria-label="Buscar trabajos" value={q} onChange={(e) => pon(e.target.value)} /></label>
      {L.length ? <Bloque i="lista" t="Resultados" l={L} entero /> : <p className="nada">{q.trim().length < 2 ? 'Busca entre los abiertos y los cerrados esta semana.' : 'Ningún trabajo coincide.'}</p>}
      {q.trim().length > 1 && mods[0] && s.enLinea && <button className="b2" onClick={() => { buscaEnHistorico(s.ap, mods[0]!, q.trim(), s.hoy); ve('historico'); }}><Ic n="libro" />Buscar en el último año</button>}</>
  );
}
export function Ajustes() {
  const s = useEstado(), m = ficha(s), { boton, dialogo } = usaSalida();
  return (
    <><Apt i="persona" t="Tu cuenta" c="filas"><dl className="dl"><div><dt>Nombre</dt><dd>{m?.nombre}</dd></div><div><dt>Perfil</dt><dd>{m && PERFIL[m.perfil].nombre}</dd></div><div><dt>Aeropuerto</dt><dd>{s.aeropuertos[s.ap]?.nombre}</dd></div></dl></Apt>
      <Apt i="nube" t="Envíos"><ListaEnvios /></Apt>
      <Apt i="campana" t="Avisos" c="filas"><PreferenciasAvisos /></Apt>
      <Apt i="sol" t="Aspecto"><Seg<Tema> nombre="Tema" v={s.tema} pon={ponTema} ops={[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]} /></Apt>
      {puedo('personas', s) && <><CopiasDeSeguridad /><UsoGratuito /></>}
      <div className="fin">{boton}</div>{dialogo}</>
  );
}
export function Tecnico() {
  const s = useEstado(), r = useRuta(), v = r[0] || 'hoy', [crea, ponCrea] = useState(false), plan = puedo('planificar', s), avisa = puedo('trabajar', s) && (plan || !!ficha(s)?.modulos.some((m) => m !== 'preventivos'));
  useEffect(() => { if (s.enLinea && s.zonas?.length) { const t = setTimeout(() => void llevaFotos(s.zonas!), 4000); return () => clearTimeout(t); } }, [s.ap, s.enLinea, !!s.zonas?.length]);
  useEffect(() => { if (s.enLinea) void llevaPlanos(s.ap, ficha(s)?.modulos ?? []); }, [s.ap, s.enLinea, ficha(s)?.modulos.join()]);
  const mapa = !!ficha(s)?.modulos.includes('vegetacion'), pend = s.envios.length, mal = s.envios.some((x) => x.estado === 'rechazado');
  const foto = (id: string) => { sessionStorage.setItem('camara', id); abre(id); };
  const Pie = ({ i, t, k }: { i: Icono; t: string; k: string }) => <button aria-current={v === k || (k === 'plano' && v === 'revisa') || (k === 'mas' && v === 'buscar' && mapa) ? 'page' : undefined} onClick={() => ve(k)}><Ic n={i} />{t}{k === 'mas' && pend > 0 && <i className={mal ? 'mal' : ''}>{pend}</i>}</button>;
  const semana = <Pie i="plan" t="Semana" k="semana" />;
  return (
    <div className="movil">
      <header className="cab"><Logo />{ENTORNO !== 'produccion' && <b className="test">TEST</b>}<Campana /><Aeropuertos /></header>
      {(v === 'plano' || v === 'revisa') && mapa ? <PantallaMapa key={s.ap} lista={v === 'revisa'} /> : <div className="rollo" key={v}>{v === 'semana' ? <Semana foto={foto} /> : v === 'buscar' ? <Buscar /> : v === 'mas' || v === 'envios' ? <><div className="tit"><h1>Más</h1><span>{enCorto(diaDe(Date.now()))}</span></div>{plan && <button className="b2" onClick={() => ve('trabajos')}><Ic n="lista" />Ir a la oficina</button>}{mapa && <button className="b2" onClick={() => ve('buscar')}><Ic n="buscar" />Buscar un trabajo</button>}{!plan && <div className="apt filas"><div className="sec"><span className="tile"><Ic n="libro" /></span><h2>Consultar</h2></div><div className="rejilla-c"><button className="b2" onClick={() => ve('historico')}><Ic n="libro" />Histórico</button><button className="b2" onClick={() => ve('estadisticas')}><Ic n="grafico" />Estadísticas</button>{ficha(s)?.modulos.some((m) => m === 'vegetacion' || m === 'limpieza') && <button className="b2" onClick={() => ve('partes')}><Ic n="sello" />Partes</button>}</div></div>}<Ajustes /></> : <Hoy foto={foto} />}</div>}
      <nav className={`pie ${avisa ? '' : 'c4'}`} aria-label="Principal"><Pie i="lista" t="Hoy" k="hoy" />{mapa && <Pie i="mapa" t="Plano" k="plano" />}{!(mapa && avisa) && semana}{avisa && <button onClick={() => ponCrea(true)}><Ic n="mas" />Avisar</button>}{mapa && avisa ? semana : !mapa && <Pie i="buscar" t="Buscar" k="buscar" />}<Pie i="menu" t="Más" k="mas" /></nav>
      {crea && <FormTrabajo cierra={() => ponCrea(false)} />}
    </div>
  );
}

// Resumen: qué pide que alguien haga algo, cómo va la semana y qué se ha movido. Solo del aeropuerto elegido.
import { useState, type ReactNode } from 'react';
import { enCorto, enLargo, lunesDe, sumaDias } from '../../comun/fechas.ts';
import { aperturaDe } from '../../comun/operaciones.ts';
import { puede, type Modulo } from '../../comun/permisos.ts';
import { corto, enDia, hojaDe, quedoMal, quienDe, SECCION, SECCIONES, seccionDe, type Seccion } from '../../comun/plan.ts';
import { copiaVieja, gasto, nivelUso, USO, type Autoria } from '../../comun/tipos.ts';
import { NIVEL, NIVELES, situa } from '../../comun/vegetacion.ts';
import { Ic, type Icono } from '../iconos.tsx';
import { ficha, manda, puedo, sinLeer, trabajos, useEstado, vuelveACargar, zonas, type Vista } from '../nucleo.ts';
import { Acceso, claseDe, Contadores, Fa, Franja, Hueco, ListaLarga, Nadie, Nota, Opt, Trozos, useRecuerdo, vaTarde } from '../piezas.tsx';
import { abre, ve } from '../ruta.ts';
import { usePrevistos } from '../vivo.ts';
import { Actuacion, HojaRazon, NoLeido, RAZON, usaOrden, usePiden, type Razon } from './comun.tsx';
import { cambiaAp } from './marco/estructura.ts';
import { useCopias } from './config/Copias.tsx';
import { useUso } from './config/Uso.tsx';
import { useFestivos } from './mantenimientos/Repetir.tsx';
import { usePendiente } from './paneles/MisTareas.tsx';
import { alDia } from './planificacion/Planificacion.tsx';

/** Lo que hay que mirar de la propia app: una copia que no se ha hecho, el uso alto o alguien que pide acceso. */
function DeLaApp() {
  const s = useEstado(), si = s.yo!.aeropuertos.find((a) => puede(s.fichas[a] ?? null, 'personas')), c = useCopias(!!si && manda(s)), n = usePiden(!!si), u = useUso(!!si);
  if (!si) return null;
  const alto = (u?.medidas ?? []).filter((m) => nivelUso(m)).sort((a, b) => gasto(b)! - gasto(a)!)[0], mal = c !== undefined && (copiaVieja(c, Date.now()) || c!.mal > c!.en);
  // Se mira desde el aeropuerto donde se puede.
  const va = (k: string) => { if (!puedo('personas', s)) cambiaAp(si); ve(k); };
  return <>{mal && <Franja i="alerta" k="rojo" t={c?.en ? 'La copia de seguridad no se está haciendo' : 'Todavía no hay copia de seguridad'} s="Ver" haz={() => va('copias')} />}{alto && <Franja i="alerta" k={nivelUso(alto)} t={`${USO[alto.id].nombre}: ${gasto(alto)} % del tope gratuito`} s="Ver" haz={() => va('uso')} />}{n > 0 && <Franja i="correo" k="ambar" t={n === 1 ? '1 persona pide acceso' : `${n} personas piden acceso`} s="Ver" haz={() => va('personas')} />}</>;
}
/** La banda de arriba. Plegada al entrar; si se abre, sigue abierta al volver. Lo extraordinario se ve siempre. */
function Atencion() {
  const s = useEstado(), { l, n, meses, falta, espera } = usePendiente(), [ab, ponAb] = useRecuerdo('aten', false), [ver, ponVer] = useState<Razon | null>(null), sitio = s.aeropuertos[s.ap]?.nombre ?? s.ap, C = l.filter((x) => x.k !== 'extra'), X = trabajos(s).filter((t) => RAZON.extra.si(t, s.hoy));
  // Con una cifra a medias no se dice ninguna: la banda sale entera, a la vez que el globo de «Mis tareas».
  if (espera) return <Hueco altos={[88]} />;
  if (!n && !meses) return <section className="caja aten bien"><div className="arr"><span className="cuad"><Ic n="ok" /></span><div><h2>Todo al día</h2><p>{falta ? `Falta mirar ${falta}` : `Nada pendiente en ${sitio}`}</p></div></div></section>;
  return (
    <><section className={`caja aten${l.some((x) => x.n && x.c === 'rojo') ? '' : ' media k-ambar'}`}><div className="arr"><span className="cuad"><Ic n="alerta" /></span>
      <div><h2>Requiere atención</h2><p><Trozos l={[n > 0 && <><b>{n}</b> {n === 1 ? 'pendiente' : 'pendientes'}</>, meses > 0 && `${meses} ${meses === 1 ? 'mes' : 'meses'} sin certificar`, falta && `falta mirar ${falta}`]} /></p></div>
      <button type="button" className="ver" aria-expanded={ab} onClick={() => ponAb(!ab)}>{ab ? 'Ocultar' : 'Ver'}<Ic n={ab ? 'arriba' : 'abajo'} /></button></div>
      {X.length > 0 && <div className="ext"><Opt i="rayo" t={X.length > 1 ? `${X.length} actuaciones extraordinarias` : X[0]!.titulo} s={X.length > 1 ? 'Ver cuáles son' : 'Actuación extraordinaria'} k="rojo" haz={() => (X.length > 1 ? ponVer('extra') : abre(X[0]!.id))} /></div>}
      {ab && <div style={{ '--n': C.length } as React.CSSProperties}><Contadores l={C.map((x) => ({ k: x.k, i: x.i, n: x.n, t: x.t, c: x.c, haz: () => (x.ver ? ponVer(x.ver) : x.va!()) }))} /></div>}</section>
      {ver && <HojaRazon k={ver} cierra={() => ponVer(null)} />}</>
  );
}

/* ---------- Resumen general: cada casilla elige las barras de debajo ---------- */
interface Barra { t: string; n: number; c: string }
interface Casilla { k: string; i: Icono; t: string; n: ReactNode; /** Título y frase de sus barras */ que: string; nota: string; l: Barra[] }
const SERIE = ['verde', 'nar', 'azul', 'viola', 'petro'];
/** De más a menos. Las que pasan de `max` van juntas en «Otros». */
function porNombre(l: string[], max = 6): Barra[] {
  const m = new Map<string, number>();
  for (const x of l) m.set(x, (m.get(x) ?? 0) + 1);
  const O = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')), r = O.slice(max).reduce((a, x) => a + x[1], 0);
  return [...O.slice(0, max).map(([t, n], i) => ({ t, n, c: SERIE[i] ?? 'gris' })), ...(r ? [{ t: 'Otros', n: r, c: 'gris' }] : [])];
}
const cuantas = (l: Vista[], f: (t: Vista) => boolean) => l.filter(f).length;
function casillas(A: Vista[], mods: readonly Modulo[], hoy: string, Z: { nivel: keyof typeof NIVEL }[] | null, semana: ReactNode): Casilla[] {
  const inc = A.filter((t) => t.modulo === 'incidencias'), prev = A.filter((t) => t.modulo === 'preventivos'), verde = A.filter((t) => ['desbroce', 'vallado'].includes(seccionDe(t))), av = A.filter((t) => seccionDe(t) === 'avisos'), veg = mods.includes('vegetacion'), campo = veg || mods.includes('limpieza');
  const gente = A.flatMap((t) => Object.values(t.tecnicos)), sinT = cuantas(A, (t) => !Object.keys(t.tecnicos).length), sitios = A.map((t) => t.lugar).filter(Boolean);
  const porFecha = (l: Vista[]): Barra[] => { const tarde = cuantas(l, (t) => vaTarde(t, hoy)), ya = cuantas(l, (t) => !vaTarde(t, hoy) && enDia(t, hoy, hoy) === 'toca'); return [{ t: 'Quedó sin hacer', n: tarde, c: 'rojo' }, { t: 'Hoy', n: ya, c: 'nar' }, { t: 'Próximas dos semanas', n: l.length - tarde - ya, c: 'verde' }]; };
  return [
    { k: 'semana', i: 'plan', t: 'Esta semana', n: semana, que: 'Trabajo de cada día', nota: 'Lo hecho sobre lo previsto. Toca un día para abrirlo.', l: [] },
    ...(campo ? [] : [{ k: 'lugares', i: 'lugar' as const, t: 'Lugares', n: new Set(sitios).size, que: 'Abiertos por lugar', nota: 'Dónde hay más trabajo abierto.', l: porNombre(sitios) }]),
    ...(veg ? [{ k: 'zonas', i: 'mapa' as const, t: 'Zonas', n: Z ? Z.length : '…', que: 'Estado de las zonas', nota: 'Cómo está cada zona hoy.', l: Z ? NIVELES.map((x) => ({ t: NIVEL[x].nombre, n: Z.filter((z) => z.nivel === x).length, c: NIVEL[x].c })) : [] }] : []),
    { k: 'gente', i: 'personas', t: 'Técnicos', n: new Set(gente).size, que: 'Abiertos por técnico', nota: 'Un trabajo con dos técnicos cuenta en los dos.', l: [...porNombre(gente), { t: 'Sin técnico', n: sinT, c: 'gris' }] },
    // Con un solo módulo de Vigo sería la misma cifra dos veces.
    ...(!campo && mods.length < 2 ? [] : [{ k: 'todo', i: 'lista' as const, t: 'Actuaciones', n: A.length, que: 'Qué hay abierto', nota: mods.includes('incidencias') || veg ? `${veg ? 'Avisos, puntuales y extraordinarias, tengan el día que tengan.' : 'Incidencias, tengan el día que tengan.'} Lo demás, hasta dentro de dos semanas.` : 'Lo abierto, hasta dentro de dos semanas.', l: porNombre(A.map((t) => SECCION[seccionDe(t)]), SECCIONES.length) }]),
    ...(mods.includes('incidencias') ? [{ k: 'inc', i: 'alerta' as const, t: 'Incidencias', n: inc.length, que: 'Estado de las incidencias', nota: 'Las incidencias abiertas, por estado.', l: [{ t: 'Pendientes', n: cuantas(inc, (t) => t.estado === 'previsto'), c: 'ambar' }, { t: 'En curso', n: cuantas(inc, (t) => t.estado === 'curso'), c: 'azul' }, { t: 'Sin material', n: cuantas(inc, (t) => t.estado === 'material'), c: 'gris' }] }] : []),
    ...(mods.includes('preventivos') ? [{ k: 'prev', i: 'escudo' as const, t: 'Preventivos', n: prev.length, que: 'Preventivos por fecha', nota: 'Los preventivos abiertos, según cuándo tocan.', l: porFecha(prev) }] : []),
    ...(veg ? [{ k: 'verde', i: 'verde' as const, t: 'Desbroce', n: verde.length, que: 'Desbroce por fecha', nota: 'Zonas y vallados con trabajo puesto.', l: porFecha(verde) }, { k: 'avisos', i: 'campana' as const, t: 'Avisos', n: av.length, que: 'Avisos por tipo', nota: 'Avisos y peligros sin resolver.', l: porNombre(av.map(claseDe)) }] : []),
  ];
}
const Fila = ({ t, n, de, c, cifra }: { t: string; n: number; de: number; c: string; cifra: ReactNode }) => <><span className="ro una" title={t}>{t}</span><span className={`via k-${c}`}>{n > 0 && <i style={{ width: `calc(${(n / de) * 100}% + 2px)` }} />}</span>{cifra}</>;
const Barras = ({ l }: { l: Barra[] }) => { const de = Math.max(1, ...l.map((x) => x.n)); return <ul className="barr">{l.map((x) => <li key={x.t} className={x.n ? '' : 'sinp'}><Fila {...x} de={de} cifra={<em>{x.n}</em>} /></li>)}</ul>; };

/* ---------- Actividad reciente: lo último que le ha pasado a cada trabajo ---------- */
const QUE: Record<Seccion, [hecho: string, nuevo?: string]> = {
  extra: ['Extraordinaria terminada', 'Extraordinaria nueva'], preventivos: ['Preventivo hecho'], incidencias: ['Incidencia terminada', 'Incidencia nueva'], avisos: ['Aviso resuelto', 'Aviso nuevo'], mensual: ['Checklist hecho'], diario: ['Checklist hecho'],
  desbroce: ['Desbroce hecho'], vallado: ['Tramo hecho'], puntual: ['Actuación terminada', 'Actuación nueva'], parte: ['Parte hecho'],
};
/** Lo que crea una serie o la planificación no es actividad: llenaría la lista el día que se renueva. */
function actividad(T: Vista[], hoy: string) {
  const desde = sumaDias(hoy, -7), hora = (a?: Autoria) => a?.movil ?? a?.en ?? '';
  return T.flatMap((t) => {
    const [hecho, nuevo] = QUE[seccionDe(t)];
    if (!t.abierto) { const dia = t.completado?.dia ?? t.cerrado ?? ''; return dia >= desde ? [{ t, dia, en: hora(t.completado), k: t.estado === 'noaplica' ? 'gris' : 'verde', que: t.estado === 'noaplica' ? 'No aplica' : hecho, por: quienDe(t) }] : []; }
    const dia = aperturaDe(t);
    return nuevo && dia >= desde ? [{ t, dia, en: hora(t.creado), k: 'ambar', que: nuevo, por: t.creado.por === 'origen' ? '' : t.creado.nombre }] : [];
  }).sort((a, b) => b.dia.localeCompare(a.dia) || b.en.localeCompare(a.en) || a.t.id.localeCompare(b.t.id));
}

export function Resumen() {
  return <div className="res"><DeLaApp /><Cuerpo /></div>;
}
function Cuerpo() {
  const s = useEstado(), { lejos } = usePendiente(), mods = ficha(s)?.modulos ?? [], T = trabajos(s), lunes = lunesDe(s.hoy), sem = usePrevistos(mods, lunes, sumaDias(lunes, 6), true), fest = useFestivos()?.dias ?? {}, [ve1, ponVe] = useRecuerdo('resumen-ve', 'semana'), [todo, ponTodo] = useRecuerdo('resumen-actividad', false);
  const A = actividad(T, s.hoy);
  usaOrden(A.map((x) => x.t.id));
  if (sinLeer(s)) return <NoLeido t="No se ha podido cargar el resumen" fila={(t) => <Actuacion key={t.id} t={t} />} />;
  if (s.carga === 'cargando' || !lejos) return <div className="esq aparece" role="status" aria-busy="true" aria-label="Cargando"><div className="hue" style={{ height: 88 }} /><div className="cas">{[1, 2, 3, 4, 5, 6].map((x) => <div key={x} className="hue cas-h" />)}</div>{[64, 224, 66, 66, 66].map((h, i) => <div key={i} className="hue" style={{ height: h }} />)}</div>;
  // Los mismos trabajos y la misma cuenta que la hoja de cada día.
  const corta = sem.mal || sem.parte, juntos = !corta && sem.d ? [...new Map([...T, ...sem.d].map((t) => [t.id, t])).values()] : null, h = hojaDe(juntos ?? T, s.hoy, s.hoy, mods), dias = Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)).map((d) => ({ d, x: d === s.hoy ? h : juntos && hojaDe(juntos, d, s.hoy, mods) })), suma = (k: 'hechos' | 'total') => dias.reduce((a, { x }) => a + (x?.[k] ?? 0), 0);
  const Z = zonas(s)?.filter((z) => z.clase !== 'senal').map((z) => ({ nivel: situa(z, s.hoy, s.cfgVeg).nivel })) ?? null, C = casillas(T.filter((t) => t.abierto), mods, s.hoy, Z, juntos ? <>{suma('hechos')}<small> de {suma('total')}</small></> : corta ? '–' : '…'), v = C.find((x) => x.k === ve1) ?? C[0]!;
  return (
    <><Atencion />
      <h2 className="tit">Resumen general</h2>
      <div className={`cas n${C.length}`} role="group" aria-label="Resumen general">{C.map((x) => <button type="button" key={x.k} aria-pressed={x === v} onClick={() => ponVe(x.k)}><Ic n={x.i} /><b>{x.n}</b><span>{x.t}</span></button>)}</div>
      <Acceso i="plan" t={`Hoy, ${enLargo(s.hoy).toLowerCase()}`} s={[fest[s.hoy], h.total ? `${h.hechos} de ${h.total} hechos` : 'Nada previsto'].filter(Boolean).join(' · ')} haz={() => alDia(s.ap, s.hoy)} />
      <h2 className="tit">{v.que}</h2>
      {v.k !== 'semana' ? (v.l.some((x) => x.n) ? <Barras l={v.l} /> : <Nadie>Nada abierto</Nadie>) : corta ? <><Nota i="alerta" k="ambar">No se ha podido cargar la semana. Hace falta conexión.</Nota><button type="button" className="b2 mas-l" onClick={vuelveACargar}>Reintentar</button></>
        : <div className="barr">{dias.map(({ d, x }) => { const mal = !!juntos && quedoMal(juntos, d, s.hoy), t = `${enLargo(d).split(' ').slice(0, 2).join(' ')}${d === s.hoy ? ' · hoy' : fest[d] ? ` · ${fest[d]}` : ''}`, cuenta = !x ? '…' : x.total ? `${x.hechos} de ${x.total}` : 'Libre'; return (
          <button type="button" key={d} className={x?.total === 0 ? 'sinp' : ''} aria-current={d === s.hoy ? 'date' : undefined} aria-label={`${enLargo(d)}${fest[d] ? `, ${fest[d]}` : ''}: ${!x ? 'cargando' : x.total ? `${cuenta} hechos${mal ? ', quedó algo sin hacer' : ''}` : 'libre'}`} onClick={() => alDia(s.ap, d)}><Fila t={t} n={x?.hechos ?? 0} de={x?.total || 1} c={d === s.hoy ? 'nar' : 'verde'} cifra={<em className={mal ? 't-rojo' : ''}>{cuenta}</em>} /></button>); })}</div>}
      {!(v.k === 'semana' && corta) && <Nota>{v.nota}{lejos === 'mal' && !['semana', 'zonas', 'prev', 'verde'].includes(v.k) && ' Falta mirar lo de más adelante.'}</Nota>}
      <div className="tit tit-b"><h2>Actividad reciente · 7 días</h2>{A.length > 3 ? <button type="button" aria-expanded={todo} aria-label={todo ? 'Ver solo lo último' : `Ver los ${A.length} movimientos`} onClick={() => ponTodo(!todo)}><em>{A.length}</em><Ic n={todo ? 'arriba' : 'der'} /></button> : A.length > 0 && <em>{A.length}</em>}</div>
      {A.length ? <ListaLarga l={todo ? A : A.slice(0, 3)} c="filas" nombre="Actividad reciente">{({ t, dia, k, que, por }) => <Fa key={t.id} id={t.id} k={k} t={`${que} · ${corto(t)}`} s={[t.lugar, enCorto(dia), por]} haz={() => abre(t.id)} />}</ListaLarga> : <Nadie>Sin movimientos en los últimos 7 días</Nadie>}</>
  );
}

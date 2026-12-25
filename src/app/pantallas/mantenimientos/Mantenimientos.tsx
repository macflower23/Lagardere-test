// Cada mantenimiento: cada cuánto toca, cuándo se hizo, cuándo vuelve a tocar y qué quedó sin hacer. `#/mantenimientos/m:<id>` abre su detalle.
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { enCorto, enLargo, type Dia } from '../../../comun/fechas.ts';
import { responde, type Tipo } from '../../../comun/fichas.ts';
import { estaAtrasado } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { quienDe } from '../../../comun/plan.ts';
import { horizonte, nombreRegla, ubicacion, veces, type Serie } from '../../../comun/series.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { Ic } from '../../iconos.tsx';
import { trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Busca, Datos, Fallida, Fase, Hoja, HuecoPc, llano, Nadie, NoCoincide, oficio, Panel, Pes, Pil, useRecuerdo, usePes, Vacio, Vis } from '../../piezas.tsx';
import { abre, cierra, useRuta } from '../../ruta.ts';
import { Fila } from '../planificacion/Dia.tsx';
import { useMantenimientos } from './datos.ts';
import { HojaTipo } from './Fichas.tsx';
import { HojaSerie, useFestivos } from './Repetir.tsx';

/** Las últimas veces que se hizo cada uno. Sin respuesta queda sin dato: «Nunca» sería mentira. */
function useUltimos(ids: { id: string; modulo: Modulo }[]): Record<string, Trabajo[] | undefined> {
  const s = useEstado(), k = `${s.ap}|${ids.map((x) => x.id).join()}`, [v, pon] = useState<{ k: string; l: Record<string, Trabajo[] | undefined> }>({ k: '', l: {} });
  useEffect(() => {
    let vive = true;
    void Promise.all(ids.map(async (x) => [x.id, (await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', x.modulo), where('tipo', '==', x.id), where('estado', '==', 'completado'), orderBy('previsto', 'desc'), limit(4))).catch(() => null))?.docs.map((d) => d.data() as Trabajo).filter((t) => !t.baja)] as const)).then((l) => vive && pon({ k, l: Object.fromEntries(l) }));
    return () => { vive = false; };
  }, [k]);
  return v.k === k ? v.l : {};
}
interface Mant { t: Tipo; S: Serie[]; falta: Vista[]; ultimos: Trabajo[] | undefined; proximo: Dia | null }
/** El programa: cada cuánto toca cada mantenimiento, cuándo se hizo, cuándo vuelve a tocar y qué quedó sin hacer. */
function usePrograma(T: Tipo[], S: Serie[]) {
  const s = useEstado(), fest = useFestivos()?.dias ?? {}, A = trabajos(s), act = T.filter((t) => t.activo), ult = useUltimos(act);
  const M = act.map((t): Mant => {
    const suyas = S.filter((x) => x.tipo === t.id), mios = A.filter((x) => x.tipo === t.id), abiertos = mios.filter((x) => x.abierto && x.previsto >= s.hoy).map((x) => x.previsto), regla = suyas.map((x) => veces(x.regla, x.desde, horizonte(s.hoy), fest).find((v) => v.dia > s.hoy)?.dia).filter((x): x is Dia => !!x);
    return { t, S: suyas, falta: mios.filter((x) => estaAtrasado(x, s.hoy)).sort((a, b) => a.previsto.localeCompare(b.previsto)), ultimos: ult[t.id], proximo: [...abiertos, ...regla].sort()[0] ?? null };
  });
  return M;
}
type Grupo = 'falta' | 'hoy' | 'bien' | 'sin';
const grupo = (m: Mant, hoy: Dia): Grupo => (m.falta.length ? 'falta' : m.proximo === hoy ? 'hoy' : m.S.length || m.proximo ? 'bien' : 'sin');
const GRUPO: Record<Grupo, [string, string]> = { falta: ['Con días sin hacer', 'rojo'], hoy: ['Tocan hoy', 'ambar'], bien: ['Al día', 'verde'], sin: ['No se repiten', 'gris'] };
const Situacion = ({ m, hoy }: { m: Mant; hoy: Dia }) => { const g = grupo(m, hoy); return <Pil c={GRUPO[g][1]} i={g === 'falta' ? 'alerta' : g === 'hoy' ? 'hora' : 'ok'}>{g === 'falta' ? `${m.falta.length} sin hacer` : g === 'hoy' ? 'Toca hoy' : g === 'bien' ? 'Al día' : 'Puntual'}</Pil>; };
const cada = (m: Mant) => (m.S.length ? m.S.map((x) => nombreRegla(x.regla)).join(' y ') : 'No se repite');
const ultima = (m: Mant) => { const u = m.ultimos?.[0]; return u ? enCorto(u.completado?.dia ?? u.previsto) : m.ultimos ? 'Nunca' : 'Sin dato'; };
const proxima = (m: Mant, hoy: Dia) => (m.proximo === hoy ? 'Hoy' : m.proximo ? enCorto(m.proximo) : 'Sin fecha');
const iconoDe = (t: Tipo) => oficio({ modulo: t.modulo, categoria: t.nombre, titulo: t.nombre } as Trabajo);

export function Mantenimientos() {
  const s = useEstado(), r = useRuta(), { mods, T, S, listo, mal } = useMantenimientos(), M = usePrograma(T, S), [q, ponQ] = useRecuerdo('mant-q', ''), [vista, ponVista] = useRecuerdo<'reja' | 'kanban'>('vista-mantenimientos', 'reja'), [ed, ponEd] = useState<Tipo | null>(null), [se, ponSe] = useState<Serie | null>(null), [pleg, ponPleg] = useRecuerdo<string[]>('mant-pleg', []);
  const V = M.filter((m) => llano(`${m.t.nombre} ${m.t.lugar}`).includes(llano(q.trim()))).sort((a, b) => b.falta.length - a.falta.length || (a.proximo ?? '9').localeCompare(b.proximo ?? '9') || a.t.nombre.localeCompare(b.t.nombre, 'es')), id = r[1]?.startsWith('m:') ? r[1].slice(2) : '', x = M.find((m) => m.t.id === id);
  const Carta = ({ m }: { m: Mant }) => <button type="button" className="man" data-k={m.t.id} onClick={() => abre(`m:${m.t.id}`)}><span className="ar"><span className="gi"><Ic n={iconoDe(m.t)} /></span><Situacion m={m} hoy={s.hoy} /></span><h3 className="dosl">{m.t.nombre}</h3><p className="cada"><Ic n="repite" /><span className="una">{cada(m)}</span></p><dl><div><dt>Última vez</dt><dd>{ultima(m)}</dd></div><div><dt>Próxima</dt><dd>{proxima(m, s.hoy)}</dd></div></dl></button>;
  if (mal) return <Fallida />;
  if (!listo) return <HuecoPc />;
  return (
    <><Busca v={q} pon={ponQ} que="Buscar mantenimiento…" /><Vis v={vista} pon={ponVista} ops={[['reja', 'Cuadrícula', 'grid'], ['kanban', 'Kanban', 'kanban']]} />
      {!V.length ? (M.length ? <NoCoincide uno="Ninguno" quita={() => ponQ('')} /> : <Vacio i="repite" t="Todavía no hay mantenimientos">Crea antes su ficha en Configuración › Fichas.</Vacio>)
        : vista === 'reja' ? <div className="reja">{V.map((m) => <Carta key={m.t.id} m={m} />)}</div>
          : (Object.keys(GRUPO) as Grupo[]).map((g, i) => { const l = V.filter((m) => grupo(m, s.hoy) === g), ab = !pleg.includes(g); return <section key={g} aria-label={GRUPO[g][0]}><Fase i={i + 1} t={GRUPO[g][0]} n={l.length} k={GRUPO[g][1]} abierta={ab} toca={() => ponPleg(ab ? [...pleg, g] : pleg.filter((y) => y !== g))} />{ab && (l.length ? <div className="reja">{l.map((m) => <Carta key={m.t.id} m={m} />)}</div> : <Nadie>Ninguno en este estado</Nadie>)}</section>; })}
      {x && <Detalle key={x.t.id} m={x} edita={() => ponEd(x.t)} plan={x.S[0] ? () => ponSe(x.S[0]!) : null} />}
      {ed && <HojaTipo t={ed} mods={mods} series={S.filter((y) => y.tipo === ed.id).length} cierra={() => ponEd(null)} />}
      {se && T.find((t) => t.id === se.tipo) && <HojaSerie serie={se} tipo={T.find((t) => t.id === se.tipo)!} cierra={() => ponSe(null)} />}</>
  );
}
function Detalle({ m, edita, plan }: { m: Mant; edita: () => void; plan: (() => void) | null }) {
  const s = useEstado(), id = usePes(), [v, pon] = useState<'datos' | 'falta' | 'hechos'>('datos'), t = m.t, hechos = m.ultimos ?? [], quien = quienDe(hechos[0] ?? { tecnicos: m.S[0]?.tecnicos ?? {} }), que = t.bloques.filter((b) => responde(b) || b.clase === 'foto');
  return (
    <Hoja conRuta t={t.nombre} sub={`${MODULO[t.modulo].uno} · ${cada(m)}`} cierra={cierra} fijo={<Pes id={id} nombre="Apartados" v={v} pon={pon} ops={[['datos', 'Datos'], ['falta', `Sin hacer ${m.falta.length}`], ['hechos', `Hechos ${hechos.length}`]]} />} pie={<><button type="button" className="b2" onClick={edita}><Ic n="lapiz" />Editar ficha</button>{plan && <button type="button" className="b1" onClick={plan}><Ic n="plan" />Cambiar el plan</button>}</>}>
      <Panel id={id} k="datos" v={v}><Apt i="plan" t="Cuándo toca" c="filas"><Datos l={[['Se repite', cada(m)], m.S[0]?.hora && ['Hora', m.S[0].hora], ['Última vez', ultima(m)], ['Próxima', m.proximo === s.hoy ? <Pil c="ambar" i="hora">Toca hoy</Pil> : m.proximo ? enLargo(m.proximo) : 'Sin fecha']]} /></Apt>
        <Apt i="lugar" t="Dónde y quién" c="filas"><Datos l={[['Lugar', t.ciclo ? `Hoy, ${ubicacion(t.ciclo, s.hoy)}` : m.S[0]?.lugar || t.lugar || 'Sin lugar'], ['Técnico', quien || 'Sin técnico']]} /></Apt>
        {que.length > 0 && <Apt i="regla" t="Qué se hace" n={que.length} c="filas"><ul className="panel pasos uno">{que.map((b) => <li key={b.id}><span className="t-mut"><Ic n={b.clase === 'numero' ? 'regla' : b.clase === 'foto' ? 'foto' : 'ok'} /></span><span><b>{b.texto || 'Foto'}</b><small>{b.clase === 'numero' ? [b.min !== undefined && `mínimo ${b.min}`, b.max !== undefined && `máximo ${b.max}`, b.unidad].filter(Boolean).join(' · ') || 'Una medida' : b.clase === 'sino' ? 'Sí o no' : b.clase === 'foto' ? 'Una foto' : 'Una respuesta'}</small></span></li>)}</ul></Apt>}</Panel>
      <Panel id={id} k="falta" v={v}>{m.falta.length ? <div className="filas">{m.falta.map((x) => <Fila key={x.id} t={x} fecha />)}</div> : <Nadie>Nada sin hacer</Nadie>}</Panel>
      <Panel id={id} k="hechos" v={v}>{hechos.length ? <div className="filas">{hechos.map((x) => <Fila key={x.id} t={{ ...x, porEnviar: 0, rechazados: 0 }} fecha />)}</div> : <Nadie>{m.ultimos ? 'Todavía no se ha hecho' : 'No se ha podido cargar'}</Nadie>}</Panel>
    </Hoja>
  );
}

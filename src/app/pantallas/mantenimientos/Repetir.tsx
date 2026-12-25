// Lo que se repite: cada cuánto, quién y dónde. Lo usan el alta, la ficha, Mantenimientos y Series.
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { useEffect, useId, useRef, useState } from 'react';
import { diaSemana, enCorto, enLargo, momentoCorto, sumaDias, type Dia } from '../../../comun/fechas.ts';
import type { Tipo } from '../../../comun/fichas.ts';
import { puede, type Modulo } from '../../../comun/permisos.ts';
import { enOrden, esDelMes, frecuenciaDe, FRECUENCIAS, nombreRegla, reglaDe, ubicacion, veces, type Festivos, type Frecuencia, type Regla, type Serie } from '../../../comun/series.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { Ic } from '../../iconos.tsx';
import { di, nuevoId, useEstado } from '../../nucleo.ts';
import { Apt, Campo, capaCierra, Casilla, cierraHoja, Hoja, Nota, Pregunta, Seg } from '../../piezas.tsx';
import { cierra as cierraFicha } from '../../ruta.ts';
import { pideD, useDoc } from '../../vivo.ts';
import { cuenta } from './datos.ts';

export interface Cuentas { creados: number; cambiados: number; quitados: number }
export const useFestivos = () => { const s = useEstado(); return useDoc<{ dias: Festivos; version: number }>(s.ap ? `aeropuertos/${s.ap}/config/festivos` : null).d; };

/** Quién lo hace: uno o varios, y solo quien puede entrar en ese módulo. Se despliega al tocarlo. */
export function Tecnicos({ mod, v, pon }: { mod: Modulo; v: Record<string, string>; pon: (v: Record<string, string>) => void }) {
  const s = useEstado(), id = useId(), [ver, ponVer] = useState(false), gente = s.equipo.filter((p) => p.activo && p.modulos.includes(mod) && puede(p, 'trabajar') && (p.perfil === 'tecnico' || v[p.uid])), n = Object.values(v).join(', ');
  const toca = (uid: string, nombre: string) => { const x = { ...v }; if (x[uid]) delete x[uid]; else x[uid] = nombre; pon(x); };
  return <div className="campo-f"><span className="rot" id={id}>Técnico</span><button type="button" className="ent-c abre" aria-labelledby={`${id} ${id}v`} aria-expanded={ver} onClick={() => ponVer(!ver)}><span className={n ? 'una' : 'una ph'} id={`${id}v`}>{n || 'Sin técnico'}</span><Ic n={ver ? 'arriba' : 'abajo'} /></button>
    {ver && <div className="filas gente-t">{gente.map((p) => <Casilla key={p.uid} t={p.nombre} on={!!v[p.uid]} pon={() => toca(p.uid, p.nombre)} />)}{!gente.length && <p className="nada">Nadie tiene acceso a este módulo todavía.</p>}</div>}</div>;
}
/** `suya`: la regla que ya tenía y no sale de ninguna frecuencia. Se ofrece con su nombre y no cambia al mover el primer día. */
export interface Rep { f: Frecuencia | 'suya' | ''; semana: boolean; suya?: Regla }
export const reglaRep = (r: Rep, desde: Dia): Regla | null => (r.f === 'suya' ? (r.suya ?? null) : r.f ? reglaDe(r.f, desde, r.semana) : null);
/** Cómo se enseña una regla que ya existe. */
const repDe = (regla: Regla, desde: Dia): Rep => { const f = frecuenciaDe(regla, desde); return { f: f || 'suya', semana: 'orden' in regla, ...(!f && { suya: regla }) }; };
/** Cada cuánto. Enseña las próximas fechas para que no haya que imaginarlas. */
export function Repite({ v, desde, pon, una }: { v: Rep; desde: Dia; pon: (v: Rep) => void; una?: boolean }) {
  const s = useEstado(), fest = useFestivos()?.dias ?? {}, r = reglaRep(v, desde), P = r ? veces(r, desde, sumaDias(desde, 1100), fest).filter((x) => x.dia >= s.hoy).slice(0, 3) : [];
  return (
    <><Campo t={una ? 'Se repite *' : 'Se repite'}>{(id) => <select id={id} value={v.f} onChange={(e) => pon({ ...v, f: e.target.value as Rep['f'] })}>{una && <option value="">Elige cada cuánto</option>}{v.suya && <option value="suya">{nombreRegla(v.suya)}</option>}{Object.entries(FRECUENCIAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}</Campo>
      {v.f && v.f !== 'suya' && esDelMes(v.f) && <div className="campo-f"><span className="rot">Qué día del mes</span><Seg nombre="Qué día del mes" v={v.semana ? 's' : 'd'} pon={(x) => pon({ ...v, semana: x === 's' })} ops={[['d', `El día ${Number(desde.slice(8))}`], ['s', enOrden(desde)]]} /></div>}
      {P.length > 0 && <div className="campo-f"><span className="rot">Próximas fechas</span><ul className="mt-prox">{P.map((x) => <li key={x.dia}><Ic n="plan" /><span>{enLargo(x.dia)}</span>{x.dia !== x.base && <small>{fest[x.base] ? `Por festivo: ${fest[x.base]}` : diaSemana(x.base) > 5 ? 'Caía en fin de semana' : 'Se mueve'}</small>}</li>)}</ul></div>}</>
  );
}
const cuentas = (c: Cuentas) => [c.creados && cuenta(c.creados, 'añadido'), c.cambiados && cuenta(c.cambiados, 'cambiado'), c.quitados && cuenta(c.quitados, 'quitado')].filter(Boolean).join(', ') || 'Nada que cambiar en el calendario';
export async function creaSerie(d: { tipo: string; titulo: string; lugar: string; hora: string; tecnicos: Record<string, string>; regla: Regla; desde: Dia }, id = nuevoId()): Promise<string> {
  const r = await pideD<Cuentas>('serie/guardar', { id, version: 0, serie: d });
  if (r.d) di(`Serie creada: ${cuenta(r.d.creados, 'trabajo')} en los próximos doce meses`);
  return r.mal;
}
/** Lo que no ha ido bien al guardar, arriba del formulario y a la vista. */
export const Fallo = ({ children }: { children: string }) => { const yo = useRef<HTMLDivElement>(null); useEffect(() => { if (children) yo.current?.scrollIntoView({ block: 'center' }); }, [children]); return children ? <div ref={yo} role="alert"><Nota i="alerta" k="rojo">{children}</Nota></div> : null; };

/** Repite un trabajo suelto. Él se queda como está y la serie sigue desde ahí. */
export function HojaRepite({ t, cierra }: { t: Trabajo; cierra: () => void }) {
  const [rep, ponRep] = useState<Rep>({ f: '', semana: false }), [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  const guarda = async () => {
    const regla = reglaRep(rep, t.previsto);
    if (va) return;
    if (!regla) return ponMal('Elige cada cuánto se repite');
    ponVa(true);
    const m = await creaSerie({ tipo: t.tipo!, titulo: t.titulo === t.categoria ? '' : t.titulo, lugar: t.lugar, hora: t.hora, tecnicos: t.tecnicos, regla, desde: t.previsto });
    // El servidor no pone otro igual el mismo día: el suelto se queda como el primero.
    if (!m) { cierraHoja(); return cierraFicha(); }
    ponMal(m); ponVa(false);
  };
  return (
    <Hoja c="auto" t="Repetir este trabajo" sub={`${t.titulo} · Desde el ${enCorto(t.previsto)}`} cierra={cierra} sucia={!!rep.f} pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={va} onClick={() => void guarda()}>{va ? 'Creando' : 'Crear la serie'}</button></>}>
      <div className="form"><Fallo>{mal}</Fallo><Repite v={rep} desde={t.previsto} una pon={(r) => { ponMal(''); ponRep(r); }} /></div></Hoja>
  );
}
export function HojaSerie({ serie, tipo, cierra }: { serie: Serie; tipo: Tipo; cierra: () => void }) {
  const s = useEstado(), [v0] = useState(serie), [d0] = useState(() => ({ titulo: serie.titulo, lugar: serie.lugar, hora: serie.hora, tecnicos: serie.tecnicos, desde: serie.desde, rep: repDe(serie.regla, serie.desde) })), [d, ponD] = useState(d0);
  const [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [quita, ponQuita] = useState(false), [todos, ponTodos] = useState(false), [n, ponN] = useState<number | null>(null), pon = (c: Partial<typeof d>) => { ponMal(''); ponD({ ...d, ...c }); };
  useEffect(() => { void getCountFromServer(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', serie.modulo), where('serie', '==', serie.id), where('abierto', '==', true), where('previsto', '>=', s.hoy))).then((x) => ponN(x.data().count), () => {}); }, [serie.version]);
  const regla = reglaRep(d.rep, d.desde)!, sucia = JSON.stringify(d) !== JSON.stringify(d0), C = [...serie.cambios].reverse(), pocos = todos ? C : C.slice(0, 3);
  const guarda = async () => {
    if (va) return;
    ponVa(true);
    const { rep: _, ...x } = d, r = await pideD<Cuentas>('serie/guardar', { id: serie.id, version: v0.version, serie: { ...x, tipo: serie.tipo, regla } });
    ponVa(false);
    if (!r.d) return ponMal(r.mal);
    di(cuentas(r.d)); cierraHoja();
  };
  const fuera = async (motivo: string) => {
    const r = await pideD<Cuentas>('serie/quitar', { id: serie.id, version: v0.version, motivo });
    if (!r.d) return ponMal(r.mal);
    di(`Serie quitada. ${cuentas(r.d)}`); cierraHoja();
  };
  return (
    <Hoja t={serie.titulo || tipo.nombre} sub="Cambia lo que nadie ha empezado" nombre={`Cambiar la serie: ${serie.titulo || tipo.nombre}`} cierra={cierra} sucia={sucia} pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={va || !sucia} onClick={() => void guarda()}>{va ? 'Guardando' : 'Guardar'}</button></>}>
      <Fallo>{mal}</Fallo>
      <Apt i="repite" t="Cuándo" c="suelto"><div className="form">
        <div className="par"><Campo t="Desde">{(id) => <input id={id} type="date" value={d.desde} onChange={(e) => e.target.value && pon({ desde: e.target.value })} />}</Campo><Campo t="Hora">{(id) => <input id={id} type="time" value={d.hora} onChange={(e) => pon({ hora: e.target.value })} />}</Campo></div>
        <Repite v={d.rep} desde={d.desde} pon={(rep) => pon({ rep })} /></div></Apt>
      <Apt i="persona" t="Quién y dónde" c="suelto"><div className="form">
        <Tecnicos mod={serie.modulo} v={d.tecnicos} pon={(tecnicos) => pon({ tecnicos })} />
        {tipo.ciclo ? <div className="campo-f"><span className="rot">Lugar</span><p className="mt-fijo"><Ic n="repite" /><span>Rota entre {cuenta(tipo.ciclo.lugares.length, 'ubicación', 'ubicaciones')}. Hoy toca <b>{ubicacion(tipo.ciclo, s.hoy)}</b>.</span></p></div> : <Campo t="Lugar" ayuda={tipo.lugar && !d.lugar ? 'Vacío: el lugar de la ficha' : undefined}>{(id) => <input id={id} value={d.lugar} maxLength={160} placeholder={tipo.lugar} autoComplete="off" onChange={(e) => pon({ lugar: e.target.value })} />}</Campo>}
        <Campo t="Nombre" ayuda={d.titulo ? undefined : 'Vacío: el nombre de la ficha'}>{(id) => <input id={id} value={d.titulo} maxLength={160} placeholder={tipo.nombre} autoComplete="off" onChange={(e) => pon({ titulo: e.target.value })} />}</Campo></div></Apt>
      {C.length > 0 && <Apt i="hora" t="Cambios" n={C.length} c="filas"><ul className="panel pasos mt-cam">{pocos.map((c, i) => <li key={i}><span className="t-mut"><Ic n="ok" /></span><span><b>{c.texto}</b><small>{c.nombre} · {momentoCorto(c.en)}</small></span></li>)}</ul>
        {C.length > pocos.length && <button type="button" className="b2 mas-l" onClick={() => ponTodos(true)}>Ver {C.length - pocos.length} más</button>}</Apt>}
      <button type="button" className="b2 mt-fin" onClick={() => ponQuita(true)}><Ic n="borrar" />Quitar la serie</button>
      {quita && <Pregunta t="¿Quitar la serie?" texto={`${n === null ? 'Se quitan los que quedan' : n === 1 ? 'Queda 1 por hacer. Se quita' : `Quedan ${n} por hacer. Se quitan`} de hoy en adelante. Lo hecho, lo empezado y lo atrasado se queda.`} b="Quitar" motivo="Motivo" haz={fuera} cierra={() => ponQuita(false)} />}
    </Hoja>
  );
}
export const lineaSerie = (x: Serie) => `${nombreRegla(x.regla)}${x.hora ? `, a las ${x.hora}` : ''}`;

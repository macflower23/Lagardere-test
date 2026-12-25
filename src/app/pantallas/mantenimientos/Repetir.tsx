// Lo que se repite: cada cuánto, quién y dónde. Lo usan el alta, la ficha, Mantenimientos y Series.
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { useEffect, useId, useState } from 'react';
import { enLargo, momentoCorto, sumaDias, type Dia } from '../../../comun/fechas.ts';
import type { Tipo } from '../../../comun/fichas.ts';
import { puede, type Modulo } from '../../../comun/permisos.ts';
import { enOrden, esDelMes, frecuenciaDe, FRECUENCIAS, nombreRegla, reglaDe, ubicacion, veces, type Festivos, type Frecuencia, type Regla, type Serie } from '../../../comun/series.ts';
import { db } from '../../firebase.ts';
import { Ic } from '../../iconos.tsx';
import { di, nuevoId, useEstado } from '../../nucleo.ts';
import { Apt, Campo, Casilla, Hoja, Pregunta, Seg } from '../../piezas.tsx';
import { cierra as cierraFicha } from '../../ruta.ts';
import { pideD, useDoc } from '../../vivo.ts';
import type { Trabajo } from '../../../comun/tipos.ts';

export interface Cuentas { creados: number; cambiados: number; quitados: number }
export const useFestivos = () => { const s = useEstado(); return useDoc<{ dias: Festivos; version: number }>(s.ap ? `aeropuertos/${s.ap}/config/festivos` : null).d; };

/** Quién lo hace: uno o varios, y solo quien puede entrar en ese módulo. Se despliega al tocarlo. */
export function Tecnicos({ mod, v, pon }: { mod: Modulo; v: Record<string, string>; pon: (v: Record<string, string>) => void }) {
  const s = useEstado(), id = useId(), [ver, ponVer] = useState(false), gente = s.equipo.filter((p) => p.activo && p.modulos.includes(mod) && puede(p, 'trabajar') && (p.perfil === 'tecnico' || v[p.uid])), n = Object.values(v).join(', ');
  const toca = (uid: string, nombre: string) => { const x = { ...v }; if (x[uid]) delete x[uid]; else x[uid] = nombre; pon(x); };
  return <div className="campo-f"><span className="rot" id={id}>Técnico</span><button type="button" className="ent-c abre" aria-labelledby={`${id} ${id}v`} aria-expanded={ver} onClick={() => ponVer(!ver)}><span className={n ? 'una' : 'una ph'} id={`${id}v`}>{n || 'Sin técnico'}</span><Ic n={ver ? 'arriba' : 'abajo'} /></button>
    {ver && <div className="filas gente-t">{gente.map((p) => <Casilla key={p.uid} t={p.nombre} on={!!v[p.uid]} pon={() => toca(p.uid, p.nombre)} />)}{!gente.length && <p className="t-mut">Nadie tiene acceso a este módulo todavía.</p>}</div>}</div>;
}
export interface Rep { f: Frecuencia | ''; semana: boolean }
export const reglaRep = (r: Rep, desde: Dia): Regla | null => (r.f ? reglaDe(r.f, desde, r.semana) : null);
/** Cada cuánto. Enseña las próximas fechas para que no haya que imaginarlas. */
export function Repite({ v, desde, pon, una }: { v: Rep; desde: Dia; pon: (v: Rep) => void; una?: boolean }) {
  const s = useEstado(), fest = useFestivos()?.dias ?? {}, r = reglaRep(v, desde), P = r ? veces(r, desde, sumaDias(desde, 1100), fest).filter((x) => x.dia >= s.hoy).slice(0, 3) : [];
  return (
    <><Campo t="Se repite">{(id) => <select id={id} value={v.f} onChange={(e) => pon({ ...v, f: e.target.value as Frecuencia })}>{una && <option value="">Una sola vez</option>}{Object.entries(FRECUENCIAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}</Campo>
      {v.f && esDelMes(v.f) && <Seg nombre="Qué día del mes" v={v.semana ? 's' : 'd'} pon={(x) => pon({ ...v, semana: x === 's' })} ops={[['d', `El día ${Number(desde.slice(8))}`], ['s', enOrden(desde)]]} />}
      {P.length > 0 && <dl className="dl"><div><dt>Próximas fechas</dt><dd className="fechas">{P.map((x) => enLargo(x.dia)).join('\n')}</dd></div></dl>}</>
  );
}
const cuentas = (c: Cuentas) => [c.creados && `${c.creados} añadidos`, c.cambiados && `${c.cambiados} cambiados`, c.quitados && `${c.quitados} quitados`].filter(Boolean).join(', ') || 'Nada que cambiar en el calendario';
export async function creaSerie(d: { tipo: string; titulo: string; lugar: string; hora: string; tecnicos: Record<string, string>; regla: Regla; desde: Dia }, id = nuevoId()): Promise<string> {
  const r = await pideD<Cuentas>('serie/guardar', { id, version: 0, serie: d });
  if (r.d) di(`Serie creada: ${r.d.creados} trabajos en los próximos doce meses`);
  return r.mal;
}
/** Repite un trabajo suelto. Él se queda como está y la serie sigue desde ahí. */
export function HojaRepite({ t, cierra }: { t: Trabajo; cierra: () => void }) {
  const [rep, ponRep] = useState<Rep>({ f: '', semana: false }), [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  const guarda = async () => {
    const regla = reglaRep(rep, t.previsto);
    if (!regla) return ponMal('Elige cada cuánto se repite');
    ponVa(true);
    const m = await creaSerie({ tipo: t.tipo!, titulo: t.titulo === t.categoria ? '' : t.titulo, lugar: t.lugar, hora: t.hora, tecnicos: t.tecnicos, regla, desde: t.previsto });
    // El servidor no pone otro igual el mismo día: el suelto se queda como el primero.
    if (!m) return cierraFicha();
    ponMal(m); ponVa(false);
  };
  return (
    <Hoja t="Repetir este trabajo" sub={t.titulo} cierra={cierra} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Crear la serie</button>}>
      {mal && <p className="nota i c p-rojo" role="alert"><Ic n="alerta" />{mal}</p>}
      <Apt i="repite" t="Cuándo"><Repite v={rep} desde={t.previsto} una pon={(r) => { ponMal(''); ponRep(r); }} /></Apt></Hoja>
  );
}
export function HojaSerie({ serie, tipo, cierra }: { serie: Serie; tipo: Tipo; cierra: () => void }) {
  const s = useEstado(), [v0] = useState(serie), [d, ponD] = useState(() => ({ titulo: serie.titulo, lugar: serie.lugar, hora: serie.hora, tecnicos: serie.tecnicos, desde: serie.desde, rep: { f: frecuenciaDe(serie.regla), semana: 'orden' in serie.regla } as Rep }));
  const [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [quita, ponQuita] = useState(false), [n, ponN] = useState<number | null>(null), pon = (c: Partial<typeof d>) => { ponMal(''); ponD({ ...d, ...c }); };
  useEffect(() => { void getCountFromServer(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', serie.modulo), where('serie', '==', serie.id), where('abierto', '==', true), where('previsto', '>=', s.hoy))).then((x) => ponN(x.data().count), () => {}); }, [serie.version]);
  // Si no se ha tocado cuándo toca, la regla se queda como estaba.
  const igual = d.desde === v0.desde && d.rep.f === frecuenciaDe(v0.regla) && d.rep.semana === 'orden' in v0.regla, regla = igual ? v0.regla : reglaRep(d.rep, d.desde)!;
  const guarda = async () => {
    if (va) return;
    ponVa(true);
    const { rep: _, ...x } = d, r = await pideD<Cuentas>('serie/guardar', { id: serie.id, version: v0.version, serie: { ...x, tipo: serie.tipo, regla } });
    ponVa(false);
    if (!r.d) return ponMal(r.mal);
    di(cuentas(r.d)); cierra();
  };
  const fuera = async (motivo: string) => {
    const r = await pideD<Cuentas>('serie/quitar', { id: serie.id, version: v0.version, motivo });
    if (!r.d) return ponMal(r.mal);
    di(`Serie quitada. ${cuentas(r.d)}`); cierra();
  };
  return (
    <Hoja t={serie.titulo || tipo.nombre} sub="Cambia los que nadie ha empezado" nombre="Cambiar la serie" cierra={cierra} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar la serie</button>}>
      {mal && <p className="nota i c p-rojo" role="alert"><Ic n="alerta" />{mal}</p>}
      <Apt i="repite" t="Cuándo">
        <div className="dos"><Campo t="Desde">{(id) => <input id={id} type="date" value={d.desde} onChange={(e) => e.target.value && pon({ desde: e.target.value })} />}</Campo><Campo t="Hora">{(id) => <input id={id} type="time" value={d.hora} onChange={(e) => pon({ hora: e.target.value })} />}</Campo></div>
        <Repite v={d.rep} desde={d.desde} pon={(rep) => pon({ rep })} />
      </Apt>
      <Apt i="persona" t="Quién y dónde">
        <Tecnicos mod={serie.modulo} v={d.tecnicos} pon={(tecnicos) => pon({ tecnicos })} />
        {tipo.ciclo ? <p className="que">El lugar rota entre {tipo.ciclo.lugares.length} ubicaciones. Hoy toca {ubicacion(tipo.ciclo, s.hoy)}.</p> : <Campo t="Lugar">{(id) => <input id={id} value={d.lugar} maxLength={160} placeholder={tipo.lugar} autoComplete="off" onChange={(e) => pon({ lugar: e.target.value })} />}</Campo>}
        <Campo t="Nombre">{(id) => <input id={id} value={d.titulo} maxLength={160} placeholder={tipo.nombre} autoComplete="off" onChange={(e) => pon({ titulo: e.target.value })} />}</Campo>
      </Apt>
      <Apt i="hora" t="Cambios">{[...serie.cambios].reverse().map((c, i) => <div className="mov" key={i}><p><b>{c.nombre}</b><span>{momentoCorto(c.en)}</span></p><p>{c.texto}</p></div>)}</Apt>
      <button className="b2 euros" onClick={() => ponQuita(true)}><Ic n="x" />Quitar la serie</button>
      {quita && <Pregunta t="¿Quitar la serie?" texto={`${n === null ? 'Se quitan los que quedan' : `Quedan ${n} por hacer. Se quitan`} de hoy en adelante. Lo hecho, lo empezado y lo atrasado se queda.`} b="Quitar" motivo="Motivo" haz={fuera} cierra={() => ponQuita(false)} />}
    </Hoja>
  );
}
export const lineaSerie = (x: Serie) => `${nombreRegla(x.regla)}${x.hora ? `, a las ${x.hora}` : ''}`;

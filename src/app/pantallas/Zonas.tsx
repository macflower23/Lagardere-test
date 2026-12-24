// Una zona o un vallado: cómo está, qué se le ha hecho y qué se puede apuntar.
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
import { numero, leeNumero } from '../../comun/dinero.ts';
import { diasEntre, enCorto, relativo, type Dia } from '../../comun/fechas.ts';
import type { Tipo } from '../../comun/fichas.ts';
import { junta, mezcla, separa, type Puntos } from '../../comun/geo.ts';
import { comentariosDe } from '../../comun/operaciones.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { ALTURA, CATEGORIA, CATEGORIAS_Z, cifraZ, CLASE_Z, LABOR, midePasada, NIVEL, porCuadro, situa, tituloLabor, todosLosCuadros, TRAMAS, type ClaseZ, type Labor, type Zona } from '../../comun/vegetacion.ts';
import { db } from '../firebase.ts';
import { Ic } from '../iconos.tsx';
import { ICONO_N, Mapa, type Pinta } from '../Mapa.tsx';
import { conoce, di, lee, nuevoId, opera, puedo, trabajo, trabajos, useEstado, zona, zonas, type Vista } from '../nucleo.ts';
import { Apt, Campo, Datos, Elegir, Formulario, Hoja, Pil, Pregunta, Seg, Vacio } from '../piezas.tsx';
import { abre, alPlano, cierra } from '../ruta.ts';
import { manda, useLista } from '../vivo.ts';

export const laborDe = (z: Pick<Zona, 'clase'>): 'desbroce' | 'corte' => (z.clase === 'vallado' ? 'corte' : 'desbroce');
export const abreZona = (id: string) => abre(`z:${id}`);
export const PilN = ({ z }: { z: Zona }) => { const s = useEstado(), n = situa(z, s.hoy, s.cfgVeg).nivel; return <Pil c={NIVEL[n].c}>{NIVEL[n].nombre}</Pil>; };
/** Crea el trabajo de esa zona o sigue con el que ya había para hoy o antes. */
/** Abiertos para apuntar algo ahora. Si se cierran sin marcar nada, no dejan rastro en la lista de pendientes. */
const deprisa = new Set<string>();
const vacio = (t: Vista) => t.estado === 'previsto' && !t.pasada && !t.informe && !t.horaInicio && !Object.keys(t.fotos).length && !comentariosDe(t).length;
/** Otra persona lo acaba de abrir y aún no ha marcado nada: si lo cierra así, se quita. No se comparte con ella. */
const deOtra = (t: Vista, uid: string) => t.creado.por !== uid && !t.serie && !Object.keys(t.tecnicos).length && vacio(t) && Date.now() - Date.parse(t.creado.en) < 15 * 60_000;
export async function sueltaVacio(id: string) {
  if (!deprisa.delete(id)) return;
  const t = trabajos(lee()).find((x) => x.id === id);
  if (t && t.abierto && vacio(t)) await opera('baja', id, { motivo: 'Cerrado sin marcar nada' });
}
export async function empieza(z: Zona, labor: Labor, dia?: Dia, otro = false): Promise<string | null> {
  const s = lee(), ya = !otro && trabajos(s).filter((t) => t.zonaId === z.id && t.labor === labor && t.abierto && !deOtra(t, s.yo!.uid) && (dia ? t.previsto === dia : t.previsto <= s.hoy)).sort((a, b) => b.previsto.localeCompare(a.previsto))[0];
  if (ya) return ya.id;
  const id = nuevoId();
  if (!dia) deprisa.add(id);
  return (await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor(labor, z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR[labor].nombre, previsto: dia ?? s.hoy, hora: '', tecnicos: {}, labor, zonaId: z.id })) ? id : null;
}
/** Lo hecho hace tan poco que repetirlo suele ser un descuido. */
export function recientes(z: Zona, dia: Dia, freno: number, menos?: string): { S: Set<string>; dias: number } {
  const S = new Set<string>(), sin = menos ? { ...z, hechos: Object.fromEntries(Object.entries(z.hechos).filter(([k]) => k !== menos)) } : z;
  let dias = 99;
  for (const [k, h] of porCuadro(sin)) { const d = diasEntre(h.dia, dia); if (d >= 0 && d <= freno) { S.add(k); dias = Math.min(dias, d); } }
  return { S, dias };
}
export const pintaCeldas = (t: Vista, z: Zona, S: Iterable<string>) => opera('pintar', t.id, { forma: z.forma, ...midePasada(z.puntos, z.fuera, junta(S)), antes: t.pasada?.celdas ?? '' });

/** Marcar en el plano lo desbrozado: con el dedo, borrando o la zona entera. */
export function Pintor({ t, z, dia, cierra: fin }: { t: Vista; z: Zona; dia: Dia; cierra: () => void }) {
  const s = useEstado(), bloq = useMemo(() => recientes(z, dia, s.cfgVeg.freno, t.id), [z, dia]), [S] = useState(() => new Set(t.pasada?.forma === z.forma ? separa(t.pasada.celdas) : [])), [n, ponN] = useState(0), [con, ponCon] = useState<Pinta['con']>('pinta'), [igual, ponIgual] = useState(false), [pregunta, ponPregunta] = useState(false), [sale, ponSale] = useState(false), dicho = useRef(false), caja = useRef<HTMLDivElement>(null);
  const nada = useMemo(() => new Set<string>(), []), B = igual ? nada : bloq.S, m = midePasada(z.puntos, z.fuera, junta(S)), pct = m.total ? Math.round((m.m2 / m.total) * 100) : 0, todas = todosLosCuadros(z), [inicio] = useState(() => junta(S));
  useEffect(() => { caja.current?.focus(); }, []);
  const cambia = (ks: string[], pon: boolean) => {
    for (const k of ks) {
      if (pon && B.has(k)) { if (!dicho.current) { dicho.current = true; di(`Eso se hizo ${bloq.dias ? `hace ${bloq.dias} ${bloq.dias === 1 ? 'día' : 'días'}` : 'hoy'}`, 'alerta', { nombre: 'Pintarlo igual', haz: () => ponIgual(true) }); } continue; }
      if (pon) S.add(k); else S.delete(k);
    }
    ponN((x) => x + 1);
  };
  const toda = (todo: boolean) => { if (todo) ponIgual(true); S.clear(); for (const k of todas) if (todo || !bloq.S.has(k)) S.add(k); ponN(n + 1); };
  const salir = () => (junta(S) === inicio ? fin() : ponSale(true));
  const guarda = async () => { const ya = t.pasada?.forma === z.forma ? t.pasada.celdas : ''; if (await pintaCeldas(t, z, separa(mezcla(inicio, junta(S), ya)))) fin(); };
  return (
    <div className="plena" role="dialog" aria-modal="true" aria-label={`Marcar lo desbrozado en ${z.nombre}`} tabIndex={-1} ref={caja} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); salir(); } }}>
      <header><div><h1>{z.codigo} {z.nombre}</h1><p aria-live="polite">{numero(m.m2)} de {numero(m.total)} m², el {pct} %</p></div><button className="red" aria-label="Cerrar" onClick={salir}><Ic n="x" /></button></header>
      <Mapa zonas={zonas(s) ?? []} sel={z.id} encuadra={{ k: z.id, puntos: z.puntos }} nombre={z.nombre} pinta={{ zona: z, S, bloq: B, con, cambia }}>{B.size > 0 && <p className="chuleta"><i />Hecho hace poco</p>}</Mapa>
      <footer><Seg nombre="Herramienta" v={con} pon={ponCon} ops={[['pinta', <><Ic n="pincel" />Pintar</>], ['borra', <><Ic n="goma" />Borrar</>], ['mueve', <><Ic n="mano" />Mover</>]]} />
        <div className="dos"><button className="b2" onClick={() => (bloq.S.size && bloq.S.size < todas.length ? ponPregunta(true) : toda(true))}>Toda la zona</button><button className="b1" disabled={!S.size && !t.pasada} onClick={() => void guarda()}><Ic n="ok" />Guardar</button></div></footer>
      {pregunta && <Elegir t="Parte ya estaba hecha" texto={`${numero(midePasada(z.puntos, z.fuera, junta(bloq.S)).m2)} m² se hicieron ${bloq.dias ? `hace ${bloq.dias === 1 ? 'un día' : `${bloq.dias} días`}` : 'hoy'}.`} ops={[['Solo lo que faltaba', () => toda(false)], ['Toda otra vez', () => toda(true)]]} cierra={() => ponPregunta(false)} />}
      {sale && <Pregunta t="¿Salir sin guardar?" texto="Lo que has marcado se pierde." b="Salir" haz={fin} cierra={() => ponSale(false)} />}
    </div>
  );
}

/** Lo que dice la ficha de un trabajo sobre su zona: el plano, cuánto se ha hecho y el día. */
export function EnZona({ t, fijo, dia, ponDia }: { t: Vista; fijo: boolean; dia: Dia; ponDia: (d: Dia) => void }) {
  const s = useEstado(), z = zona(t.zonaId!, s), [pinta, ponPinta] = useState(false), [pregunta, ponPregunta] = useState(false), P = useMemo(() => new Set(t.pasada && z && t.pasada.forma === z.forma ? separa(t.pasada.celdas) : []), [t.pasada, z?.forma]);
  if (!z) return <Apt i="mapa" t="Zona"><p className="nadie">{s.zonas ? 'Esta zona ya no está en el plano.' : 'Cargando el plano'}</p></Apt>;
  const r = recientes(z, dia, s.cfgVeg.freno, t.id), des = t.labor === 'desbroce', p = t.pasada, toda = async (S: string[]) => { await pintaCeldas(t, z, S); };
  return (
    <Apt i="mapa" t={`${z.codigo} ${z.nombre}`} n={des ? (p ? `${p.total ? Math.round((p.m2 / p.total) * 100) : 0} %` : undefined) : undefined}>
      <button type="button" className="mini" onClick={() => (des && !fijo ? ponPinta(true) : abreZona(z.id))} aria-label={des && !fijo ? 'Marcar lo desbrozado en el plano' : `Ver ${z.nombre}`}><Mapa quieto zonas={(zonas(s) ?? []).filter((x) => x.clase !== 'senal')} sel={z.id} nombres={false} encuadra={{ k: z.id, puntos: z.puntos }} {...(des && { pinta: { zona: z, S: P, bloq: r.S, con: 'mueve' as const, cambia: () => {} } })} /></button>
      {des && (p ? <p className="cel verde"><Ic n="ok" />{numero(p.m2)} de {numero(p.total)} m² desbrozados</p> : !fijo && <p className="cel">¿Qué se ha hecho?</p>)}
      {des && !fijo && <div className="dos"><button className={p ? 'b2' : 'b1'} onClick={() => (r.S.size ? ponPregunta(true) : void toda(todosLosCuadros(z)))}>Toda la zona</button><button className="b2" onClick={() => ponPinta(true)}><Ic n="pincel" />Marcar parte</button></div>}
      {!des && r.S.size === 0 && z.clase === 'vallado' && <p className="cel">{cifraZ(z, z.medida)} de vallado</p>}
      {t.abierto && !fijo && <Campo t="Día en que se hizo">{(id) => <input id={id} type="date" max={s.hoy} value={dia} onChange={(e) => e.target.value && e.target.value <= s.hoy && ponDia(e.target.value)} />}</Campo>}
      {pinta && <Pintor t={t} z={z} dia={dia} cierra={() => ponPinta(false)} />}
      {pregunta && <Elegir t="Parte ya estaba hecha" texto={`${numero(midePasada(z.puntos, z.fuera, junta(r.S)).m2)} m² se hicieron ${r.dias ? `hace ${r.dias === 1 ? 'un día' : `${r.dias} días`}` : 'hoy'}.`} ops={[...(r.S.size < todosLosCuadros(z).length ? [['Solo lo que faltaba', () => void toda(todosLosCuadros(z).filter((k) => !r.S.has(k)))] as [string, () => void]] : []), ['Toda otra vez', () => void toda(todosLosCuadros(z))]]} cierra={() => ponPregunta(false)} />}
    </Apt>
  );
}

interface Registro { id: string; dia: Dia; en: string; que: string; dato: string; nombre: string }
export function DetalleZona({ z, enPlano }: { z: Zona; enPlano?: () => void }) {
  const s = useEstado(), q = situa(z, s.hoy, s.cfgVeg), trab = puedo('trabajar', s), plan = puedo('planificar', s), [mide, ponMide] = useState(false), [para, ponPara] = useState(false), [edita, ponEdita] = useState(false), [otra, ponOtra] = useState(false), senal = z.clase === 'senal', va = z.clase === 'vallado', labor = laborDe(z);
  const abiertos = trabajos(s).filter((t) => t.zonaId === z.id && t.abierto).sort((a, b) => a.previsto.localeCompare(b.previsto));
  const l: Registro[] = [...Object.entries(z.hechos).map(([id, h]) => ({ id, dia: h.dia, en: h.en, nombre: h.nombre, que: 'Hecho', dato: va ? cifraZ(z, h.m2) : `${cifraZ(z, h.m2)}, ${h.total ? Math.round((h.m2 / h.total) * 100) : 0} %` })), ...Object.entries(z.medidas).map(([id, h]) => ({ id, dia: h.dia, en: h.en, nombre: h.nombre, que: 'Altura', dato: `${numero(h.cm)} cm` }))].sort((a, b) => b.dia.localeCompare(a.dia) || b.en.localeCompare(a.en));
  const ult = va && q.ultimo ? diasEntre(q.ultimo, s.hoy) : 99;
  const apunta = async (otro = false) => { const id = await empieza(z, labor, undefined, otro); if (id) abre(id); };
  const quien = async (id: string) => { if (!trabajo(id, s)) { const d = await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', 'vegetacion'), where('id', '==', id))).catch(() => null), t = d?.docs[0]?.data() as Trabajo | undefined; if (!t) return di('Hace falta conexión para abrirlo', 'sinred'); conoce(t); } abre(id); };
  const apuntaAltura = async (v: Record<string, string>) => {
    const cm = leeNumero(v.cm!), id = nuevoId();
    if (cm === null || cm < 0 || cm > 500) return 'La altura no es válida';
    if (v.dia! > s.hoy) return 'No puede ser una fecha futura';
    if (!(await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor('altura', z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR.altura.nombre, previsto: v.dia!, hora: '', tecnicos: {}, labor: 'altura', zonaId: z.id }))) return 'No se ha podido guardar';
    await opera('responder', id, { bloque: ALTURA, valor: cm, antes: null });
    await opera('completar', id, v.dia === s.hoy ? {} : { dia: v.dia! });
    di(`${z.codigo}: ${numero(cm)} cm`, 'ok', { nombre: 'Deshacer', haz: () => void opera('baja', id, { motivo: 'Deshacer' }) });
    return '';
  };
  return (
    <>{!senal && <div className="estado-z"><span className={`tile xl2 ${NIVEL[q.nivel].c}`}><Ic n={ICONO_N[q.nivel]} /></span><div><b>{NIVEL[q.nivel].nombre}</b><p>{q.motivos.join('. ')}</p></div></div>}
      {trab && !senal && <div className="acciones">{z.clase === 'area' ? <><button className="b1" onClick={() => void apunta()}><Ic n="pincel" />Apuntar desbroce</button><button className="b2" onClick={() => ponMide(true)}><Ic n="regla" />Medir altura</button></> : <button className="b1" onClick={() => (ult <= s.cfgVeg.freno ? ponOtra(true) : void apunta())}><Ic n="ok" />Apuntar corte</button>}<button className="b2" onClick={() => ponPara(true)}><Ic n="plan" />Planificar</button>{enPlano && <button className="b2" onClick={enPlano}><Ic n="mapa" />Ver en el plano</button>}</div>}
      <Apt i="lugar" t="Datos" c="filas"><Datos l={[['Categoría', CATEGORIA[z.categoria]], !senal && [va ? 'Longitud' : 'Superficie', cifraZ(z, z.medida)], z.clase === 'area' && ['Desbrozado', `${Math.round(q.pct)} %, ${cifraZ(z, q.m2)}`], !senal && ['Último', q.ultimo ? relativo(q.ultimo, s.hoy) : 'Nunca'], z.clase === 'area' && ['Altura', q.altura ? <span className={q.altura.cm > q.limite ? 'mal' : ''}>{numero(q.altura.cm)} cm, {relativo(q.altura.dia, s.hoy).toLowerCase()}</span> : 'Sin medir'], z.clase === 'area' && ['Límite', `${q.limite} cm`], q.ritmo !== null && ['Crece', `${numero(Math.round(q.ritmo * 10) / 10)} cm al día`], q.previsto !== null && ['Llega al límite', q.previsto ? `En ${q.previsto} días` : 'Ya'], q.quedan !== null && ['Toca repasar', `En ${q.quedan} días`]]} />{z.descripcion && <p className="que des">{z.descripcion}</p>}</Apt>
      {abiertos.length > 0 && <Apt i="plan" t="Previsto" n={abiertos.length} c="filas"><ul className="regs">{abiertos.map((t) => <li key={t.id}><button onClick={() => abre(t.id)}><span><b>{t.categoria}</b><small>{Object.values(t.tecnicos).join(', ') || 'Sin asignar'}</small></span><time className={t.previsto < s.hoy ? 'mal' : ''}>{relativo(t.previsto, s.hoy)}</time><Ic n="der" /></button></li>)}</ul></Apt>}
      {!senal && <Apt i="hora" t="Historial" n={l.length || undefined} c="filas">{l.length ? <ul className="regs">{l.slice(0, 40).map((r) => <li key={r.id + r.que}><button onClick={() => void quien(r.id)}><span><b>{r.que} · {r.dato}</b><small>{r.nombre}</small></span><time>{enCorto(r.dia)}</time><Ic n="der" /></button></li>)}</ul> : <p className="nadie">Sin registros en el último año.</p>}</Apt>}
      {plan && <button className="b2 euros" onClick={() => ponEdita(true)}><Ic n="lapiz" />Editar {CLASE_Z[z.clase].nombre.toLowerCase()}</button>}
      {mide && <Formulario t="Altura de la vegetación" texto={`${z.codigo} ${z.nombre}. Límite, ${q.limite} cm.`} b="Guardar" cierra={() => ponMide(false)} campos={[{ k: 'cm', t: 'Altura media, en cm', tipo: 'numero', max: 6 }, { k: 'dia', t: 'Día', tipo: 'fecha', v: s.hoy }]} haz={apuntaAltura} />}
      {para && <Formulario t={`Planificar ${va ? 'el corte' : 'el desbroce'}`} texto={`${z.codigo} ${z.nombre}`} b="Planificar" cierra={() => ponPara(false)} campos={[{ k: 'dia', t: 'Día', tipo: 'fecha', v: s.hoy }]} haz={async (v) => { if (trabajos(s).some((t) => t.zonaId === z.id && t.labor === labor && t.abierto && t.previsto === v.dia)) return 'Ya está planificado para ese día'; if (!(await empieza(z, labor, v.dia!, true))) return 'No se ha podido guardar'; di(`${z.codigo}: ${relativo(v.dia!, s.hoy).toLowerCase()}`); return ''; }} />}
      {otra && <Pregunta t="Ya está cortado" texto={`Se apuntó ${relativo(q.ultimo!, s.hoy).toLowerCase()}. ¿Apuntar otro corte?`} b="Apuntar otro" haz={() => void apunta(true)} cierra={() => ponOtra(false)} />}
      {edita && <EditaZona z={z} cierra={() => ponEdita(false)} />}</>
  );
}
export function FichaZona({ id }: { id: string }) {
  const s = useEstado(), z = zona(id, s);
  if (!z) return <Hoja t="Zona" cierra={cierra}>{s.zonas ? <Vacio i="buscar" t="No se encuentra">Puede que se haya dado de baja.</Vacio> : <p className="nadie" role="status">Abriendo</p>}</Hoja>;
  return <Hoja t={z.nombre} sub={`${z.codigo} · ${CLASE_Z[z.clase].nombre}`} cierra={cierra}><DetalleZona z={z} enPlano={() => alPlano(z.id)} /></Hoja>;
}

/* ---------- Dibujar y editar ---------- */
type Paso = 'dibuja' | 'mueve' | 'nombre' | 'datos';
const MIN_P: Record<ClaseZ, number> = { area: 3, vallado: 2, senal: 1 };
export function EditaZona({ z, clase = 'area', cierra: fin }: { z?: Zona; clase?: ClaseZ; cierra: () => void }) {
  const s = useEstado(), cl = z?.clase ?? clase, [paso, ponPaso] = useState<Paso>(z ? 'datos' : 'dibuja'), [p, ponP] = useState<Puntos>(z?.puntos ?? []), [antes, ponAntes] = useState<Puntos>(z?.puntos ?? []), [et, ponEt] = useState(z?.etiqueta ?? ''), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [baja, ponBaja] = useState(false), [id] = useState(z?.id ?? nuevoId());
  const [d, ponD] = useState({ nombre: z?.nombre ?? '', descripcion: z?.descripcion ?? '', categoria: z?.categoria ?? (cl === 'vallado' ? 'vallado' as const : 'campo' as const), trama: z?.trama ?? 'liso' as const, fuerza: z?.fuerza ?? 25, tramos: z?.tramos ?? [] });
  const tipos = useLista<Tipo>(cl === 'area' ? `r2-${s.ap}` : null, `aeropuertos/${s.ap}/tipos`, where('modulo', '==', 'vegetacion')).d, filas = tipos?.filter((t) => t.activo).flatMap((t) => t.bloques).find((b) => b.modelo === 'rgs02')?.filas ?? [];
  const n = p.length / 2, listo = cl === 'senal' ? n >= 1 : n >= MIN_P[cl], uno = CLASE_Z[cl].nombre.toLowerCase(), encuadre = useMemo(() => (z ? { k: z.id, puntos: z.puntos } : null), []);
  const guarda = async () => {
    if (!d.nombre.trim()) return ponMal('Escribe un nombre');
    ponVa(true);
    const m = await manda('zona/guardar', { id, version: z?.version ?? 0, zona: { ...d, clase: cl, puntos: p, etiqueta: et } }, z ? 'Cambios guardados' : `${CLASE_Z[cl].nombre} guardada en el plano`.replace('Vallado guardada', 'Vallado guardado'));
    ponVa(false);
    if (m) ponMal(m); else fin();
  };
  if (paso !== 'datos') return (
    <div className="plena" role="dialog" aria-modal="true" aria-label={`Dibujar ${uno}`}>
      <header><div><h1>{paso === 'nombre' ? 'Sitio del nombre' : z ? `Contorno de ${z.nombre}` : `Dibujar ${uno}`}</h1><p>{paso === 'nombre' ? 'Toca dónde quieres que salga' : paso === 'mueve' ? 'Arrastra los puntos. Los claros añaden otro' : cl === 'senal' ? 'Toca dónde está' : `Toca cada esquina. ${n} ${n === 1 ? 'punto' : 'puntos'}`}</p></div><button className="red" aria-label="Cancelar" onClick={() => { ponP(antes); if (z || antes.length) ponPaso('datos'); else fin(); }}><Ic n="x" /></button></header>
      <Mapa zonas={(zonas(s) ?? []).filter((x) => x.id !== id || paso === 'nombre')} sel={paso === 'nombre' ? id : null} encuadra={encuadre} recuerda={!z} nombre="Dibujo" toca={paso === 'nombre' ? (_, q) => { ponEt(`${q.lat.toFixed(6)},${q.lng.toFixed(6)}`); ponPaso('datos'); } : undefined} {...(paso !== 'nombre' && { dibujo: { puntos: p, cerrado: cl === 'area', pon: (x: Puntos) => ponP(cl === 'senal' ? x.slice(-2) : x), mueve: paso === 'mueve' } })} />
      {paso !== 'nombre' && <footer><div className="dos">{paso === 'dibuja' ? <button className="b2" disabled={!n} onClick={() => ponP(p.slice(0, -2))}><Ic n="volver" />Quitar punto</button> : <button className="b2" onClick={() => ponP(antes)}><Ic n="volver" />Como estaba</button>}<button className="b1" disabled={!listo} onClick={() => { ponAntes(p); ponPaso('datos'); }}><Ic n="ok" />Seguir</button></div></footer>}
    </div>
  );
  return (
    <><Hoja t={z ? `Editar ${uno}` : `${cl === 'vallado' ? 'Nuevo' : 'Nueva'} ${uno}`} sub={z?.codigo} cierra={fin} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button>}>
      <Apt i="doc" t="Datos"><Campo t="Nombre">{(i) => <input id={i} value={d.nombre} maxLength={80} autoComplete="off" aria-invalid={!!mal && !d.nombre.trim()} onChange={(e) => { ponMal(''); ponD({ ...d, nombre: e.target.value }); }} />}</Campo>{mal && <p className="mal" role="alert">{mal}</p>}
        <Campo t="Categoría">{(i) => <select id={i} value={d.categoria} onChange={(e) => ponD({ ...d, categoria: e.target.value as Zona['categoria'] })}>{CATEGORIAS_Z.map((c) => <option key={c} value={c}>{CATEGORIA[c]}</option>)}</select>}</Campo>
        <Campo t="Descripción">{(i) => <textarea id={i} value={d.descripcion} maxLength={1000} onChange={(e) => ponD({ ...d, descripcion: e.target.value })} />}</Campo></Apt>
      <Apt i="mapa" t="En el plano"><div className="dos"><button className="b2" onClick={() => { ponAntes(p); ponPaso(cl === 'senal' ? 'dibuja' : 'mueve'); }}><Ic n="mover" />{cl === 'senal' ? 'Mover' : 'Cambiar contorno'}</button><button className="b2" disabled={!z} onClick={() => ponPaso('nombre')}><Ic n="nota" />Mover nombre</button></div>
        {cl === 'area' && <><div className="campo"><span className="rot">Relleno</span><Seg nombre="Relleno" v={d.trama} pon={(trama) => ponD({ ...d, trama })} ops={Object.entries(TRAMAS) as [Zona['trama'], string][]} /></div><div className="campo"><span className="rot">Intensidad</span><Seg nombre="Intensidad" v={String([10, 25, 40, 60].reduce((a, b) => (Math.abs(b - d.fuerza) < Math.abs(a - d.fuerza) ? b : a)))} pon={(f) => ponD({ ...d, fuerza: Number(f) })} ops={[['10', '10 %'], ['25', '25 %'], ['40', '40 %'], ['60', '60 %']]} /></div></>}</Apt>
      {filas.length > 0 && <Apt i="lista" t="Filas del RGS02" n={d.tramos.length || undefined}><p className="que">La altura que se anote en estas filas pasa a esta zona.</p><div className="elige">{filas.map((f) => { const on = d.tramos.includes(f.id); return <button type="button" key={f.id} aria-pressed={on} onClick={() => ponD({ ...d, tramos: on ? d.tramos.filter((x) => x !== f.id) : [...d.tramos, f.id] })}>{on && <Ic n="ok" />}{f.a}</button>; })}</div></Apt>}
      {z && <button className="b2 euros" onClick={() => ponBaja(true)}><Ic n="borrar" />Quitar del plano</button>}
    </Hoja>{baja && z && <Pregunta t={`¿Quitar ${z.nombre} del plano?`} texto="Lo que se ha hecho en ella se conserva en el histórico." motivo="Motivo" b="Quitar" haz={async (motivo) => { const m = await manda('zona/baja', { id: z.id, version: z.version, motivo }, 'Quitada del plano'); if (m) di(m, 'alerta'); else { fin(); if (location.hash.includes('z%3A')) cierra(); } }} cierra={() => ponBaja(false)} />}</>
  );
}

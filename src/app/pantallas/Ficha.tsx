import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { leeNumero, numero } from '../../comun/dinero.ts';
import { conHora, diaDe, enCorto, momentoCorto, nombreMes } from '../../comun/fechas.ts';
import { aperturaDe, CAMPO, comentariosDe, esSuyo, estaAtrasado, falta, fotosDe, gastosDe, minutos, PEDIDO, type EstadoAMano, type Parte as ParteT } from '../../comun/operaciones.ts';
import { MODULO, ve } from '../../comun/permisos.ts';
import type { Catalogo } from '../../comun/certificacion.ts';
import { PASO } from '../../comun/importes.ts';
import type { Bloque } from '../../comun/fichas.ts';
import type { Gasto, Movimiento } from '../../comun/tipos.ts';
import { db } from '../firebase.ts';
import { direccion, guardaFoto } from '../fotos.ts';
import { Ic } from '../iconos.tsx';
import { deshaz, di, nuevoId, opera, puedo, trabajo, trabajoDeBaja, trae, useEstado, type Vista } from '../nucleo.ts';
import { Apt, Campo, cuando, Datos, Est, Formulario, Hoja, llano, Pregunta, Seg, situacion, Sugiere, tecnicosDe, Vacio } from '../piezas.tsx';
import { alPlano, cierra } from '../ruta.ts';
import { useDoc } from '../vivo.ts';
import { limpiaDe } from './Avisos.tsx';
import { Camara } from './Camara.tsx';
import { conBorradores, Cuestionario, guardaR, sinGuardar, type Borradores } from './Cuestionario.tsx';
import { DeTipo, exporta } from './Preventivo.tsx';
import { Economia } from './Economia.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { Visor } from './Visor.tsx';
import { EnZona, sueltaVacio } from './Zonas.tsx';

export function Foto({ t, archivo, abre, n }: { t: string; archivo: string; abre?: () => void; n: number }) {
  const [url, pon] = useState<string | null | undefined>(undefined);
  useEffect(() => { let vive = true; void direccion(t, archivo).then((u) => vive && pon(u)); return () => { vive = false; }; }, [t, archivo]);
  return <button className="foto" onClick={abre} aria-label={`Ver la foto ${n}`}>{url ? <img src={url} alt="" onError={() => pon(null)} /> : <span>{url === null ? 'Sin conexión para verla' : ''}</span>}</button>;
}
function Conversacion({ t }: { t: Vista }) {
  const s = useEstado(), l = comentariosDe(t), [v, pon] = useState(''), campo = useRef<HTMLInputElement>(null), [borra, ponBorra] = useState('');
  const gente = s.equipo.filter((p) => p.activo && p.uid !== s.yo?.uid && ve(p, t.modulo)), arroba = /@([^\s@]*)$/.exec(v), props = arroba ? gente.filter((p) => llano(p.nombre).includes(llano(arroba[1]!))).slice(0, 4) : [];
  const envia = async () => {
    const menciones = gente.filter((p) => v.includes(`@${p.nombre}`)).map((p) => p.uid);
    if (v.trim() && (await opera('comentar', t.id, { comentario: nuevoId(), texto: v, ...(menciones.length && { menciones }) }))) pon('');
    campo.current?.focus({ preventScroll: true });
  };
  return (
    <Apt i="nota" t="Conversación">
      {l.map(([id, m]) => <div className="msg" key={id}><p><b>{m.por === s.yo?.uid ? 'Tú' : m.nombre}</b><span>{momentoCorto(m.movil ?? m.en)}</span></p><p>{m.texto}</p>
        {(m.por === s.yo?.uid || puedo('planificar', s)) && puedo('trabajar', s) && <button className="enlace" onClick={() => ponBorra(id)}>Borrar</button>}</div>)}
      {!l.length && <p className="nadie">Sin mensajes.</p>}
      {props.length > 0 && <div className="elige" role="group" aria-label="A quién nombras">{props.map((p) => <button type="button" key={p.uid} onClick={() => { pon(v.replace(/@[^\s@]*$/, `@${p.nombre} `)); campo.current?.focus({ preventScroll: true }); }}><Ic n="persona" />{p.nombre}</button>)}</div>}
      {puedo('trabajar', s) && <form className="env" onSubmit={(e) => { e.preventDefault(); void envia(); }}><input ref={campo} aria-label="Mensaje" placeholder="Mensaje. Con @ avisas" autoComplete="off" maxLength={2000} value={v} onChange={(e) => pon(e.target.value)} /><button className="b1" aria-label="Enviar"><Ic n="env" /></button></form>}
      {borra && <Pregunta t="¿Borrar el mensaje?" texto="Dejará de verse. Queda anotado en el historial." b="Borrar" haz={() => opera('borrarComentario', t.id, { comentario: borra })} cierra={() => ponBorra('')} />}
    </Apt>
  );
}
function Historial({ t }: { t: Vista }) {
  const s = useEstado(), [l, pon] = useState<Movimiento[] | null | 'error'>(null);
  useEffect(() => {
    let vive = true;
    // Quien no ve importes solo puede pedir los movimientos que no llevan ninguno.
    const q = query(collection(db, `aeropuertos/${s.ap}/historial`), where('trabajo', '==', t.id), where('modulo', '==', t.modulo), ...(puedo('importes', s) ? [] : [where('reservado', '==', false)]), orderBy('en', 'desc'));
    getDocs(q).then((d) => vive && pon(d.metadata.fromCache && d.empty ? 'error' : d.docs.map((x) => x.data() as Movimiento)), () => vive && pon('error'));
    return () => { vive = false; };
  }, [t.id, t.version]);
  if (l === 'error') return <Vacio i="sinred" t="No se ha podido cargar">El historial necesita conexión.</Vacio>;
  return (
    <Apt i="hora" t="Movimientos">{!l ? <p className="nadie">Cargando</p> : l.map((m) => (
      <div className="mov" key={m.id}><p><b>{m.nombre}</b><span>{enCorto(diaDe(m.movil ?? m.en))}{conHora(m.movil ?? m.en, ', ')}</span></p>
        {m.cambios.map((c, i) => <p key={i}>{c.campo}{c.antes && c.despues ? <>: <s>{c.antes}</s> {c.despues}</> : c.despues || c.antes ? `: ${c.despues || c.antes}` : ''}</p>)}</div>))}</Apt>
  );
}

/** Material gastado. Se apunta antes de completar; después solo lo corrige la oficina. */
function Material({ t, fijo }: { t: Vista; fijo: boolean }) {
  const s = useEstado(), cat = useDoc<Catalogo>(`aeropuertos/${s.ap}/config/materiales`).d, [n, ponN] = useState(''), [c, ponC] = useState('1'), [mal, ponMal] = useState(''), [abre, ponAbre] = useState(false), [quita, ponQuita] = useState<[string, Gasto] | null>(null), l = gastosDe(t);
  const M = Object.entries(cat?.lista ?? {}).filter(([, x]) => !x.baja), hay = (v: string) => M.find(([, x]) => llano(x.nombre) === llano(v.trim()));
  const mete = async () => {
    const x = leeNumero(c);
    if (!n.trim()) return ponMal('Escribe qué material has usado');
    if (x === null || x <= 0) return ponMal('La cantidad no es válida');
    const m = hay(n);
    if (await opera('gastar', t.id, { gasto: nuevoId(), nombre: m?.[1].nombre ?? n, cantidad: x, ...(m && { material: m[0] }) })) { ponN(''); ponC('1'); ponMal(''); ponAbre(false); }
  };
  if (!l.length && fijo) return null;
  return (
    <Apt i="caja" t="Material usado">
      {l.length > 0 && <ul className="gastos">{l.map(([k, g]) => <li key={k}><b>{numero(g.cantidad)}</b><span>{g.nombre}</span>{!fijo && <button aria-label={`Quitar ${g.nombre}`} onClick={() => ponQuita([k, g])}><Ic n="x" /></button>}</li>)}</ul>}
      {!fijo && (abre ? <><Sugiere t="Material" v={n} pon={(v) => { ponN(v); ponMal(''); }} busca={(v) => M.map(([, x]) => x.nombre).filter((x) => llano(x).includes(llano(v)) && x !== v)} elige={ponN} texto={(x) => x} />
        <div className="dos"><Campo t="Cantidad">{(id) => <input id={id} inputMode="decimal" autoComplete="off" value={c} onChange={(e) => ponC(e.target.value)} />}</Campo><button className="b1 abajo" onClick={() => void mete()}>Apuntar</button></div>{mal && <p className="mal" role="alert">{mal}</p>}</>
        : <button className="b2" onClick={() => ponAbre(true)}><Ic n="mas" />Añadir material</button>)}
      {quita && <Pregunta t="¿Quitar el material?" texto={`${numero(quita[1].cantidad)} × ${quita[1].nombre}`} b="Quitar" haz={() => opera('gastar', t.id, { gasto: quita[0], nombre: quita[1].nombre, cantidad: null })} cierra={() => ponQuita(null)} />}
    </Apt>
  );
}
/** Horas y nota para el informe. Se guarda al salir de cada campo. */
function ParteTrabajo({ t, fijo }: { t: Vista; fijo: boolean }) {
  const [d, pon] = useState<ParteT>({ horaInicio: t.horaInicio, horaFin: t.horaFin, informe: t.informe }), base = useRef(d);
  useEffect(() => { const n = { ...d }; for (const k of ['horaInicio', 'horaFin', 'informe'] as const) { if (d[k] === base.current[k]) n[k] = t[k]; if (d[k] === base.current[k] || d[k] === t[k]) base.current = { ...base.current, [k]: t[k] }; } pon(n); }, [t.horaInicio, t.horaFin, t.informe]);
  const guarda = (k: keyof ParteT, v: string) => { if (v.trim() === base.current[k]) return; const antes = base.current[k]; base.current = { ...base.current, [k]: v.trim() }; void opera('parte', t.id, { cambios: { [k]: v }, antes: { [k]: antes } }); };
  const m = minutos(d.horaInicio, d.horaFin);
  if (fijo && !t.horaInicio && !t.horaFin && !t.informe) return null;
  return (
    <Apt i="hora" t={t.modulo === 'incidencias' ? 'Horas y nota' : 'Horas y observaciones'} n={m ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : undefined}>
      <div className="dos">{(['horaInicio', 'horaFin'] as const).map((k) => <Campo key={k} t={k === 'horaInicio' ? 'Inicio' : 'Fin'}>{(id) => <input id={id} type="time" value={d[k]} disabled={fijo} onChange={(e) => pon({ ...d, [k]: e.target.value })} onBlur={(e) => guarda(k, e.target.value)} />}</Campo>)}</div>
      <Campo t={t.modulo === 'incidencias' ? 'Nota para el informe' : 'Observaciones'}>{(id) => <textarea id={id} value={d.informe} disabled={fijo} maxLength={2000} onChange={(e) => pon({ ...d, informe: e.target.value })} onBlur={(e) => guarda('informe', e.target.value)} />}</Campo></Apt>
  );
}

/** Lo dado de baja se puede ver y recuperar. No se puede cambiar nada más. */
function DeBaja({ t }: { t: Vista }) {
  const s = useEstado(), puede = puedo('planificar', s) || (puedo('trabajar', s) && esSuyo(t, s.yo!.uid)), [va, ponVa] = useState(false);
  const recupera = async () => { ponVa(true); if (await opera('recuperar', t.id, {})) di('Trabajo recuperado'); ponVa(false); };
  return (
    <Hoja t={t.titulo} sub={<>{t.numero ?? 'Sin número'} · {MODULO[t.modulo].uno}</>} cierra={cierra} pie={puede ? <button className="b1" disabled={va} onClick={() => void recupera()}><Ic n="volver" />Recuperar</button> : undefined}>
      <Apt i="borrar" t="Dado de baja" c="filas"><Datos l={[['Quién', t.baja!.nombre], ['Cuándo', momentoCorto(t.baja!.en)], !!t.baja!.motivo && ['Motivo', t.baja!.motivo], ['Lugar', t.lugar || 'Sin lugar'], ['Previsto', enCorto(t.previsto)], t.estado === 'completado' && !!t.completado && ['Completado', enCorto(t.completado.dia)]]} /></Apt>
      {t.descripcion && <Apt i="doc" t="Qué hacer"><p className="que">{t.descripcion}</p></Apt>}<Historial t={t} />
    </Hoja>
  );
}
export function Ficha({ id, camara = false }: { id: string; camara?: boolean }) {
  const s = useEstado(), t = trabajo(id, s), [hoja, ponHoja] = useState<'t' | 'h'>('t'), [cam, ponCam] = useState<Bloque | boolean>(camara), [sinFoto, ponSinFoto] = useState(false), [edita, ponEdita] = useState(false),
    [estado, ponEstado] = useState<EstadoAMano | null>(null), [baja, ponBaja] = useState(false), [reabre, ponReabre] = useState(false), [fecha, ponFecha] = useState(false), [ver, ponVer] = useState<number | null>(null), [hecho, ponHecho] = useState(false), [dinero, ponDinero] = useState(false), [borr, ponBorr] = useState<Borradores>({}), [otroDia, ponDia] = useState<string | null>(null);
  const escribe = useCallback((k: string, b: Borradores[string] | null) => ponBorr((x) => { if (b) return { ...x, [k]: b }; const { [k]: _, ...r } = x; return r; }), []);
  useEffect(() => { if (!t && s.carga !== 'cargando') trae(id); }, [!t, s.carga, id]);
  useEffect(() => { limpiaDe(id); }, [id, s.avisos.length]);
  useEffect(() => () => void sueltaVacio(id), [id]);
  const deBaja = trabajoDeBaja(id, s);
  if (!t && deBaja) return <DeBaja t={deBaja} />;
  if (!t && !s.faltan.includes(id) && s.enLinea) return <Hoja t="Trabajo" cierra={cierra}><p className="nadie" role="status">Abriendo</p></Hoja>;
  if (!t) return <Hoja t="Trabajo" cierra={cierra}><Vacio i="buscar" t="No se encuentra">Puede que se haya dado de baja o que no esté en este móvil.</Vacio></Hoja>;
  const dia = otroDia ?? t.hecho ?? s.hoy, campo = CAMPO.includes(t.modulo);
  const trab = puedo('trabajar', s), plan = puedo('planificar', s), mio = trab && esSuyo(t, s.yo!.uid), ok = !t.abierto, fotos = fotosDe(t), fijo = ok || !trab, corrige = (plan || mio) && t.estado === 'completado' && !t.certificado, inc = t.modulo === 'incidencias', sueltas = fotos.filter(([, x]) => !x.bloque).length;
  const f = falta(conBorradores(t, borr));
  const comp = async () => {
    if (hecho) return;
    ponHecho(true);
    for (const x of sinGuardar(t, borr)) if (!(await guardaR(t, x.b, x.valor, x.motivo ? { motivo: x.motivo } : {}))) return ponHecho(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion:reduce)').matches ? 200 : 560));
    const op = await opera('completar', t.id, dia !== s.hoy || t.hecho ? { dia } : {});
    if (!op) return ponHecho(false);
    navigator.vibrate?.(25);
    di(s.enLinea ? `Completado: ${t.titulo}` : 'Se enviará al recuperar cobertura', s.enLinea ? 'ok' : 'nube', { nombre: 'Deshacer', haz: () => void deshaz(op, t.id) });
    document.querySelector<HTMLElement>('.ficha .red')?.click();
  };
  const va = (sel: string) => { const x = document.querySelector<HTMLElement>(`.ficha ${sel}`); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); };
  const boton = () => {
    if (t.estado === 'noaplica' && (plan || mio)) return <button className="b2" onClick={() => void opera('estado', t.id, { estado: 'previsto', antes: 'noaplica' })}><Ic n="volver" />Volver a abrir</button>;
    if (ok || !trab) return t.estado === 'completado' && (plan || mio) ? <button className="b2" onClick={() => ponReabre(true)}><Ic n="volver" />Reabrir</button> : <button className="b2" onClick={(e) => e.currentTarget.closest('.ficha')!.querySelector<HTMLElement>('.red')!.click()}>Cerrar</button>;
    if (f?.que === 'foto') return <button className="b1" onClick={() => ponCam(f.bloque ?? true)}><Ic n="foto" />{f.bloque?.texto && f.bloque.texto.length < 26 ? f.bloque.texto : 'Hacer foto'}</button>;
    if (f?.que === 'pintar') return <button className="b1 sua" onClick={() => document.querySelector('.ficha .mini')?.scrollIntoView({ block: 'center' })}>Falta marcar lo hecho</button>;
    if (f) { const m = borr[f.bloque.id]?.pideMotivo; return <button className="b1 sua" onClick={() => va(`[data-${m ? 'mot' : 'pto'}="${f.bloque.id}"]`)}>{m ? 'Escribe el motivo' : f.bloque.clase === 'tabla' ? `Faltan ${f.n} ${f.n === 1 ? 'casilla' : 'casillas'}` : f.n > 1 ? `Faltan ${f.n} respuestas` : 'Falta 1 respuesta'}</button>; }
    return <button className={`b1 ${hecho ? 'hecho' : ''}`} onClick={() => void comp()}>{hecho ? <><svg className="hace" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" pathLength="100" /><path pathLength="100" d="m14 25 7 7 14-15" /></svg><span>{s.enLinea ? 'Hecho' : 'Guardado en el móvil'}</span></> : <><Ic n="ok" /><span>Completar</span></>}</button>;
  };
  const pasa = (e: EstadoAMano) => { if (e === t.estado) return; if (e === 'material' || e === 'noaplica') ponEstado(e); else void opera('estado', t.id, { estado: e, antes: t.estado }); };
  if (dinero) return <Hoja t="Presupuesto e importes" sub={`${t.numero} · ${t.titulo}`} cierra={() => ponDinero(false)}><Economia t={t} /></Hoja>;
  if (edita) return <FormTrabajo t={t} cierra={() => ponEdita(false)} />;
  return (
    <><Hoja t={t.titulo} sub={<>{t.numero ?? 'Sin número hasta enviar'} · {MODULO[t.modulo].uno}</>} cierra={cierra} pie={boton()}>
      <Seg nombre="Apartado" v={hoja} pon={ponHoja} ops={[['t', 'Trabajo'], ['h', 'Historial']]} />
      {hoja === 'h' ? <Historial t={t} /> : <>
        {t.rechazados > 0 && <button className="aviso rojo" onClick={() => { location.hash = '#/envios'; }}><Ic n="alerta" />No se ha podido enviar. Ver motivo</button>}
        {t.zonaId && <EnZona t={t} fijo={fijo && !corrige} dia={dia} ponDia={ponDia} />}
        {!t.zonaId && t.abierto && !fijo && (campo ? !!t.hecho || t.previsto < s.hoy : !!t.hecho && t.hecho !== s.hoy) && <Apt i="plan" t="Día en que se hizo">{campo ? <Campo t="Día">{(id) => <input id={id} type="date" max={s.hoy} value={dia} onChange={(e) => e.target.value && e.target.value <= s.hoy && ponDia(e.target.value)} />}</Campo> : <Seg nombre="Día en que se hizo" v={dia} pon={ponDia} ops={[[t.hecho!, enCorto(t.hecho!)], [s.hoy, 'Hoy']]} />}</Apt>}
        {!ok && trab && <Apt i="hora" t="Estado"><Seg nombre="Estado" c={`est e-${t.estado}`} v={t.estado as EstadoAMano} pon={pasa} ops={[['previsto', 'Pendiente'], ['curso', 'En curso'], ['material', 'Sin material']]} />
          {t.motivo && <p className="que">{t.motivo}</p>}<button className="enlace" onClick={() => pasa('noaplica')}>No aplica</button></Apt>}
        <Apt i="lugar" t="Datos" c="filas"><Datos l={[
          (ok || !trab) && ['Estado', <Est s={situacion(t, s.hoy)} />],
          t.completado ? ['Completado', `${t.completado.nombre}, ${diaDe(t.completado.movil ?? t.completado.en) === t.completado.dia ? momentoCorto(t.completado.movil ?? t.completado.en) : enCorto(t.completado.dia)}`] : ['Previsto', estaAtrasado(t, s.hoy) ? <b className="mal">{cuando(t, s.hoy)}</b> : cuando(t, s.hoy)],
          inc && ['Abierta', enCorto(aperturaDe(t))], !t.zonaId && ['Lugar', t.lugar || 'Sin lugar'], t.correctiva !== undefined && !!t.labor && ['Actuación', t.correctiva ? 'Correctiva' : 'Preventiva'], !t.zonaId && t.zona && ['Zona', t.zona], t.categoria && !t.zonaId && t.categoria !== t.titulo && [t.tipo ? 'Tipo' : 'Categoría', t.categoria], t.aviso && ['Nº de aviso', t.aviso], (t.maximo || t.menor || t.labor === 'extra') && ['Tipo', [t.maximo && 'MÁXIMO', t.menor && 'Obra menor', t.labor === 'extra' && 'Actuación extraordinaria'].filter(Boolean).join(', ')], t.pedido && ['Pedido', PEDIDO[t.pedido]], plan && t.presupuesto && ['Presupuesto', PASO[t.presupuesto].nombre], t.certificado && ['Certificado', nombreMes(t.certificado)],
          ['Técnico', tecnicosDe(t) || (t.abierto ? <b className="mal">Sin asignar</b> : 'Sin técnico')], t.estado === 'noaplica' && ['Motivo', t.motivo], t.creado.por !== s.yo?.uid && !t.completado && ['Lo pidió', t.creado.nombre]]} />{t.punto && <button className="enlace" onClick={() => alPlano(t.punto!)}>Ver en el plano</button>}{t.completado && (plan || mio) && !t.certificado && <button className="enlace" onClick={() => ponFecha(true)}>Corregir la fecha</button>}</Apt>
        {t.descripcion && <Apt i="doc" t={t.labor === 'aviso' || t.labor === 'peligro' ? 'Más detalle' : 'Qué hacer'}><p className="que">{t.descripcion}</p></Apt>}
        {(t.importante || t.herramienta || t.tipo) && <DeTipo t={t} />}
        {t.bloques.length > 0 && <Cuestionario t={t} fijo={fijo} corrige={corrige} escribe={escribe} camara={ponCam} foto={(x, i) => <Foto key={x.archivo} t={t.id} archivo={x.archivo} n={i + 1} abre={() => ponVer(i)} />} />}
        <Apt i="foto" t={t.bloques.some((b) => b.clase === 'foto' && !b.oculto) ? 'Más fotos' : 'Fotos'}><div className="dos fotos">
          {fotos.map(([k, x], i) => !x.bloque && <Foto key={k} t={t.id} archivo={x.archivo} n={i + 1} abre={() => ponVer(i)} />)}
          {trab && <button className="mete" onClick={() => ponCam(true)}><Ic n={sueltas ? 'mas' : 'foto'} />Añadir</button>}
          {!sueltas && ((t.sinFoto || fijo || (t.labor && t.fotoOpcional)) ? (fijo || t.sinFoto) && <span className="cel">Sin foto</span> : <button className="op" onClick={() => ponSinFoto(true)}><Ic n="x" />Sin foto</button>)}</div>
          {t.sinFoto && <p className="que">{t.sinFoto}</p>}</Apt>
        {inc && <Material t={t} fijo={fijo && !corrige} />}<ParteTrabajo t={t} fijo={fijo && !corrige} />
        <Conversacion t={t} />
        {inc && puedo('importes', s) && <button className="b2 euros" onClick={() => ponDinero(true)}><Ic n="euro" />Presupuesto e importes</button>}
        {!inc && <button className="b2 euros" onClick={() => void exporta(t)}><Ic n="bajar" />Descargar en PDF</button>}
        {(plan || mio) && <div className="dos gestion"><button className="b2" onClick={() => ponEdita(true)}><Ic n="lapiz" />Editar</button><button className="b2" onClick={() => ponBaja(true)}><Ic n="borrar" />Dar de baja</button></div>}
      </>}
    </Hoja>
      {cam && <Camara t={typeof cam === 'object' && cam.texto ? cam.texto : t.titulo} cierra={() => ponCam(false)} hecha={async (x) => { if (await guardaFoto(t.id, x, typeof cam === 'object' ? cam.id : undefined)) ponCam(false); }} />}
      {ver !== null && fotos[ver] && <Visor t={t} fotos={fotos} i={ver} pon={ponVer} cierra={() => ponVer(null)} />}
      {sinFoto && <Pregunta t="¿Por qué no hay foto?" motivo="Motivo" b="Guardar" haz={(m) => opera('sinFoto', t.id, { motivo: m })} cierra={() => ponSinFoto(false)} />}
      {estado && <Pregunta t={estado === 'material' ? '¿Qué material falta?' : '¿Por qué no aplica?'} motivo={estado === 'material' ? 'Material' : 'Motivo'} b="Guardar" haz={(m) => opera('estado', t.id, { estado, motivo: m, antes: t.estado })} cierra={() => ponEstado(null)} />}
      {baja && <Pregunta t="¿Dar de baja el trabajo?" texto="Deja de verse en las listas. Se puede recuperar." motivo="Motivo" b="Dar de baja" haz={async (m) => { if (await opera('baja', t.id, { motivo: m })) { di('Trabajo dado de baja', 'borrar', { nombre: 'Deshacer', haz: () => void opera('recuperar', t.id, {}) }); cierra(); } }} cierra={() => ponBaja(false)} />}
      {fecha && t.completado && <Formulario t="¿Qué día se resolvió?" b="Guardar" cierra={() => ponFecha(false)} campos={[{ k: 'dia', t: 'Fecha', tipo: 'fecha', v: t.completado.dia }]} haz={async (x) => (x.dia! > s.hoy ? 'No puede ser una fecha futura' : (await opera('resuelto', t.id, { dia: x.dia!, antes: t.completado!.dia })) ? '' : 'No se ha podido guardar')} />}
      {reabre && <Pregunta t="¿Reabrir el trabajo?" motivo="Motivo" b="Reabrir" haz={(m) => opera('reabrir', t.id, { motivo: m })} cierra={() => ponReabre(false)} />}
    </>
  );
}

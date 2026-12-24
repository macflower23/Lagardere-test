import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { leeNumero, numero } from '../../comun/dinero.ts';
import { diaDe, enCorto, horaDe, momentoCorto, nombreMes } from '../../comun/fechas.ts';
import { comentariosDe, estaAtrasado, falta, fotosDe, fueraDeLimite, gastosDe, minutos, PEDIDO, type EstadoAMano, type Parte as ParteT } from '../../comun/operaciones.ts';
import { MODULO, ve } from '../../comun/permisos.ts';
import type { Catalogo } from '../../comun/certificacion.ts';
import { PASO } from '../../comun/importes.ts';
import type { CampoMedida, Gasto, Movimiento } from '../../comun/tipos.ts';
import { db } from '../firebase.ts';
import { direccion, guardaFoto } from '../fotos.ts';
import { Ic } from '../iconos.tsx';
import { deshaz, di, nuevoId, opera, puedo, trabajo, trae, useEstado, type Vista } from '../nucleo.ts';
import { Apt, Campo, cuando, Datos, Est, Formulario, Hoja, llano, Pregunta, Seg, situacion, Sugiere, tecnicosDe, Vacio } from '../piezas.tsx';
import { cierra } from '../ruta.ts';
import { useDoc } from '../vivo.ts';
import { limpiaDe } from './Avisos.tsx';
import { Camara } from './Camara.tsx';
import { Economia } from './Economia.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { Visor } from './Visor.tsx';

export function Foto({ t, archivo, abre, n }: { t: string; archivo: string; abre?: () => void; n: number }) {
  const [url, pon] = useState<string | null | undefined>(undefined);
  useEffect(() => { let vive = true; void direccion(t, archivo).then((u) => vive && pon(u)); return () => { vive = false; }; }, [t, archivo]);
  return <button className="foto" onClick={abre} aria-label={`Ver la foto ${n}`}>{url ? <img src={url} alt="" onError={() => pon(null)} /> : <span>{url === null ? 'Sin conexión para verla' : ''}</span>}</button>;
}
interface Borrador { valor: number | null; motivo: string; pideMotivo: boolean }
function Medida({ t, c, ok, escribe }: { t: Vista; c: CampoMedida; ok: boolean; escribe: (b: Borrador) => void }) {
  const m = t.medidas[c.id], [v, ponV] = useState(m ? numero(m.valor) : ''), [mot, ponMot] = useState(m?.motivo ?? ''), toca = useRef(false);
  const n = leeNumero(v), f = n === null ? null : fueraDeLimite(c, n), raro = v.trim() !== '' && n === null;
  useEffect(() => { if (!toca.current) { ponV(m ? numero(m.valor) : ''); ponMot(m?.motivo ?? ''); } }, [m?.valor, m?.motivo]);
  useEffect(() => escribe({ valor: n, motivo: f ? mot : '', pideMotivo: !!f && !mot.trim() }), [n, mot, f]);
  const guarda = () => { toca.current = false; if (n !== null && (!f || mot.trim())) void opera('medir', t.id, { campo: c.id, valor: n, motivo: f ? mot : '', antes: m?.valor ?? null }); };
  const lim = [c.min !== undefined && `Mínimo ${numero(c.min)}`, c.max !== undefined && `Máximo ${numero(c.max)}`].filter(Boolean).join(' · ');
  return (
    <div className="medida"><div className="dos">
      <Campo t={c.nombre}>{(id) => <span className="unid"><input id={id} data-med={c.id} inputMode="decimal" autoComplete="off" placeholder="0,0" value={v} disabled={ok} aria-invalid={raro} onChange={(e) => { toca.current = true; ponV(e.target.value.replace(/[^\d.,-]/g, '')); }} onBlur={guarda} /><b>{c.unidad}</b></span>}</Campo>
      <Campo t="Límite">{(id) => <span id={id} aria-live="polite" className={`cel ${raro || f ? 'rojo' : n !== null && lim ? 'verde' : ''}`}>{raro ? <><Ic n="alerta" />No es un número</> : f ? <><Ic n="alerta" />{f === 'bajo' ? 'Bajo el mínimo' : 'Sobre el máximo'}</> : n !== null && lim ? <><Ic n="ok" />Correcto</> : lim ? `${lim} ${c.unidad}` : 'Sin límite'}</span>}</Campo></div>
      {f && <Campo t="Motivo">{(id) => <input id={id} data-mot={c.id} value={mot} placeholder="Qué ha pasado" maxLength={300} disabled={ok} onChange={(e) => { toca.current = true; ponMot(e.target.value); }} onBlur={guarda} />}</Campo>}
    </div>
  );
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
      <div className="mov" key={m.id}><p><b>{m.nombre}</b><span>{enCorto(diaDe(m.movil ?? m.en))}, {horaDe(m.movil ?? m.en)}</span></p>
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
    <Apt i="hora" t="Horas y nota" n={m ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : undefined}>
      <div className="dos">{(['horaInicio', 'horaFin'] as const).map((k) => <Campo key={k} t={k === 'horaInicio' ? 'Inicio' : 'Fin'}>{(id) => <input id={id} type="time" value={d[k]} disabled={fijo} onChange={(e) => pon({ ...d, [k]: e.target.value })} onBlur={(e) => guarda(k, e.target.value)} />}</Campo>)}</div>
      <Campo t="Nota para el informe">{(id) => <textarea id={id} value={d.informe} disabled={fijo} maxLength={2000} onChange={(e) => pon({ ...d, informe: e.target.value })} onBlur={(e) => guarda('informe', e.target.value)} />}</Campo></Apt>
  );
}

export function Ficha({ id, camara = false }: { id: string; camara?: boolean }) {
  const s = useEstado(), t = trabajo(id, s), [hoja, ponHoja] = useState<'t' | 'h'>('t'), [cam, ponCam] = useState(camara), [sinFoto, ponSinFoto] = useState(false), [edita, ponEdita] = useState(false),
    [estado, ponEstado] = useState<EstadoAMano | null>(null), [baja, ponBaja] = useState(false), [reabre, ponReabre] = useState(false), [fecha, ponFecha] = useState(false), [ver, ponVer] = useState<number | null>(null), [hecho, ponHecho] = useState(false), [dinero, ponDinero] = useState(false), [borr, ponBorr] = useState<Record<string, Borrador>>({});
  useEffect(() => { if (!t && s.carga !== 'cargando') trae(id); }, [!t, s.carga, id]);
  useEffect(() => { limpiaDe(id); }, [id, s.avisos.length]);
  if (!t && !s.faltan.includes(id) && s.enLinea) return <Hoja t="Trabajo" cierra={cierra}><p className="nadie" role="status">Abriendo</p></Hoja>;
  if (!t) return <Hoja t="Trabajo" cierra={cierra}><Vacio i="buscar" t="No se encuentra">Puede que se haya dado de baja o que no esté en este móvil.</Vacio></Hoja>;
  const trab = puedo('trabajar', s), plan = puedo('planificar', s), ok = !t.abierto, fotos = fotosDe(t), fijo = ok || !trab, corrige = plan && t.estado === 'completado' && !t.certificado, inc = t.modulo === 'incidencias';
  // Lo escrito en las medidas cuenta desde el primer momento, sin tener que salir del campo.
  const escrito = t.campos.flatMap((c) => { const b = borr[c.id]; return b && b.valor !== null && !b.pideMotivo && (t.medidas[c.id]?.valor !== b.valor || (t.medidas[c.id]?.motivo ?? '') !== b.motivo.trim()) ? [{ c, b, valor: b.valor }] : []; });
  const f = falta({ ...t, medidas: Object.fromEntries([...Object.entries(t.medidas).filter(([k]) => borr[k] === undefined || (borr[k].valor !== null && !borr[k].pideMotivo)), ...escrito.map((x) => [x.c.id, { valor: x.valor } as never])]) });
  const comp = async () => {
    if (hecho) return;
    ponHecho(true);
    for (const x of escrito) if (!(await opera('medir', t.id, { campo: x.c.id, valor: x.valor, motivo: x.b.motivo, antes: t.medidas[x.c.id]?.valor ?? null }))) return ponHecho(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion:reduce)').matches ? 200 : 560));
    const op = await opera('completar', t.id, {});
    if (!op) return ponHecho(false);
    navigator.vibrate?.(25);
    di(s.enLinea ? `Completado: ${t.titulo}` : 'Se enviará al recuperar cobertura', s.enLinea ? 'ok' : 'nube', { nombre: 'Deshacer', haz: () => void deshaz(op, t.id) });
    document.querySelector<HTMLElement>('.ficha .red')?.click();
  };
  const va = (sel: string) => { const x = document.querySelector<HTMLElement>(`.ficha ${sel}`); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); };
  const boton = () => {
    if (ok || !trab) return t.estado === 'completado' && plan ? <button className="b2" onClick={() => ponReabre(true)}><Ic n="volver" />Reabrir</button> : <button className="b2" onClick={(e) => e.currentTarget.closest('.ficha')!.querySelector<HTMLElement>('.red')!.click()}>Cerrar</button>;
    if (f?.que === 'foto') return <button className="b1" onClick={() => ponCam(true)}><Ic n="foto" />Hacer foto</button>;
    if (f?.que === 'comprobar') return <button className="b1 sua" onClick={() => va('.comp li:not(:has([aria-pressed=true])) button')}>{f.n > 1 ? `Faltan ${f.n} comprobaciones` : 'Falta 1 comprobación'}</button>;
    if (f?.que === 'medir') { const m = borr[f.campo.id]?.pideMotivo; return <button className="b1 sua" onClick={() => va(`[data-${m ? 'mot' : 'med'}="${f.campo.id}"]`)}>{m ? 'Escribe el motivo' : `Anota: ${f.campo.nombre.toLowerCase()}`}</button>; }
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
        {!ok && trab && <Apt i="hora" t="Estado"><Seg nombre="Estado" c={`est e-${t.estado}`} v={t.estado as EstadoAMano} pon={pasa} ops={[['previsto', 'Pendiente'], ['curso', 'En curso'], ['material', 'Sin material']]} />
          {t.motivo && <p className="que">{t.motivo}</p>}<button className="enlace" onClick={() => pasa('noaplica')}>No aplica</button></Apt>}
        <Apt i="lugar" t="Datos" c="filas"><Datos l={[
          (ok || !trab) && ['Estado', <Est s={situacion(t, s.hoy)} />],
          t.completado ? ['Completado', `${t.completado.nombre}, ${diaDe(t.completado.movil ?? t.completado.en) === t.completado.dia ? momentoCorto(t.completado.movil ?? t.completado.en) : enCorto(t.completado.dia)}`] : ['Previsto', estaAtrasado(t, s.hoy) ? <b className="mal">{cuando(t, s.hoy)}</b> : cuando(t, s.hoy)],
          ['Lugar', t.lugar || 'Sin lugar'], t.zona && ['Zona', t.zona], t.categoria && ['Categoría', t.categoria], t.aviso && ['Nº de aviso', t.aviso], (t.maximo || t.menor) && ['Tipo', [t.maximo && 'MÁXIMO', t.menor && 'Obra menor'].filter(Boolean).join(', ')], t.pedido && ['Pedido', PEDIDO[t.pedido]], plan && t.presupuesto && ['Presupuesto', PASO[t.presupuesto].nombre], t.certificado && ['Certificado', nombreMes(t.certificado)],
          ['Técnico', tecnicosDe(t) || <b className="mal">Sin asignar</b>], t.estado === 'noaplica' && ['Motivo', t.motivo], t.creado.por !== s.yo?.uid && !t.completado && ['Lo pidió', t.creado.nombre]]} />{t.completado && plan && !t.certificado && <button className="enlace" onClick={() => ponFecha(true)}>Corregir la fecha</button>}</Apt>
        {t.descripcion && <Apt i="doc" t="Qué hacer"><p className="que">{t.descripcion}</p></Apt>}
        {t.comprobaciones.length > 0 && <Apt i="ok" t="Comprobaciones" c="filas"><ul className="comp">{t.comprobaciones.map((c) => <li key={c.id}><span>{c.texto}</span>{(['bien', 'mal'] as const).map((v) => { const si = t.resultados[c.id]?.valor === v; return <button key={v} className={v} disabled={fijo} aria-pressed={si} aria-label={`${c.texto}: ${v}`} onClick={() => void opera('comprobar', t.id, { comprobacion: c.id, valor: si ? null : v })}><Ic n={v === 'bien' ? 'ok' : 'x'} /></button>; })}</li>)}</ul></Apt>}
        {t.campos.length > 0 && <Apt i="calor" t={t.campos.length > 1 ? 'Medidas' : 'Medida'}>{t.campos.map((c) => <Medida key={c.id} t={t} c={c} ok={fijo} escribe={(b) => ponBorr((x) => ({ ...x, [c.id]: b }))} />)}</Apt>}
        <Apt i="foto" t="Fotos"><div className="dos fotos">
          {fotos.map(([k, x], i) => <Foto key={k} t={t.id} archivo={x.archivo} n={i + 1} abre={() => ponVer(i)} />)}
          {trab && <button className="mete" onClick={() => ponCam(true)}><Ic n={fotos.length ? 'mas' : 'foto'} />Añadir</button>}
          {!fotos.length && (t.sinFoto || fijo ? <span className="cel">Sin foto</span> : <button className="op" onClick={() => ponSinFoto(true)}><Ic n="x" />Sin foto</button>)}</div>
          {t.sinFoto && <p className="que">{t.sinFoto}</p>}</Apt>
        {inc && <Material t={t} fijo={fijo && !corrige} />}{inc && <ParteTrabajo t={t} fijo={fijo && !corrige} />}
        <Conversacion t={t} />
        {inc && puedo('importes', s) && <button className="b2 euros" onClick={() => ponDinero(true)}><Ic n="euro" />Presupuesto e importes</button>}
        {plan && <div className="dos gestion"><button className="b2" onClick={() => ponEdita(true)}><Ic n="lapiz" />Editar</button><button className="b2" onClick={() => ponBaja(true)}><Ic n="borrar" />Dar de baja</button></div>}
      </>}
    </Hoja>
      {cam && <Camara t={t.titulo} cierra={() => ponCam(false)} hecha={async (x) => { if (await guardaFoto(t.id, x)) ponCam(false); }} />}
      {ver !== null && fotos[ver] && <Visor t={t} fotos={fotos} i={ver} pon={ponVer} cierra={() => ponVer(null)} />}
      {sinFoto && <Pregunta t="¿Por qué no hay foto?" motivo="Motivo" b="Guardar" haz={(m) => opera('sinFoto', t.id, { motivo: m })} cierra={() => ponSinFoto(false)} />}
      {estado && <Pregunta t={estado === 'material' ? '¿Qué material falta?' : '¿Por qué no aplica?'} motivo={estado === 'material' ? 'Material' : 'Motivo'} b="Guardar" haz={(m) => opera('estado', t.id, { estado, motivo: m, antes: t.estado })} cierra={() => ponEstado(null)} />}
      {baja && <Pregunta t="¿Dar de baja el trabajo?" texto="Deja de verse en las listas. Se puede recuperar." motivo="Motivo" b="Dar de baja" haz={async (m) => { if (await opera('baja', t.id, { motivo: m })) { di('Trabajo dado de baja', 'borrar', { nombre: 'Deshacer', haz: () => void opera('recuperar', t.id, {}) }); cierra(); } }} cierra={() => ponBaja(false)} />}
      {fecha && t.completado && <Formulario t="¿Qué día se resolvió?" b="Guardar" cierra={() => ponFecha(false)} campos={[{ k: 'dia', t: 'Fecha', tipo: 'fecha', v: t.completado.dia }]} haz={async (x) => (x.dia! > s.hoy ? 'No puede ser una fecha futura' : (await opera('resuelto', t.id, { dia: x.dia!, antes: t.completado!.dia })) ? '' : 'No se ha podido guardar')} />}
      {reabre && <Pregunta t="¿Reabrir el trabajo?" motivo="Motivo" b="Reabrir" haz={(m) => opera('reabrir', t.id, { motivo: m })} cierra={() => ponReabre(false)} />}
    </>
  );
}

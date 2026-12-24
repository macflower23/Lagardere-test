import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { leeNumero, numero } from '../../comun/dinero.ts';
import { diaDe, enCorto, horaDe, momentoCorto } from '../../comun/fechas.ts';
import { comentariosDe, estaAtrasado, falta, fotosDe, fueraDeLimite, type EstadoAMano } from '../../comun/operaciones.ts';
import { MODULO } from '../../comun/permisos.ts';
import type { CampoMedida, Movimiento } from '../../comun/tipos.ts';
import { db } from '../firebase.ts';
import { direccion, guardaFoto } from '../fotos.ts';
import { Ic } from '../iconos.tsx';
import { deshaz, di, nuevoId, opera, puedo, trabajo, useEstado, type Vista } from '../nucleo.ts';
import { Apt, Campo, cuando, Datos, Est, Hoja, Pregunta, Seg, situacion, tecnicosDe, Vacio } from '../piezas.tsx';
import { cierra } from '../ruta.ts';
import { Camara } from './Camara.tsx';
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
  const envia = async () => { if (v.trim() && (await opera('comentar', t.id, { comentario: nuevoId(), texto: v }))) pon(''); campo.current?.focus({ preventScroll: true }); };
  return (
    <Apt i="nota" t="Conversación">
      {l.map(([id, m]) => <div className="msg" key={id}><p><b>{m.por === s.yo?.uid ? 'Tú' : m.nombre}</b><span>{momentoCorto(m.movil ?? m.en)}</span></p><p>{m.texto}</p>
        {(m.por === s.yo?.uid || puedo('planificar', s)) && puedo('trabajar', s) && <button className="enlace" onClick={() => ponBorra(id)}>Borrar</button>}</div>)}
      {!l.length && <p className="nadie">Sin mensajes.</p>}
      {puedo('trabajar', s) && <form className="env" onSubmit={(e) => { e.preventDefault(); void envia(); }}><input ref={campo} aria-label="Mensaje" placeholder="Escribe un mensaje" autoComplete="off" maxLength={2000} value={v} onChange={(e) => pon(e.target.value)} /><button className="b1" aria-label="Enviar"><Ic n="env" /></button></form>}
      {borra && <Pregunta t="¿Borrar el mensaje?" texto="Dejará de verse. Queda anotado en el historial." b="Borrar" haz={() => opera('borrarComentario', t.id, { comentario: borra })} cierra={() => ponBorra('')} />}
    </Apt>
  );
}
function Historial({ t }: { t: Vista }) {
  const s = useEstado(), [l, pon] = useState<Movimiento[] | null | 'error'>(null);
  useEffect(() => {
    let vive = true;
    const q = query(collection(db, `aeropuertos/${s.ap}/historial`), where('trabajo', '==', t.id), where('modulo', '==', t.modulo), where('reservado', '==', false), orderBy('en', 'desc'));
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

export function Ficha({ id, camara = false }: { id: string; camara?: boolean }) {
  const s = useEstado(), t = trabajo(id, s), [hoja, ponHoja] = useState<'t' | 'h'>('t'), [cam, ponCam] = useState(camara), [sinFoto, ponSinFoto] = useState(false), [edita, ponEdita] = useState(false),
    [estado, ponEstado] = useState<EstadoAMano | null>(null), [baja, ponBaja] = useState(false), [reabre, ponReabre] = useState(false), [ver, ponVer] = useState<number | null>(null), [hecho, ponHecho] = useState(false), [borr, ponBorr] = useState<Record<string, Borrador>>({});
  if (!t) return <Hoja t="Trabajo" cierra={cierra}><Vacio i="buscar" t="No se encuentra">Puede que se haya dado de baja o que no esté en este móvil.</Vacio></Hoja>;
  const trab = puedo('trabajar', s), plan = puedo('planificar', s), ok = !t.abierto, fotos = fotosDe(t), fijo = ok || !trab;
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
          t.completado ? ['Completado', `${t.completado.nombre}, ${momentoCorto(t.completado.movil ?? t.completado.en)}`] : ['Previsto', estaAtrasado(t, s.hoy) ? <b className="mal">{cuando(t, s.hoy)}</b> : cuando(t, s.hoy)],
          ['Lugar', t.lugar || 'Sin lugar'], t.zona && ['Zona', t.zona], t.categoria && ['Categoría', t.categoria],
          ['Técnico', tecnicosDe(t) || <b className="mal">Sin asignar</b>], t.estado === 'noaplica' && ['Motivo', t.motivo], t.creado.por !== s.yo?.uid && !t.completado && ['Lo pidió', t.creado.nombre]]} /></Apt>
        {t.descripcion && <Apt i="doc" t="Qué hacer"><p className="que">{t.descripcion}</p></Apt>}
        {t.comprobaciones.length > 0 && <Apt i="ok" t="Comprobaciones" c="filas"><ul className="comp">{t.comprobaciones.map((c) => <li key={c.id}><span>{c.texto}</span>{(['bien', 'mal'] as const).map((v) => { const si = t.resultados[c.id]?.valor === v; return <button key={v} className={v} disabled={fijo} aria-pressed={si} aria-label={`${c.texto}: ${v}`} onClick={() => void opera('comprobar', t.id, { comprobacion: c.id, valor: si ? null : v })}><Ic n={v === 'bien' ? 'ok' : 'x'} /></button>; })}</li>)}</ul></Apt>}
        {t.campos.length > 0 && <Apt i="calor" t={t.campos.length > 1 ? 'Medidas' : 'Medida'}>{t.campos.map((c) => <Medida key={c.id} t={t} c={c} ok={fijo} escribe={(b) => ponBorr((x) => ({ ...x, [c.id]: b }))} />)}</Apt>}
        <Apt i="foto" t="Fotos"><div className="dos fotos">
          {fotos.map(([k, x], i) => <Foto key={k} t={t.id} archivo={x.archivo} n={i + 1} abre={() => ponVer(i)} />)}
          {trab && <button className="mete" onClick={() => ponCam(true)}><Ic n={fotos.length ? 'mas' : 'foto'} />Añadir</button>}
          {!fotos.length && (t.sinFoto || fijo ? <span className="cel">Sin foto</span> : <button className="op" onClick={() => ponSinFoto(true)}><Ic n="x" />Sin foto</button>)}</div>
          {t.sinFoto && <p className="que">{t.sinFoto}</p>}</Apt>
        <Conversacion t={t} />
        {plan && <div className="dos gestion"><button className="b2" onClick={() => ponEdita(true)}><Ic n="lapiz" />Editar</button><button className="b2" onClick={() => ponBaja(true)}><Ic n="borrar" />Dar de baja</button></div>}
      </>}
    </Hoja>
      {cam && <Camara t={t.titulo} cierra={() => ponCam(false)} hecha={async (x) => { if (await guardaFoto(t.id, x)) ponCam(false); }} />}
      {ver !== null && fotos[ver] && <Visor t={t} fotos={fotos} i={ver} pon={ponVer} cierra={() => ponVer(null)} />}
      {sinFoto && <Pregunta t="¿Por qué no hay foto?" motivo="Motivo" b="Guardar" haz={(m) => opera('sinFoto', t.id, { motivo: m })} cierra={() => ponSinFoto(false)} />}
      {estado && <Pregunta t={estado === 'material' ? '¿Qué material falta?' : '¿Por qué no aplica?'} motivo={estado === 'material' ? 'Material' : 'Motivo'} b="Guardar" haz={(m) => opera('estado', t.id, { estado, motivo: m, antes: t.estado })} cierra={() => ponEstado(null)} />}
      {baja && <Pregunta t="¿Dar de baja el trabajo?" texto="Deja de verse en las listas. Se puede recuperar." motivo="Motivo" b="Dar de baja" haz={async (m) => { if (await opera('baja', t.id, { motivo: m })) { di('Trabajo dado de baja', 'borrar', { nombre: 'Deshacer', haz: () => void opera('recuperar', t.id, {}) }); cierra(); } }} cierra={() => ponBaja(false)} />}
      {reabre && <Pregunta t="¿Reabrir el trabajo?" motivo="Motivo" b="Reabrir" haz={(m) => opera('reabrir', t.id, { motivo: m })} cierra={() => ponReabre(false)} />}
    </>
  );
}

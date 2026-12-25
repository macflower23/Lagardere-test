// Configuración › Personas: quién entra en este aeropuerto, con qué perfil y qué puede hacer. Aquí se da acceso a quien lo pide.
import { useCallback, useEffect, useRef, useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { MODULO, MODULOS, PERFIL, PERFILES, PERMISO, PERMISOS, revisaMiembro, SENSIBLES, type Miembro, type Perfil } from '../../../comun/permisos.ts';
import { FalloApi } from '../../api.ts';
import { Ic } from '../../iconos.tsx';
import { di, pideSeguro, useEstado } from '../../nucleo.ts';
import { Apt, Ava, Busca, Campo, capaCierra, Casilla, cuantos, Datos, enPuestos, Et, Hoja, Hueco, llano, NoCoincide, Nota, PasoL, Pregunta, Puestos, Seg, Total, useRecuerdo, Vacio, VentanaFiltros, type FiltroF, type Filtros } from '../../piezas.tsx';
import { Qr } from '../entrada/Qr.tsx';
import { usaCrear } from '../marco/Crear.tsx';
import { junta } from './Cuenta.tsx';

interface P extends Miembro { uid: string; correo: string; acceso: 'pin' | 'correo'; segundo: boolean }
/** Un correo largo, donde no cabe, se parte por la arroba. */
const parte = (c: string) => { const [a, b] = c.split('@'); return b ? <>{a}<wbr />@{b}</> : c; };
interface Solicitud { id: string; nombre: string; correo: string; en: string }
type Ed = Partial<P> & Miembro & { solicitud?: string };
interface Inv { codigo: string; nombre: string; alta?: boolean }
const nueva = (perfil: Perfil = 'tecnico'): Ed => ({ nombre: '', perfil, activo: true, modulos: [], permisos: [...PERFIL[perfil].permisos] });
/** El nombre del perfil, corto: cabe en una etiqueta. */
const corto = (k: Perfil) => (k === 'jefe' ? 'Jefe' : PERFIL[k].nombre);
/** En el orden de siempre, no en el que se marcaron. */
const enOrden = <T extends string>(todos: readonly T[], l: T[]) => todos.filter((k) => l.includes(k));

/** Lo que se manda a quien entra por primera vez o ha olvidado con qué entraba. */
function Invitacion({ codigo, nombre, alta, cierra }: Inv & { cierra: () => void }) {
  const url = `${location.origin}/#/invitacion/${codigo}`, comparte = !!navigator.share;
  const copia = () => navigator.clipboard.writeText(url).then(() => di('Invitación copiada', 'copiar'), () => di('No se ha podido copiar', 'alerta'));
  return (
    <Hoja t="Invitación" sub={nombre} c="auto" cierra={cierra} pie={<><button type="button" className={comparte ? 'b2' : 'b1'} onClick={() => void copia()}><Ic n="copiar" />Copiar enlace</button>{comparte && <button type="button" className="b1" onClick={() => void navigator.share({ title: 'Saidres', text: `Acceso a Saidres para ${nombre}`, url }).catch(() => {})}><Ic n="env" />Enviar</button>}</>}>
      <div className="invi"><p>{alta && 'Ya está de alta. '}Que la abra <b>en su aparato</b>: con la cámara o con el enlace.</p><Qr t={url} que={`Invitación para ${nombre}`} /></div>
      <Nota i="info">Vale una sola vez y caduca en 7 días. Quien la abra entra con esta cuenta: dásela solo a <b>{nombre}</b>.</Nota></Hoja>
  );
}
/** Lo de uno mismo se mira, no se cambia. */
function Yo({ p, cierra }: { p: P; cierra: () => void }) {
  return (
    <Hoja t={p.nombre} sub="Eres tú" c="auto" cierra={cierra}><Nota i="info">Tus permisos los tiene que cambiar otra persona.</Nota>
      <Datos l={[['Entra con', p.acceso === 'pin' ? 'PIN' : p.correo], ['Perfil', PERFIL[p.perfil].nombre], ['Módulos', junta(enOrden(MODULOS, p.modulos).map((k) => MODULO[k].nombre)) || 'Ninguno']]} />
      <Apt i="llave" t="Qué puedes hacer" c="suelto"><ul className="panel pasos">{PERMISOS.map((k) => { const si = p.permisos.includes(k); return <PasoL key={k} ok={si} i={si ? 'ok' : 'menos'} t={PERMISO[k]} s={si ? undefined : 'No'} />; })}</ul></Apt></Hoja>
  );
}
type Mal = Partial<Record<'nombre' | 'correo' | 'permisos' | 'todo', string>>;
/** A qué campo toca lo que dice el servidor. */
const deQuien = (t: string): Mal => (/importes/.test(t) ? { permisos: t } : /correo/i.test(t) ? { correo: t } : /nombre/i.test(t) ? { nombre: t } : { todo: t });
function Editor({ p, cierra, fin }: { p: Ed; cierra: () => void; fin: (inv?: Inv) => void }) {
  const s = useEstado(), mods = s.aeropuertos[s.ap]?.modulos ?? [], [ini] = useState<Ed>(() => (p.uid ? p : { ...p, modulos: [...mods] })), [d, ponD] = useState(ini), [mal, ponMal] = useState<Mal>({}), [va, ponVa] = useState(false), [baja, ponBaja] = useState(false), caja = useRef<HTMLDivElement>(null);
  const pon = (x: Partial<Ed>) => { ponMal({}); ponD({ ...d, ...x }); }, firma = (x: Ed) => JSON.stringify([x.nombre.trim(), x.correo ?? '', x.perfil, enOrden(MODULOS, x.modulos), enOrden(PERMISOS, x.permisos)]), alterna = <T,>(l: T[], k: T, on: boolean) => (on ? [...l, k] : l.filter((x) => x !== k));
  useEffect(() => { const x = caja.current?.querySelector<HTMLElement>('[aria-invalid=true],[role=alert]'); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); }, [mal]);
  const haz = async (f: () => Promise<void>) => { if (va) return; ponVa(true); ponMal({}); try { await f(); } catch (e) { if ((e as FalloApi).motivo !== 'cancelado') ponMal(deQuien((e as Error).message)); } finally { ponVa(false); } };
  const guarda = () => {
    const m: Miembro = { nombre: d.nombre.trim(), perfil: d.perfil, activo: true, modulos: enOrden(MODULOS, d.modulos), permisos: enOrden(PERMISOS, d.permisos) }, correo = (d.correo ?? '').trim(), no = revisaMiembro(m);
    if (no) return ponMal(deQuien(no));
    if (!p.uid && !correo && d.perfil !== 'tecnico') return ponMal({ correo: 'La oficina entra con correo: escríbelo' });
    if (!p.uid && correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return ponMal({ correo: 'El correo no es válido' });
    void haz(async () => {
      const r = await pideSeguro<{ uid: string; invitacion?: string }>('persona/guardar', { ap: s.ap, uid: p.uid, solicitud: p.solicitud, correo, miembro: m });
      if (!r.invitacion) di(p.uid ? (p.activo ? 'Permisos guardados' : 'Vuelve a tener acceso') : 'Persona dada de alta');
      fin(r.invitacion ? { codigo: r.invitacion, nombre: m.nombre, alta: true } : undefined);
    });
  };
  return (
    <><Hoja t={p.uid ? p.nombre : 'Nueva persona'} sub={p.uid && !p.activo ? 'Sin acceso' : `En ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`} cierra={cierra} sucia={firma(d) !== firma(ini)}
      pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={va} aria-busy={va} onClick={guarda}>{p.uid ? (p.activo ? 'Guardar' : 'Volver a dar acceso') : 'Dar de alta'}</button></>}>
      <div className="form" ref={caja}>
        {mal.todo && <p className="nota i c p-rojo" role="alert" tabIndex={-1}><Ic n="alerta" />{mal.todo}</p>}
        <Campo t="Nombre y apellidos *" mal={mal.nombre}>{(id) => <input id={id} value={d.nombre} maxLength={60} autoComplete="off" aria-invalid={!!mal.nombre} onChange={(e) => pon({ nombre: e.target.value })} />}</Campo>
        <div><span className="rot">Perfil</span><Seg<Perfil> nombre="Perfil" c="solo" v={d.perfil} pon={(k) => pon({ perfil: k, permisos: [...PERFIL[k].permisos] })} ops={PERFILES.map((k) => [k, corto(k)] as const)} /></div>
        {p.uid ? <Datos l={[['Entra con', p.acceso === 'pin' ? 'PIN en su móvil' : p.correo]]} />
          : <Campo t={d.perfil === 'tecnico' ? 'Correo' : 'Correo *'} mal={mal.correo} ayuda={d.perfil === 'tecnico' ? 'Déjalo vacío y entrará con PIN en su móvil' : 'Con este correo entrará'}>{(id) => <input id={id} type="email" value={d.correo ?? ''} maxLength={120} autoComplete="off" aria-invalid={!!mal.correo} onChange={(e) => pon({ correo: e.target.value })} />}</Campo>}
        <Apt i="capas" t="Qué ve" c="suelto"><div className="filas">{mods.map((k) => <Casilla key={k} t={MODULO[k].nombre} on={d.modulos.includes(k)} pon={(on) => pon({ modulos: alterna(d.modulos, k, on) })} />)}</div></Apt>
        <Apt i="llave" t="Qué puede hacer" c="suelto">{mal.permisos && <p className="nota i c p-rojo" role="alert" tabIndex={-1}><Ic n="alerta" />{mal.permisos}</p>}
          <div className="filas">{PERMISOS.map((k) => <Casilla key={k} t={PERMISO[k]} {...(SENSIBLES.includes(k) && { s: 'Pide el código de 6 cifras' })} on={d.permisos.includes(k)} pon={(on) => pon({ permisos: alterna(d.permisos, k, on) })} />)}</div></Apt>
        {p.uid && p.activo && <Apt i="candado" t="Su acceso" c="suelto"><div className="dos">
          <button type="button" className="b2" disabled={va} onClick={() => void haz(async () => fin({ codigo: (await pideSeguro<{ invitacion: string }>('persona/invitar', { ap: s.ap, uid: p.uid })).invitacion, nombre: p.nombre }))}><Ic n="movil" />Otra invitación</button>
          <button type="button" className="b2" disabled={va} onClick={() => ponBaja(true)}><Ic n="x" />Quitar acceso</button></div></Apt>}
      </div></Hoja>
      {baja && <Pregunta t={`¿Quitar el acceso a ${p.nombre}?`} texto="Deja de entrar al momento. Lo que hizo se conserva." b="Quitar" haz={() => void haz(async () => { await pideSeguro('persona/baja', { ap: s.ap, uid: p.uid }); di('Acceso quitado', 'candado'); fin(); })} cierra={() => ponBaja(false)} />}</>
  );
}

type Celda = '' | 'oficina' | 'tecnico' | 'piden';
const VER: { q: string; celda: Celda; f: Filtros } = { q: '', celda: '', f: {} };
export function Personas() {
  const s = useEstado(), nombreAp = s.aeropuertos[s.ap]?.nombre ?? s.ap, mods = s.aeropuertos[s.ap]?.modulos ?? [], [l, pon] = useState<{ personas: P[]; solicitudes: Solicitud[] } | null>(null), [mal, ponMal] = useState<FalloApi | null>(null), [v, ponV] = useRecuerdo('personas', VER);
  const [ed, ponEd] = useState<Ed | null>(null), [inv, ponInv] = useState<Inv | null>(null), [fuera, ponFuera] = useState<Solicitud | null>(null), [filtros, ponFiltros] = useState(false);
  const carga = useCallback(() => { ponMal(null); pideSeguro<{ personas: P[]; solicitudes: Solicitud[] }>('persona/lista', { ap: s.ap }).then(pon, ponMal); }, [s.ap]);
  useEffect(carga, [carga]);
  // Al volver la conexión, sola.
  useEffect(() => { if (s.enLinea && !l && mal && mal.motivo !== 'cancelado') carga(); }, [s.enLinea]);
  usaCrear(l ? [{ i: 'persona', t: 'Nueva persona', s: 'Con correo o con PIN', haz: () => ponEd(nueva()) }] : []);
  if (mal && !l) return <Vacio i={s.enLinea ? 'candado' : 'sinred'} t={s.enLinea ? 'No se puede enseñar la lista' : 'Sin conexión'} b="Reintentar" haz={carga} mal={s.enLinea && mal.motivo !== 'cancelado'}>{mal.motivo === 'cancelado' ? 'Para ver las personas hace falta confirmar con el código de 6 cifras.' : mal.message}</Vacio>;
  if (!l) return <Hueco altos={[48, 86, 68, 76, 76, 76, 76]} />;
  const campos: FiltroF[] = [{ k: 'perfil', t: 'Perfil', ops: [['', 'Todos'], ...PERFILES.map((k) => [k, corto(k)] as const)] }, { k: 'modulo', t: 'Módulo', ops: [['', 'Todos'], ...mods.map((k) => [k, MODULO[k].nombre] as const)] }, { k: 'acceso', t: 'Acceso', ops: [['', 'Todas'], ['si', 'Con acceso'], ['no', 'Sin acceso']] }];
  const suena = (...x: string[]) => llano(x.join(' ')).includes(llano(v.q.trim())), clase = (p: P) => (p.perfil === 'tecnico' ? 'tecnico' : 'oficina');
  const filtra = (f: Filtros) => l.personas.filter((p) => (!f.perfil || p.perfil === f.perfil) && (!f.modulo || p.modulos.includes(f.modulo as never)) && (!f.acceso || p.activo === (f.acceso === 'si')) && (!v.celda || clase(p) === v.celda) && suena(p.nombre, p.correo, PERFIL[p.perfil].nombre)).sort((a, b) => Number(b.uid === s.yo?.uid) - Number(a.uid === s.yo?.uid) || a.nombre.localeCompare(b.nombre, 'es'));
  const n = cuantos(campos, v.f), V = filtra(v.f), P1 = n || (v.celda && v.celda !== 'piden') ? [] : l.solicitudes.filter((x) => suena(x.nombre, x.correo)), hay = l.personas.filter((p) => p.activo), limpia = () => ponV(VER);
  const grupo = (t: string, G: P[]) => G.length > 0 && <><h2 className="tit">{t}</h2><div className="lista">{G.map((p) => { const yo = p.uid === s.yo?.uid; return (
    <button type="button" key={p.uid} data-k={p.uid} className={`per${p.activo ? '' : ' fuera'}`} onClick={() => ponEd(p)}><Ava n={p.nombre} c={yo ? 'yo' : ''} /><span className="una"><b className="dosl">{p.nombre}</b><small className="una">{yo && 'Eres tú · '}{p.acceso === 'pin' ? 'Entra con PIN' : parte(p.correo)}</small></span>
      <Et c={p.perfil === 'tecnico' ? 'quien' : 'az'}>{corto(p.perfil)}</Et><span className="mods">{enOrden(MODULOS, p.modulos).map((k) => <Et key={k} c="gr">{MODULO[k].nombre}</Et>)}</span><Ic n="der" /></button>); })}</div></>;
  return (
    <><Nota i="info">Quién entra en <b>{nombreAp}</b>, con qué <b>perfil</b> y en qué módulos trabaja. Aquí das acceso a quien lo pide.</Nota>
      {mal && <Nota i="alerta" k="ambar">La lista puede no estar al día: {mal.message}</Nota>}
      <Total<Exclude<Celda, ''>> n={hay.length} t="Personas" m={3} on={(k) => k === v.celda} pon={(k) => ponV({ ...v, celda: k === v.celda ? '' : k })} limpia={limpia}
        grupos={[{ l: [{ k: 'oficina', n: hay.filter((p) => clase(p) === 'oficina').length, t: 'Oficina' }, { k: 'tecnico', n: hay.filter((p) => clase(p) === 'tecnico').length, t: 'Técnicos' }, { k: 'piden', n: l.solicitudes.length, t: 'Solicitudes', c: 'ambar' }] }]} />
      <Busca v={v.q} pon={(q) => ponV({ ...v, q })} que="Buscar persona…" n={n} filtros={() => ponFiltros(true)} />
      <Puestos l={enPuestos(campos, v.f, (f) => ponV({ ...v, f }))} todo={() => ponV({ ...v, f: {} })} />
      {P1.length > 0 && <><h2 className="tit">Piden acceso</h2><div className="lista">{P1.map((x) => <article className="per sol" key={x.id} data-k={x.id}><Ava n={x.nombre} /><div className="una"><b className="dosl">{x.nombre}</b><small className="una">{parte(x.correo)} · {momentoCorto(x.en)}</small></div>
        <div className="bts"><button type="button" className="b1" onClick={() => ponEd({ ...nueva('oficina'), solicitud: x.id, nombre: x.nombre, correo: x.correo })}>Dar acceso</button><button type="button" className="b2" onClick={() => ponFuera(x)}>Descartar</button></div></article>)}</div></>}
      {grupo('Con acceso', V.filter((p) => p.activo))}{grupo('Sin acceso', V.filter((p) => !p.activo))}
      {!V.length && !P1.length && (v.celda === 'piden' && !v.q && !n ? <Vacio i="ok" t="Nadie pide acceso">Cuando alguien lo pida desde la entrada, saldrá aquí.</Vacio> : <NoCoincide quita={limpia} />)}
      {ed && (ed.uid && ed.uid === s.yo?.uid ? <Yo p={ed as P} cierra={() => ponEd(null)} /> : <Editor key={ed.uid ?? ed.solicitud ?? 'nueva'} p={ed} cierra={() => ponEd(null)} fin={(i) => { ponEd(null); if (i) ponInv(i); carga(); }} />)}
      {inv && <Invitacion {...inv} cierra={() => ponInv(null)} />}
      {filtros && <VentanaFiltros campos={campos} v={v.f} pon={(f) => ponV({ ...v, f, ...(v.celda === 'piden' && { celda: '' }) })} cuenta={(f) => filtra(f).length} cierra={() => ponFiltros(false)} />}
      {fuera && <Pregunta t={`¿Descartar la solicitud de ${fuera.nombre}?`} texto="Si la necesita, puede volver a pedirla." b="Descartar" haz={() => void pideSeguro('solicitud/descartar', { ap: s.ap, id: fuera.id }).then(carga, (e: Error) => di(e.message, 'alerta'))} cierra={() => ponFuera(null)} />}</>
  );
}

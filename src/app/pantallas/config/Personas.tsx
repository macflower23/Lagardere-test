// Configuración › Personas: quién entra en este aeropuerto, con qué perfil y qué puede hacer. Aquí se da acceso a quien lo pide.
import { useEffect, useRef, useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { MODULO, MODULOS, PERFIL, PERFILES, PERMISO, PERMISOS, revisaMiembro, SENSIBLES, type Miembro, type Modulo, type Perfil, type Permiso } from '../../../comun/permisos.ts';
import { pide, type FalloApi } from '../../api.ts';
import { Ic } from '../../iconos.tsx';
import { di, pideSeguro, recuerdaClave, useEstado } from '../../nucleo.ts';
import { Apt, Ava, Busca, Campo, capaCierra, Casilla, cuantos, Datos, enPuestos, Et, Franja, Hoja, Hueco, llano, NoCoincide, Nota, PasoL, Pregunta, Puestos, Seg, Total, Trozos, useRecuerdo, Vacio, VentanaFiltros, type FiltroF, type Filtros } from '../../piezas.tsx';
import { usePiden } from '../comun.tsx';
import { Qr } from '../entrada/Qr.tsx';
import { usaCrear } from '../marco/Crear.tsx';
import { junta } from './Cuenta.tsx';

interface P extends Miembro { uid: string; correo: string; acceso: 'pin' | 'correo'; segundo: boolean }
/** Un correo largo, donde no cabe, se parte por la arroba. */
const parte = (c: string) => { const [a, b] = c.split('@'); return b ? <>{a}<wbr />@{b}</> : c; };
/** Con correo, pide la oficina; con `codigo`, un técnico desde su móvil, y es el número que está viendo. */
interface Solicitud { id: string; nombre: string; en: string; correo?: string; confirmado?: boolean; dentro?: boolean; codigo?: string }
/** Técnico con PIN que ya entra en otro aeropuerto, y no en este. */
interface DeOtro { uid: string; nombre: string; ap: string }
type Ed = Partial<P> & Miembro & { solicitud?: Solicitud };
/** A quien se da de alta sin que lo haya pedido le falta un paso suyo. */
interface Alta { nombre: string; correo: string; falta: 'correo' | 'movil'; mandado?: boolean }
const nueva = (perfil: Perfil = 'tecnico'): Ed => ({ nombre: '', perfil, activo: true, modulos: [], permisos: [...PERFIL[perfil].permisos] });
/** El nombre del perfil, corto: cabe en una etiqueta. */
const corto = (k: Perfil) => (k === 'jefe' ? 'Jefe' : PERFIL[k].nombre);
/** En el orden de siempre, no en el que se marcaron. */
const enOrden = <T extends string>(todos: readonly T[], l: T[]) => todos.filter((k) => l.includes(k));

/** El dinero sale todo de las incidencias: donde no las hay, esos permisos no harían nada y no se ofrecen. Los que alguien ya tenga se quedan como están. */
const DINERO: readonly Permiso[] = ['importes', 'aprobar', 'emitir', 'reabrir'];
const permisosDe = (mods: readonly Modulo[]) => PERMISOS.filter((k) => mods.includes('incidencias') || !DINERO.includes(k));

const diClave = (ha: boolean) => (ha ? di('Le llega un correo para poner su contraseña', 'correo') : di('No ha salido el correo. Que lo pida en la entrada, en «¿Olvidaste la contraseña?»', 'alerta'));
/** Lo que falta para que entre quien se da de alta sin haberlo pedido. El código lleva a la entrada, la misma para todos. */
function YaDeAlta({ nombre, correo, falta, mandado, cierra }: Alta & { cierra: () => void }) {
  return (
    <Hoja t="Ya está de alta" sub={nombre} c="auto" cierra={cierra} pie={<button type="button" className="b1" onClick={() => capaCierra()}>Entendido</button>}>
      {falta === 'correo' ? <div className="invi"><p>{mandado ? <>Le hemos mandado un correo a <b>{parte(correo)}</b> para que ponga su contraseña. Si no le llega, puede pedir otro</> : <>No ha salido el correo para que <b>{parte(correo)}</b> ponga su contraseña. Que lo pida</>} en la entrada, en «¿Olvidaste la contraseña?».</p></div>
        : <div className="invi"><p>Falta <b>su móvil</b>: que abra la app con él, toque «Acceso de técnicos» y ponga su nombre y un PIN. Te saldrá aquí para aprobarlo.</p><Qr t={`${location.origin}/`} que="Dirección de la app" /></div>}</Hoja>
  );
}
/** Lo de uno mismo se mira, no se cambia. */
function Yo({ p, cierra }: { p: P; cierra: () => void }) {
  const s = useEstado();
  return (
    <Hoja t={p.nombre} sub="Eres tú" c="auto" cierra={cierra}><Nota i="info">Tus permisos los tiene que cambiar otra persona.</Nota>
      <Datos l={[['Entra con', p.acceso === 'pin' ? 'PIN' : p.correo], ['Perfil', PERFIL[p.perfil].nombre], ['Módulos', junta(enOrden(MODULOS, p.modulos).map((k) => MODULO[k].nombre)) || 'Ninguno']]} />
      <Apt i="llave" t="Qué puedes hacer" c="suelto"><ul className="panel pasos">{permisosDe(s.aeropuertos[s.ap]?.modulos ?? []).map((k) => { const si = p.permisos.includes(k); return <PasoL key={k} ok={si} i={si ? 'ok' : 'menos'} t={PERMISO[k]} s={si ? undefined : 'No'} />; })}</ul></Apt></Hoja>
  );
}
type Mal = Partial<Record<'nombre' | 'correo' | 'permisos' | 'todo', string>>;
/** A qué campo toca lo que dice el servidor. */
const deQuien = (t: string): Mal => (/importes/.test(t) ? { permisos: t } : /correo/i.test(t) ? { correo: t } : /nombre/i.test(t) ? { nombre: t } : { todo: t });
/** `gente`: quienes ya entran con PIN, por si quien pide es uno de ellos con otro móvil o con el PIN olvidado. `otros`: los que entran en otro aeropuerto. */
function Editor({ p, gente, otros, cierra, fin }: { p: Ed; gente: P[]; otros: DeOtro[]; cierra: () => void; fin: (a?: Alta) => void }) {
  const sol = p.solicitud, [quien, ponQuien] = useState(() => (sol?.codigo && [...gente, ...otros].find((x) => llano(x.nombre) === llano(sol.nombre))?.uid) || ''), [tambien, ponTambien] = useState(false), [fiarse, ponFiarse] = useState(false), fuera = otros.find((x) => x.uid === quien), soloMovil = !!quien && !(fuera && tambien);
  const s = useEstado(), mods = s.aeropuertos[s.ap]?.modulos ?? [], ofrece = permisosDe(mods), [ini] = useState<Ed>(() => (p.uid ? p : { ...p, modulos: [...mods] })), [d, ponD] = useState(ini), [mal, ponMal] = useState<Mal>({}), [va, ponVa] = useState(false), [baja, ponBaja] = useState(false), caja = useRef<HTMLDivElement>(null);
  const pon = (x: Partial<Ed>) => { ponMal({}); ponD({ ...d, ...x }); }, firma = (x: Ed) => JSON.stringify([x.nombre.trim(), x.correo ?? '', x.perfil, enOrden(MODULOS, x.modulos), enOrden(PERMISOS, x.permisos)]), alterna = <T,>(l: T[], k: T, on: boolean) => (on ? [...l, k] : l.filter((x) => x !== k));
  useEffect(() => { const x = caja.current?.querySelector<HTMLElement>('[aria-invalid=true],[role=alert]'); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); }, [mal]);
  const haz = async (f: () => Promise<void>) => { if (va) return; ponVa(true); ponMal({}); try { await f(); } catch (e) { if ((e as FalloApi).motivo !== 'cancelado') ponMal(deQuien((e as Error).message)); } finally { ponVa(false); } };
  const guarda = (aSabiendas = false) => {
    if (sol && soloMovil) return void haz(async () => { await pideSeguro('persona/movil', { ap: fuera?.ap ?? s.ap, uid: quien, solicitud: sol.id, codigo: sol.codigo }); di('Móvil autorizado', 'movil'); fin(); });
    const m: Miembro = { nombre: d.nombre.trim(), perfil: d.perfil, activo: true, modulos: enOrden(MODULOS, d.modulos), permisos: enOrden(PERMISOS, d.permisos) }, correo = (d.correo ?? '').trim(), no = revisaMiembro(m);
    if (no) return ponMal(deQuien(no));
    if (!p.uid && !correo && d.perfil !== 'tecnico') return ponMal({ correo: 'La oficina entra con correo: escríbelo' });
    if (!p.uid && correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return ponMal({ correo: 'El correo no es válido' });
    if (sol?.confirmado === false && !aSabiendas) return ponFiarse(true);
    void haz(async () => {
      const r = await pideSeguro<{ uid: string; falta?: Alta['falta'] }>('persona/guardar', { ap: s.ap, uid: p.uid ?? (quien || undefined), solicitud: sol?.id, codigo: sol?.codigo, correo, miembro: m, ...(aSabiendas && { aSabiendas }) });
      const mandado = r.falta === 'correo' && await recuerdaClave(correo);
      if (!r.falta) di(p.uid ? (p.activo ? 'Permisos guardados' : 'Vuelve a tener acceso') : 'Ya tiene acceso');
      fin(r.falta && { nombre: m.nombre, correo, falta: r.falta, mandado });
    });
  };
  return (
    <><Hoja t={p.uid ? p.nombre : sol ? 'Dar acceso' : 'Nueva persona'} sub={p.uid && !p.activo ? 'Sin acceso' : `En ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`} cierra={cierra} sucia={firma(d) !== firma(ini)}
      pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={va} aria-busy={va} onClick={() => guarda()}>{p.uid ? (p.activo ? 'Guardar' : 'Volver a dar acceso') : soloMovil ? 'Autorizar su móvil' : sol ? 'Dar acceso' : 'Dar de alta'}</button></>}>
      <div className="form" ref={caja}>
        {mal.todo && <p className="nota i c p-rojo" role="alert" tabIndex={-1}><Ic n="alerta" />{mal.todo}</p>}
        {sol?.codigo && <Nota i="movil" k="ambar">Comprueba con <b>{sol.nombre}</b> que en su móvil sale el número <b>{sol.codigo}</b>. Si no coincide, no le des acceso.</Nota>}
        {sol?.codigo && gente.length + otros.length > 0 && <Campo t="Quién es" ayuda={fuera ? `Ya entra en ${s.aeropuertos[fuera.ap]?.nombre ?? fuera.ap}. Usará este móvil con el PIN que acaba de elegir.` : quien ? 'Entrará desde ese móvil con el PIN que acaba de elegir. Sus permisos no cambian.' : 'Si ya entraba y ha cambiado de móvil o de PIN, elige su nombre.'}>{(id) => <select id={id} value={quien} onChange={(e) => ponQuien(e.target.value)}><option value="">Una persona nueva</option>{gente.map((x) => <option key={x.uid} value={x.uid}>{x.nombre}</option>)}{[...new Set(otros.map((x) => x.ap))].map((a) => <optgroup key={a} label={`Ya entran en ${s.aeropuertos[a]?.nombre ?? a}`}>{otros.filter((x) => x.ap === a).map((x) => <option key={x.uid} value={x.uid}>{x.nombre}</option>)}</optgroup>)}</select>}</Campo>}
        {fuera && <Casilla t={`Que entre también en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`} on={tambien} pon={ponTambien} />}
        {!soloMovil && <>{!quien && <Campo t="Nombre y apellidos *" mal={mal.nombre}>{(id) => <input id={id} value={d.nombre} maxLength={60} autoComplete="off" aria-invalid={!!mal.nombre} onChange={(e) => pon({ nombre: e.target.value })} />}</Campo>}
        <div><span className="rot">Perfil</span><Seg<Perfil> nombre="Perfil" c="solo" v={d.perfil} pon={(k) => pon({ perfil: k, permisos: PERFIL[k].permisos.filter((x) => ofrece.includes(x) || p.permisos.includes(x)) })} ops={PERFILES.map((k) => [k, corto(k)] as const)} /></div>
        {p.uid || sol?.codigo ? <Datos l={[['Entra con', p.correo || 'PIN en su móvil']]} />
          : <Campo t={d.perfil === 'tecnico' ? 'Correo' : 'Correo *'} mal={mal.correo} ayuda={sol ? 'Entrará con este correo' : d.perfil === 'tecnico' ? 'Déjalo vacío y entrará con PIN en su móvil' : 'Con este correo entrará'}>{(id) => <input id={id} type="email" value={d.correo ?? ''} maxLength={120} autoComplete="off" readOnly={!!sol} aria-invalid={!!mal.correo} onChange={(e) => pon({ correo: e.target.value })} />}</Campo>}
        <Apt i="capas" t="Qué ve" c="suelto"><div className="filas">{mods.map((k) => <Casilla key={k} t={MODULO[k].nombre} on={d.modulos.includes(k)} pon={(on) => pon({ modulos: alterna(d.modulos, k, on) })} />)}</div></Apt>
        <Apt i="llave" t="Qué puede hacer" c="suelto">{mal.permisos && <p className="nota i c p-rojo" role="alert" tabIndex={-1}><Ic n="alerta" />{mal.permisos}</p>}
          <div className="filas">{ofrece.map((k) => <Casilla key={k} t={PERMISO[k]} {...(SENSIBLES.includes(k) && { s: 'Pide el código de 6 cifras' })} on={d.permisos.includes(k)} pon={(on) => pon({ permisos: alterna(d.permisos, k, on) })} />)}</div></Apt>
        {p.uid && p.activo && <Apt i="candado" t="Su acceso" c="suelto">{p.acceso === 'pin' && <Nota i="info">¿Móvil nuevo o PIN olvidado? Que lo pida en la entrada, en «Acceso de técnicos». Te saldrá aquí para aprobarlo.</Nota>}
          <div className={p.acceso === 'pin' ? '' : 'dos'}>{p.acceso === 'correo' && <button type="button" className="b2" disabled={va} onClick={() => void haz(async () => { diClave(await recuerdaClave(p.correo!)); })}><Ic n="correo" />Cambiar contraseña</button>}
          <button type="button" className="b2" disabled={va} onClick={() => ponBaja(true)}><Ic n="x" />Quitar acceso</button></div></Apt>}</>}
      </div></Hoja>
      {fiarse && <Pregunta t="¿Dar acceso sin confirmar el correo?" texto={`${p.nombre} todavía no ha confirmado que ${p.correo} sea suyo. Dale acceso solo si sabes que lo ha pedido.`} b="Dar acceso" haz={() => { ponFiarse(false); guarda(true); }} cierra={() => ponFiarse(false)} />}
      {baja && <Pregunta t={`¿Quitar el acceso a ${p.nombre}?`} texto="Deja de entrar al momento. Lo que hizo se conserva." b="Quitar" haz={() => void haz(async () => { await pideSeguro('persona/baja', { ap: s.ap, uid: p.uid }); di('Acceso quitado', 'candado'); fin(); })} cierra={() => ponBaja(false)} />}</>
  );
}

type Celda = '' | 'oficina' | 'tecnico' | 'piden';
const VER: { q: string; celda: Celda; f: Filtros } = { q: '', celda: '', f: {} };
const CAMBIOS = 'Hay cambios en las solicitudes';
interface Lista { personas: P[]; solicitudes: Solicitud[]; otros: DeOtro[] }
export function Personas() {
  const s = useEstado(), nombreAp = s.aeropuertos[s.ap]?.nombre ?? s.ap, mods = s.aeropuertos[s.ap]?.modulos ?? [], [l, pon] = useState<Lista | null>(null), [mal, ponMal] = useState<FalloApi | null>(null), [v, ponV] = useRecuerdo('personas', VER);
  const [ed, ponEd] = useState<Ed | null>(null), [alta, ponAlta] = useState<Alta | null>(null), [fuera, ponFuera] = useState<Solicitud | null>(null), [filtros, ponFiltros] = useState(false);
  // Ha llegado algo, pero para verlo hay que confirmar otra vez con el código.
  const sinVer = mal?.motivo === 'segundo' || mal?.motivo === 'cancelado';
  // `sola`: nadie la ha pedido, así que no saca el código; si hace falta, lo dice y se elige cuándo. Una respuesta vieja no pisa otra más nueva ni la del aeropuerto al que se ha pasado.
  // Lo que llega con la lista delante se dice: si no, solo lo vería quien estuviera mirando ese trozo.
  const habia = useRef<Set<string> | null>(null), llegan = (S: Solicitud[], sola: boolean) => { const l = S.filter((x) => !habia.current?.has(x.id)); if (sola && habia.current && l.length) di(l.length === 1 ? `Pide acceso ${l[0]!.nombre}` : `${l.length} personas más piden acceso`, 'persona'); habia.current = new Set(S.map((x) => x.id)); };
  const vez = useRef(0), puesta = useRef(0), carga = (sola = false) => { const yo = ++vez.current; if (!sola) ponMal(null); (sola ? pide<Lista> : pideSeguro<Lista>)('persona/lista', { ap: s.ap }).then((x) => { if (yo <= puesta.current) return; puesta.current = yo; ponMal(null); llegan(x.solicitudes, sola); pon(x); }, (e: FalloApi) => { if (yo !== vez.current) return; ponMal(e); if (sola && l && e.motivo === 'segundo') di(CAMBIOS, 'persona'); }); };
  useEffect(() => { carga(); return () => { puesta.current = vez.current; habia.current = null; }; }, [s.ap]);
  // Al volver la conexión, sola.
  useEffect(() => { if (s.enLinea && mal && !sinVer) carga(!!l); }, [s.enLinea]);
  // Lo que llega o atiende otra persona, también: lo dice el mismo contador que el globo. Una vez por cada cifra nueva.
  const piden = usePiden(true), vista = useRef<number | null>(null);
  useEffect(() => { if (!l) return; if (piden === l.solicitudes.length) vista.current = null; else if (piden !== vista.current) { vista.current = piden; carga(true); } }, [piden, l]);
  usaCrear(l ? [{ i: 'persona', t: 'Nueva persona', s: 'Con correo o con PIN', haz: () => ponEd(nueva()) }] : []);
  if (mal && !l && (mal.motivo === 'red' || mal.motivo === 'servicio')) return <Vacio mal i="alerta" t="No se han podido cargar las personas" b="Reintentar" haz={() => carga()}>Comprueba la conexión. No significa que no haya ninguna.</Vacio>;
  if (mal && !l) return <Vacio i="candado" t="No se puede enseñar la lista" b="Reintentar" haz={() => carga()} mal={mal.motivo !== 'cancelado'}>{mal.motivo === 'cancelado' ? 'Para ver las personas hace falta confirmar con el código de 6 cifras.' : mal.message}</Vacio>;
  if (!l) return <Hueco altos={[48, 86, 68, 76, 76, 76, 76]} />;
  const campos: FiltroF[] = [{ k: 'perfil', t: 'Perfil', ops: [['', 'Todos'], ...PERFILES.map((k) => [k, corto(k)] as const)] }, { k: 'modulo', t: 'Módulo', ops: [['', 'Todos'], ...mods.map((k) => [k, MODULO[k].nombre] as const)] }, { k: 'acceso', t: 'Acceso', ops: [['', 'Todas'], ['si', 'Con acceso'], ['no', 'Sin acceso']] }];
  const suena = (...x: string[]) => llano(x.join(' ')).includes(llano(v.q.trim())), clase = (p: P) => (p.perfil === 'tecnico' ? 'tecnico' : 'oficina');
  const filtra = (f: Filtros) => l.personas.filter((p) => (!f.perfil || p.perfil === f.perfil) && (!f.modulo || p.modulos.includes(f.modulo as never)) && (!f.acceso || p.activo === (f.acceso === 'si')) && (!v.celda || clase(p) === v.celda) && suena(p.nombre, p.correo, PERFIL[p.perfil].nombre)).sort((a, b) => Number(b.uid === s.yo?.uid) - Number(a.uid === s.yo?.uid) || a.nombre.localeCompare(b.nombre, 'es'));
  // Ya entraba y ha vuelto a pedirlo: lo que le falta es la contraseña, no los permisos.
  const reenvia = (x: Solicitud) => void (async () => { try { await pideSeguro('solicitud/descartar', { ap: s.ap, id: x.id }); diClave(await recuerdaClave(x.correo!)); } catch (e) { if ((e as FalloApi).motivo !== 'cancelado') di((e as Error).message, 'alerta'); } carga(); })();
  const n = cuantos(campos, v.f), V = filtra(v.f), P1 = n || (v.celda && v.celda !== 'piden') ? [] : l.solicitudes.filter((x) => suena(x.nombre, x.correo ?? '')), hay = l.personas.filter((p) => p.activo), limpia = () => ponV(VER);
  const grupo = (t: string, G: P[]) => G.length > 0 && <><h2 className="tit">{t}</h2><div className="lista">{G.map((p) => { const yo = p.uid === s.yo?.uid; return (
    <button type="button" key={p.uid} data-k={p.uid} className={`per${p.activo ? '' : ' fuera'}`} onClick={() => ponEd(p)}><Ava n={p.nombre} c={yo ? 'yo' : ''} /><span className="una"><b className="dosl">{p.nombre}</b><Trozos l={[yo && 'Eres tú', p.acceso === 'pin' ? 'Entra con PIN' : parte(p.correo)]} /></span>
      <Et c={p.perfil === 'tecnico' ? 'quien' : 'az'}>{corto(p.perfil)}</Et><span className="mods">{enOrden(MODULOS, p.modulos).map((k) => <Et key={k} c="gr">{MODULO[k].nombre}</Et>)}</span><Ic n="der" /></button>); })}</div></>;
  return (
    <><Nota i="info">Quién entra en <b>{nombreAp}</b>, con qué <b>perfil</b> y en qué módulos trabaja. Aquí das acceso a quien lo pide.</Nota>
      {mal && (sinVer ? <Franja i="persona" k="ambar" t={CAMBIOS} haz={() => carga()} /> : <Nota i="alerta" k="ambar">La lista puede no estar al día: {mal.message}</Nota>)}
      <Total<Exclude<Celda, ''>> n={hay.length} t="Personas" m={3} on={(k) => k === v.celda} pon={(k) => ponV({ ...v, celda: k === v.celda ? '' : k })} limpia={limpia}
        grupos={[{ l: [{ k: 'oficina', n: hay.filter((p) => clase(p) === 'oficina').length, t: 'Oficina' }, { k: 'tecnico', n: hay.filter((p) => clase(p) === 'tecnico').length, t: 'Técnicos' }, { k: 'piden', n: sinVer ? piden : l.solicitudes.length, t: 'Solicitudes', c: 'ambar' }] }]} />
      <Busca hay={V.length + P1.length} v={v.q} pon={(q) => ponV({ ...v, q })} que="Buscar persona…" n={n} filtros={() => ponFiltros(true)} />
      <Puestos l={enPuestos(campos, v.f, (f) => ponV({ ...v, f }))} todo={() => ponV({ ...v, f: {} })} />
      {P1.length > 0 && <><h2 className="tit">Piden acceso</h2><div className="lista">{P1.map((x) => <article className="per sol" key={x.id} data-k={x.id}><Ava n={x.nombre} /><div className="una"><b className="dosl">{x.nombre}</b><Trozos l={[x.correo ? parte(x.correo) : `Desde su móvil, número ${x.codigo}`, momentoCorto(x.en), x.dentro ? 'Ya tiene acceso aquí' : x.confirmado === false && <span className="t-ambar">Correo sin confirmar</span>]} /></div>
        <div className="bts">{x.dentro ? <button type="button" className="b1" onClick={() => reenvia(x)}>Mandar contraseña</button> : <button type="button" className="b1" onClick={() => ponEd({ ...nueva(x.codigo ? 'tecnico' : 'oficina'), solicitud: x, nombre: x.nombre, correo: x.correo ?? '' })}>Dar acceso</button>}<button type="button" className="b2" onClick={() => ponFuera(x)}>Descartar</button></div></article>)}</div></>}
      {grupo('Con acceso', V.filter((p) => p.activo))}{grupo('Sin acceso', V.filter((p) => !p.activo))}
      {!V.length && !P1.length && (v.celda === 'piden' && !v.q && !n ? <Vacio i="ok" t="Nadie pide acceso">Cuando alguien lo pida desde la entrada, saldrá aquí.</Vacio> : <NoCoincide quita={limpia} />)}
      {ed && (ed.uid && ed.uid === s.yo?.uid ? <Yo p={ed as P} cierra={() => ponEd(null)} /> : <Editor key={ed.uid ?? ed.solicitud?.id ?? 'nueva'} p={ed} gente={hay.filter((p) => p.acceso === 'pin')} otros={l.otros} cierra={() => { ponEd(null); if (ed.solicitud) carga(true); }} fin={(a) => { ponEd(null); if (a) ponAlta(a); carga(); }} />)}
      {alta && <YaDeAlta {...alta} cierra={() => ponAlta(null)} />}
      {filtros && <VentanaFiltros campos={campos} v={v.f} pon={(f) => ponV({ ...v, f, ...(v.celda === 'piden' && { celda: '' }) })} cuenta={(f) => filtra(f).length} cierra={() => ponFiltros(false)} />}
      {fuera && <Pregunta t={`¿Descartar la solicitud de ${fuera.nombre}?`} texto="Si la necesita, puede volver a pedirla." b="Descartar" haz={() => void pideSeguro('solicitud/descartar', { ap: s.ap, id: fuera.id }).then(() => { di('Solicitud descartada'); carga(); }, (e: Error) => di(e.message, 'alerta'))} cierra={() => ponFuera(null)} />}</>
  );
}

// Lo que se puede hacer con uno o con varios trabajos a la vez: técnico, día, foto, plano y quitar.
// Lo usan el «···» de cada fila, las cartas de la semana y la barra de elegidos.
import { useRef, useState, type ReactNode } from 'react';
import { diaSemana, diasEntre, enLargo, mesDe, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { fotosDe } from '../../../comun/operaciones.ts';
import { MODULO, puede, type Modulo } from '../../../comun/permisos.ts';
import { corto, cuentaEn, deNadie, fijoDe, pasoA, repetidos, sigueEn, TIPO_PARTE } from '../../../comun/plan.ts';
import { DIAS } from '../../../comun/series.ts';
import { guardaFoto } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { conoce, conRed, descarta, di, ficha, lee, opera, puedo, trabajo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Ava, capaCierra, cierraHoja, Hoja, Hueco, Marcada, Menu, Nota, Radios, vaTarde, type OpcionM } from '../../piezas.tsx';
import { aSuTarjeta } from '../../piezas/foco.ts';
import { abre, alPlano, ve } from '../../ruta.ts';
import { usePrevistos } from '../../vivo.ts';
import { Camara, fotosT, type FotoHecha } from '../ficha/Camara.tsx';
import { completa } from '../estados.tsx';
import { creaParte } from './crear.ts';

/** Los abiertos hasta esta distancia ya están en el aparato. */
export const CERCA = 14;
/** Desde dónde se lee para saber todo lo que hay a partir de un día. Más allá de lo que ya está aquí, también los de antes: uno de varios días pudo empezar entonces. */
export const leeDesde = (de: Dia, hoy: Dia): Dia => { const cerca = sumaDias(hoy, CERCA); return de > cerca ? [cerca, sumaDias(de, -CERCA)].sort()[1]! : de; };
export const cuantos = (n: number, uno = 'trabajo', mas = `${uno}s`) => `${n} ${n === 1 ? uno : mas}`;
/** Un día sin nada suyo, pero con algo de varios días a medias, no está libre. */
export const cuantosSiguen = (n: number) => `${n} ${n === 1 ? 'sigue' : 'siguen'}`;
/** Qué se dice de un día sin nada de lo que se ve. Solo está libre si no lo tiene de ningún módulo. */
export interface Nada { /** «Libre», «Sin incidencias» o, con un filtro, «Ninguno» */ t: string; /** Donde no cabe: «Ninguna» */ uno: string; cero: string; /** Lo que tiene del otro módulo: «4 preventivos» */ mas: string; /** Lo mismo, en corto: «4 prev.» */ c: string; /** De qué módulo es */ mod?: Modulo }
/** Para quien no lo ve. */
export const nadaA = (x: Nada) => (x.t === 'Ninguno' ? 'ninguno con ese filtro' : [x.t.toLowerCase(), x.mas].filter(Boolean).join(', '));
/** «Viernes 25», y con el mes si no es el de hoy. */
export const diaT = (d: Dia, hoy: Dia) => (mesDe(d) === mesDe(hoy) ? `${DIAS[diaSemana(d) - 1]!.replace(/^./, (x) => x.toUpperCase())} ${Number(d.slice(8))}` : enLargo(d));
const alDe = (d: Dia, hoy: Dia) => (d === hoy ? 'a hoy' : d === sumaDias(hoy, 1) ? 'a mañana' : `al ${diaT(d, hoy).toLowerCase()}`);
/** Algo que se puede deshacer: el envío que lo hizo (sin él, el alta de ese trabajo) y lo contrario. */
export interface Hecho { id: string; op?: string | undefined; vuelve: () => unknown }
/** Quita de la cola un envío que aún no ha salido: así nadie recibe un aviso de algo que ya no es. No, si ha salido, si va de camino o si detrás hay otro de ese trabajo que cuenta con él. */
const retira = async ({ id, op }: Hecho) => { const x = lee().envios.filter((y) => y.op.trabajo === id).at(-1); return !!x && (op ? x.op.id === op : x.op.tipo === 'crear') && !!(await descarta(x)); };
/** Deshace varias cosas. Primero se para lo que no ha salido, empezando por el final, que es lo que más tardará en salir; lo demás se corrige con lo contrario. */
export async function deshazTodo(l: readonly Hecho[]) {
  const ya: Hecho[] = [];
  for (const x of l.toReversed()) if (!(await retira(x))) ya.unshift(x);
  for (const x of ya) await x.vuelve();
}
/** Lo mismo con todos, dicho una sola vez y con un solo Deshacer. Devuelve los que no han podido ser. */
async function tanda(l: Vista[], haz: (t: Vista) => Promise<string | null | false>, vuelve: (t: Vista) => Promise<unknown>, dicho: (si: Vista[]) => string): Promise<Vista[]> {
  const si: Vista[] = [], no: Vista[] = [], H: Hecho[] = [];
  for (const t of l) { conoce(t); const op = await haz(t); if (op) { si.push(t); H.push({ id: t.id, op, vuelve: () => vuelve(t) }); } else no.push(t); }
  const accion = { nombre: 'Deshacer', ...(si[0] && { id: si[0].id }), ...(si.length > 1 && { que: cuantos(si.length), larga: true }), haz: () => void deshazTodo(H) }, red = conRed();
  if (si.length && no.length) di(`${si.length} de ${l.length}. No se ha podido con ${no.map(corto).join(', ')}`, 'alerta', accion);
  else if (si.length) di(`${dicho(si)}${red ? '' : '. Se enviará solo'}`, red ? 'ok' : 'nube', accion);
  return no;
}
const mueve1 = (t: Vista) => !fijoDe(t);
/** Por qué no se mueven los partes oficiales que haya entre esos. Sin ninguno, nada. */
export const seQuedan = (l: Vista[]): string => { const F = l.map(fijoDe).filter(Boolean), m = F.includes('mes'), n = F.filter((x) => x === 'dia').length; return m && n ? 'Los partes se quedan en su fecha' : m ? 'El control del mes no cambia de fecha' : n ? (n === 1 ? `El parte de ${l.some((t) => t.tipo === TIPO_PARTE) ? 'trabajos' : 'limpieza'} se queda en su día` : 'Los partes se quedan en su día') : ''; };
/** Pasa trabajos a otro día y, si se dice, le da a alguien los que no sean de nadie: un solo envío y una sola vuelta. Si dura varios, corre también el último. Un parte oficial se queda en su fecha, y se dice. `era`: se lleva el día entero, y el que dura varios acaba en el nuevo como acababa en ese. */
export async function cambiaDe(l: Vista[], d: Dia, tec: Record<string, string> = {}, era?: Dia, /** Lo de alrededor, para no juntar dos veces lo de cada día */ todo: readonly Vista[] = []): Promise<Vista[]> {
  const a = (t: Vista) => (era ? sumaDias(t.previsto, diasEntre(era, d)) : d), O = l.filter((t) => t.previsto !== a(t) || t.sinFecha), M = O.filter(mueve1), { hoy } = lee(),
    // Uno suelto de un día por venir se lleva a propósito adonde se quiera; lo atrasado y lo que va en tanda no se junta dos veces.
    rep = repetidos(era ? M : M.filter((t) => (t.modulo === 'limpieza' || t.modulo === 'vegetacion') && (M.length > 1 || t.previsto < hoy)), [...todo, ...trabajos()], d), m = M.filter((t) => !rep.includes(t)), queda = [rep.length && (rep.length === 1 ? `${corto(rep[0]!)} ya está ese día y no se repite` : `${new Set(rep.map(corto)).size === 1 ? `${corto(rep[0]!)}: ${rep.length}` : rep.length} ya están ese día y no se repiten`), seQuedan(O)].filter(Boolean).join('. ');
  if (!m.length) { if (queda) di(queda, 'info'); return []; }
  return tanda(m, (t) => opera('editar', t.id, pasoA(t, a(t), tec).ida), (t) => opera('editar', t.id, pasoA(t, a(t), tec).vuelta), ([t, ...r]) => { const h = pasoA(t!, a(t!)).ida.cambios.hasta, q = Object.values(tec).join(' y '); return `${r.length ? `${r.length + 1} trabajos pasan ${alDe(d, hoy)}` : `${corto(t!)}: ${h ? `del ${diaT(a(t!), hoy).toLowerCase()} al ${diaT(h, hoy).toLowerCase()}` : `pasa ${alDe(d, hoy)}`}`}${q && [t!, ...r].every(deNadie) ? `, ${q}` : ''}${queda && `. ${queda}`}`; });
}
/** Quitar algo ya empezado perdería lo hecho: eso se hace desde su ficha. */
const empezado = (t: Vista) => !t.abierto || !!fotosDe(t).length || !!t.pasada || Object.keys(t.respuestas).length > 0;
const sitioDe = (t: Vista) => t.zonaId || t.punto;

export interface Mando {
  menu: (l: Vista[], junto: HTMLElement) => void; tecnico: (l: Vista[], /** Recién creado: al cerrar se dice con quién se queda, de una vez, y el teclado sigue en su fila */ nuevo?: (quien: string) => void) => void; cambiaDia: (l: Vista[]) => void; /** `era`: de qué día vienen, si se lleva el día entero */ aDia: (l: Vista[], d: Dia, era?: Dia) => void;
  quita: (l: Vista[]) => void; foto: (t: Vista) => void; /** Las fotos de un día que aún no tiene su parte: nace al guardar la primera */ fotoDe: (d: Dia) => void; plano: (l: Vista[]) => void; /** Se pinta al final */ capa: ReactNode;
}
type Pide = { que: 'menu'; l: Vista[]; junto: HTMLElement } | { que: 'tec'; l: Vista[]; nuevo?: ((quien: string) => void) | undefined } | { que: 'dia'; l: Vista[]; /** Lo elegido que se queda en su fecha */ queda: string } | { que: 'foto'; t: Vista } | { que: 'parte'; d: Dia; /** El parte, cuando ya ha nacido */ id: string };
/** `dia`, el que se está viendo; `varios`, se ven varios días y manda el de cada trabajo; `lista`, todo lo de alrededor, sin filtros, para decir cuánto lleva cada uno; `hecho`, qué queda sin hacer tras una tanda. */
export function useMando({ dia: visto, varios, lista, hecho, elige }: { dia: Dia; varios?: boolean; lista: Vista[]; hecho?: (que: 'tec' | 'dia' | 'quita', quedan: Vista[]) => void; elige?: ((l: Vista[]) => void) | undefined }): Mando {
  const s = useEstado(), plan = puedo('planificar', s), [p, pon] = useState<Pide | null>(null), va = useRef(false), dado = useRef(''), fin = () => pon(null), diaDeL = (l: Vista[]): Dia => { const d = l[0]?.previsto; return !varios ? visto : !d || l[0]!.sinFecha || d < s.hoy ? s.hoy : d; };
  const alDia = (l: Vista[]) => { const m = l.filter(mueve1), queda = seQuedan(l); if (m.length) pon({ que: 'dia', l: m, queda }); else di(queda, 'info'); };
  // Un doble toque no lo manda dos veces.
  const una = async (que: 'tec' | 'dia' | 'quita', f: () => Promise<Vista[]>) => { if (va.current) return; va.current = true; try { hecho?.(que, await f()); } finally { va.current = false; } };
  const aDia = (l: Vista[], d: Dia, era?: Dia) => void una('dia', () => cambiaDe(l, d, {}, era, lista));
  /** `resto`: lo que esa persona no puede llevar. Sigue elegido, para dárselo a otra. */
  const asigna = (l: Vista[], uid: string, nombre: string, resto: Vista[]) => void una('tec', async () => { const q: Record<string, string> = uid ? { [uid]: nombre } : {}, r = resto.length; return [...await tanda(l, (t) => opera('editar', t.id, { cambios: { tecnicos: q }, antes: { tecnicos: t.tecnicos } }), (t) => opera('editar', t.id, { cambios: { tecnicos: t.tecnicos }, antes: { tecnicos: q } }), (si) => `${si.length === 1 ? `${corto(si[0]!)}: ${nombre || 'sin técnico'}` : `${si.length} trabajos ${uid ? `para ${nombre}` : 'sin técnico'}`}${r ? `. ${r === 1 ? 'Queda 1' : `Quedan ${r}`} por dar a otra persona` : ''}`), ...resto]; });
  const quita = (l: Vista[]) => void una('quita', async () => {
    const con = l.filter(empezado), sin = l.filter((t) => !empezado(t));
    if (!sin.length) { di(con.length === 1 ? `${corto(con[0]!)} ya tiene trabajo hecho` : 'Todos tienen ya trabajo hecho', 'alerta', con.length === 1 ? { nombre: 'Abrir', haz: () => abre(con[0]!.id) } : undefined); return con; }
    return tanda(l, async (t) => !empezado(t) && opera('baja', t.id, { motivo: 'Quitado de la planificación' }), (t) => opera('recuperar', t.id, {}), (si) => (si.length === 1 ? `${corto(si[0]!)}: quitado` : `${si.length} trabajos quitados`));
  });
  const plano = (l: Vista[]) => {
    const c = l.filter(sitioDe), z = c.find((t) => t.zonaId);
    if (!c.length) return di('Lo elegido no tiene sitio en el plano', 'alerta');
    // Uno solo se busca en el plano; varios son las zonas de ese día.
    if (c.length === 1 || !z) return alPlano(sitioDe(c[0]!)!);
    const d = diaDeL([z]); sessionStorage.setItem('plano-dia', d < s.hoy ? s.hoy : d); ve('mapa');
  };
  const foto = (t: Vista) => { conoce(t); pon(t.tipo === TIPO_PARTE && t.abierto ? { que: 'parte', d: t.previsto, id: t.id } : { que: 'foto', t }); };
  // La foto es todo el parte: al ponerla queda hecho, con su «Deshacer».
  const alParte = async (a: { d: Dia; id: string }, f: FotoHecha) => {
    if (!a.id) { const x = await creaParte(a.d, s.ap); if (!x || x === 'sin') { if (x) di('Este aeropuerto no tiene la ficha del parte de trabajos', 'alerta'); return false; } a.id = x.id; }
    return guardaFoto(a.id, f);
  };
  const opciones = (l: Vista[]): OpcionM[] => {
    const t = l[0]!, dia = diaDeL(l), ab = l.some((x) => x.abierto), sig = sumaDias(dia > s.hoy ? dia : s.hoy, 1), A = l.filter((x) => x.abierto), mueve = plan && A.some(mueve1);
    return [
      ...(mueve && (dia !== s.hoy || A.some((x) => vaTarde(x, s.hoy))) ? [{ t: 'Pasar a hoy', i: 'sol' as const, haz: () => aDia(A, s.hoy) }] : []),
      ...(mueve ? [{ t: `Pasar ${alDe(sig, s.hoy)}`, i: 'der' as const, haz: () => aDia(A, sig) }] : []),
      ...(mueve ? [{ t: 'Cambiar de día', i: 'plan' as const, haz: () => alDia(A) }] : []),
      ...(plan && ab ? [{ t: Object.keys(t.tecnicos).length ? 'Cambiar de técnico' : 'Poner técnico', i: 'persona' as const, haz: () => pon({ que: 'tec', l: A }) }] : []),
      ...(l.length === 1 && puedo('trabajar', s) ? [{ t: 'Añadir foto', i: 'foto' as const, haz: () => foto(t) }] : []),
      ...(l.length === 1 && sitioDe(t) ? [{ t: 'Ver en el plano', i: 'mapa' as const, haz: () => plano(l) }] : []),
      ...(plan && ab && elige ? [{ t: 'Elegir varios', i: 'elige' as const, haz: () => elige(A) }] : []),
      ...(plan && ab ? [{ t: 'Quitar de este día', i: 'borrar' as const, haz: () => quita(A) }] : []),
    ];
  };
  return {
    menu: (l, junto) => { if (opciones(l).length) pon({ que: 'menu', l, junto }); }, tecnico: (l, nuevo) => { dado.current = ''; pon({ que: 'tec', l, nuevo }); }, cambiaDia: alDia, aDia, quita, foto, fotoDe: (d) => pon({ que: 'parte', d, id: '' }), plano,
    capa: !p ? null : p.que === 'menu' ? <Menu t={p.l.length > 1 ? cuantos(p.l.length) : corto(p.l[0]!)} l={opciones(p.l)} junto={p.junto} cierra={() => pon((x) => (x === p ? null : x))} />
      : p.que === 'foto' ? <Camara t={p.t.titulo} cierra={fin} hecha={(f) => guardaFoto(p.t.id, f)} fin={(n) => { fin(); di(fotosT(n), 'foto'); }} />
      : p.que === 'parte' ? <Camara t="Parte de trabajos" cierra={fin} hecha={(f) => alParte(p, f)} fin={(n) => { fin(); const t = n > 0 && p.d <= s.hoy && trabajo(p.id); if (n) aSuTarjeta(p.id); if (t) void completa(t); else di(`${fotosT(n)} al parte de trabajos`, 'foto'); }} />
        : p.que === 'tec' ? <VentanaTecnico nuevo={!!p.nuevo} l={p.l} dia={diaDeL(p.l)} lista={lista} haz={(u, n, si) => { if (!p.nuevo) return asigna(si, u, n, p.l.filter((t) => !si.includes(t))); if (u && si[0]) { dado.current = n; void opera('editar', si[0].id, { cambios: { tecnicos: { [u]: n } }, antes: { tecnicos: si[0].tecnicos } }); } }} cierra={() => { fin(); if (p.nuevo) { p.nuevo(dado.current); aSuTarjeta(p.l[0]!.id); } }} /> : <VentanaDia l={p.l} queda={p.queda} dia={diaDeL(p.l)} haz={(d) => aDia(p.l, d)} cierra={fin} />,
  };
}

/** De qué se está hablando: «3 trabajos del viernes 25 de diciembre» o el nombre si es uno. */
const deQue = (l: Vista[], dia: Dia) => (l.length === 1 ? corto(l[0]!) : `${cuantos(l.length)}${l.every((t) => t.previsto === dia) ? ` del ${enLargo(dia).toLowerCase()}` : ''}`);
const Pie = ({ b, no, haz }: { b: string; no: boolean; haz: () => void }) => <><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={no} onClick={() => { haz(); cierraHoja(); }}>{b}</button></>;

/** Quién lo hace. Salen todos: quien no puede con todo dice con cuántos sí y qué le falta. Y con cuántos se queda cada uno y qué le va a llegar al móvil. */
function VentanaTecnico({ l, dia, lista, nuevo, haz, cierra }: { l: Vista[]; dia: Dia; lista: Vista[]; /** Recién creado: dejarlo sin nadie también es una respuesta */ nuevo?: boolean; haz: (uid: string, nombre: string, si: Vista[]) => void; cierra: () => void }) {
  const s = useEstado(), N = l.length, puedeCon = (p: { modulos: readonly Modulo[] }) => l.filter((t) => p.modulos.includes(t.modulo)), tiene = (t: Vista, u: string) => (u ? !!t.tecnicos[u] : !Object.keys(t.tecnicos).length);
  const gente = s.equipo.filter((p) => p.activo && puede(p, 'trabajar') && (p.perfil === 'tecnico' || l.some((t) => tiene(t, p.uid)))).map((p) => ({ p, si: puedeCon(p) })).sort((a, b) => Number(!a.si.length) - Number(!b.si.length)), D = lista.filter((t) => cuentaEn(t) === dia), M = lista.filter((t) => sigueEn(t, dia) && !l.some((y) => y.id === t.id)), cuando = dia === s.hoy ? 'hoy' : 'ese día';
  const caben = gente.filter((x) => x.si.length), [puesto, pon] = useState<string | null>(null), u = puesto ?? gente.find(({ p }) => l.every((t) => tiene(t, p.uid)))?.p.uid ?? (caben.length === 1 && caben[0]!.si.length === N ? caben[0]!.p.uid : null), yo = gente.find((x) => x.p.uid === u), si = u === '' ? l : (yo?.si ?? []), nuevos = u ? si.filter((t) => !tiene(t, u)).length : 0, nom = yo?.p.nombre.split(' ')[0];
  const lleva = (x: string, A: Vista[]) => { const n = D.filter((t) => (t.completado ? t.completado.por === x : t.tecnicos[x])).length, m = A.filter((t) => !tiene(t, x)).length, k = M.filter((t) => t.tecnicos[x]).length; return `${n || !k ? `${n ? cuantos(n) : 'Nada'} ${cuando}` : ''}${n && k ? ' · ' : ''}${k ? `${n ? 'sigue' : 'Sigue'} con ${k === 1 ? 'uno' : k} de varios días` : ''}${u === x && m ? ` · quedaría con ${n + m}` : ''}`; };
  const sin = (p: { modulos: readonly Modulo[] }) => [...new Set(l.filter((t) => !p.modulos.includes(t.modulo)).map((t) => MODULO[t.modulo].nombre))].join(' ni ');
  const uno = ({ k, n, sub, pega, no }: { k: string; n: string; sub: string; pega?: string | false; no?: boolean }) => <button type="button" key={k} className="opt" role="radio" aria-checked={u === k} aria-disabled={no || undefined} onClick={() => !no && pon(k)}><Ava n={k ? n : '?'} c={k ? 'p' : 'p sin'} /><span><b>{n}</b>{pega && <small className="t-ambar">{pega}</small>}<small>{sub}</small></span>{no ? <span /> : <Marcada on={u === k} r />}</button>;
  return (
    <Hoja t="¿Quién lo hace?" c="auto" sub={deQue(l, dia)} cierra={cierra} pie={<Pie b={u === '' ? 'Dejar sin técnico' : u && si.length < N ? `Asignar ${si.length}` : 'Asignar'} no={u === null || (!(nuevo && !u) && si.every((t) => tiene(t, u)))} haz={() => haz(u!, yo?.p.nombre ?? '', si)} />}>
      {!s.equipo.length ? <Hueco altos={[64, 64, 64]} /> : <Radios nombre="Técnico">{gente.map(({ p, si: A }) => uno({ k: p.uid, n: p.nombre, no: !A.length, pega: A.length < N && (A.length ? `Puede con ${A.length} de ${N}: no tiene ${sin(p)}` : `No tiene ${sin(p)}`), sub: lleva(p.uid, A) }))}{uno({ k: '', n: 'Sin técnico', sub: 'Queda por repartir' })}</Radios>}
      {s.equipo.length > 0 && !caben.length && <Nota i="info">Nadie tiene acceso a esto todavía. Se da en Configuración, en Personas.</Nota>}
      {yo && nuevos > 0 && u !== s.yo?.uid && <Nota i="campana">{yo.p.sinAviso?.includes('asignado') ? `${nom} tiene apagados estos avisos: díselo tú.` : nuevos === 1 ? `${nom} recibirá un aviso.` : `${nom} recibirá ${nuevos} avisos, uno por trabajo.`}</Nota>}
    </Hoja>
  );
}
/** A qué día pasa. Cada uno dice lo que ya tiene puesto, y el botón, adónde va. */
function VentanaDia({ l, queda, dia, haz, cierra }: { l: Vista[]; queda: string; dia: Dia; haz: (d: Dia) => void; cierra: () => void }) {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], de = dia > sumaDias(s.hoy, 6) ? dia : s.hoy, dias = Array.from({ length: 7 }, (_, i) => sumaDias(de, i)), v = usePrevistos(mods, leeDesde(de, s.hoy), dias[6]!, true), ya = (d: Dia) => l.every((t) => t.previsto === d && !t.sinFecha);
  const [d, pon] = useState<Dia>(() => { const m = sumaDias(dia > s.hoy ? dia : s.hoy, 1); return dias.includes(m) && !ya(m) ? m : dias.find((x) => !ya(x))!; }), campo = useRef<HTMLInputElement>(null), T = !v.parte && v.d ? [...new Map([...trabajos(s), ...v.d].map((t) => [t.id, t])).values()] : null, otro = !dias.includes(d);
  return (
    <Hoja t="Cambiar de día" c="auto" sub={deQue(l, dia)} cierra={cierra} pie={<Pie b={`Pasar ${d === s.hoy || d === sumaDias(s.hoy, 1) ? alDe(d, s.hoy) : `al ${diaT(d, s.hoy).toLowerCase()}`}`} no={ya(d)} haz={() => haz(d)} />}>
      <Radios nombre="Día" c="dias-e">{dias.map((x) => { const n = T?.filter((t) => cuentaEn(t) === x).length, k = T?.filter((t) => sigueEn(t, x) && !l.some((y) => y.id === t.id)).length, nom = diaT(x, s.hoy); return <button type="button" key={x} className="opt" role="radio" aria-checked={x === d} aria-disabled={ya(x)} onClick={() => !ya(x) && pon(x)}><b>{x === s.hoy ? `Hoy, ${nom.toLowerCase()}` : x === sumaDias(s.hoy, 1) ? `Mañana, ${nom.toLowerCase()}` : nom}</b><em>{ya(x) ? 'Ya está aquí' : n === undefined ? '' : n ? cuantos(n) : k ? cuantosSiguen(k) : 'Libre'}</em><Marcada on={x === d} r /></button>; })}
        <span className="otro-d"><button type="button" className={`b2${otro ? ' on' : ''}`} onClick={() => { try { campo.current?.showPicker(); } catch { campo.current?.focus(); } }}><Ic n="plan" />{otro ? enLargo(d) : 'Otro día'}</button><input ref={campo} type="date" tabIndex={-1} aria-hidden="true" min={s.hoy} value={d} onChange={(e) => e.target.value && pon(e.target.value)} /></span></Radios>
      {queda && <Nota i="info">{queda}.</Nota>}
    </Hoja>
  );
}

// Configuración › Envíos: lo que aún no ha salido de este aparato y lo que se ha rechazado.
import { useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { casillas, type Bloque } from '../../../comun/fichas.ts';
import { enTexto, NOMBRE_CAMPO, NOMBRE_PARTE, type TipoOp } from '../../../comun/operaciones.ts';
import type { Envio } from '../../cola.ts';
import { Ic } from '../../iconos.tsx';
import { descarta, di, ponLoMio, reintenta, trabajoEn, useEstado, type Vista } from '../../nucleo.ts';
import { cierraHoja, Datos, Hoja, Nota, Pregunta, Total, Trozos, Vacio } from '../../piezas.tsx';
import { abreEn } from '../marco/estructura.ts';

/** Lo que se hizo; detrás va el número del trabajo. */
const QUE: Record<TipoOp, string> = { crear: 'Trabajo nuevo', editar: 'Datos de', estado: 'Estado de', completar: 'Completar', reabrir: 'Reabrir', resuelto: 'Fecha de resolución de', comentar: 'Mensaje en', borrarComentario: 'Mensaje borrado en', foto: 'Foto de', quitarFoto: 'Foto quitada de', sinFoto: 'Motivo sin foto de', responder: 'Respuesta de', baja: 'Baja de', recuperar: 'Recuperar', parte: 'Horas y nota de', gastar: 'Material de', tabla: 'Casillas de', pintar: 'Desbroce de' };
/** Lo mismo, suelto: en la lista de lo apuntado en un trabajo, que ya está nombrado arriba. */
const QUE_ES: Record<TipoOp, string> = { crear: 'Trabajo nuevo', editar: 'Cambio de datos', estado: 'Cambio de estado', completar: 'Completarlo', reabrir: 'Reabrirlo', resuelto: 'Fecha de resolución', comentar: 'Mensaje', borrarComentario: 'Mensaje borrado', foto: 'Foto', quitarFoto: 'Foto quitada', sinFoto: 'Motivo sin foto', responder: 'Respuesta', baja: 'Baja', recuperar: 'Recuperarlo', parte: 'Horas y nota', gastar: 'Material', tabla: 'Casillas', pintar: 'Lo desbrozado' };
/** El nombre de lo que han cambiado los dos. Las preguntas de una ficha ya traen el suyo; una casilla, el de su columna. */
const CAMBIA: Record<string, string> = { ...NOMBRE_CAMPO, ...NOMBRE_PARTE, informe: 'Nota', estado: 'Estado', resuelto: 'Fecha de resolución', pintar: 'Lo desbrozado' };
/** De qué casilla de la ficha es: su fila, su columna y la unidad. */
const bloqueDe = (t: Vista | null, x: Envio): Bloque | undefined => { const { op } = x; return op.tipo === 'tabla' || op.tipo === 'responder' ? t?.bloques.find((b) => b.id === op.datos.bloque) : undefined; };
/** Lo que se ha escrito en la ficha, para no confundirlo con lo demás del mismo trabajo: «Franja 8, altura», «24 casillas» o la pregunta. */
function sitio(t: Vista | null, x: Envio): string {
  const b = bloqueDe(t, x);
  if (x.op.tipo !== 'tabla') return b?.texto ?? '';
  const K = Object.keys(x.op.datos.cambios), l = b ? casillas(b).filter((y) => K.includes(y.k)) : [], f = l[0]?.f.a, una = l.length > 0 && l.every((y) => y.f === l[0]!.f);
  return K.length === 1 ? (una ? `${f}, ${l[0]!.c.texto.toLowerCase()}` : '1 casilla') : `${una ? `${f}, ` : ''}${K.length} casillas`;
}
/** Lo que contesta el servidor a lo de un trabajo dado de baja: mientras siga así, volverá a decir que no. */
const DE_BAJA = 'Este trabajo está dado de baja';
type Situ = 'mal' | 'espera' | 'va';
const SITU: Record<Situ, [t: string, c: string]> = { mal: ['Rechazados', 'rojo'], espera: ['Por enviar', 'ambar'], va: ['Enviando', 'azul'] };
/** Cada envío con su nombre y cómo va. */
function useEnvios() {
  const s = useEstado(), altas = new Set(s.envios.filter((x) => x.estado === 'rechazado' && x.op.tipo === 'crear').map((x) => x.op.trabajo));
  const altasDe = new Set(s.envios.filter((x) => x.op.tipo === 'crear').map((x) => x.op.trabajo)), varios = Object.keys(s.fichas).length > 1;
  return s.envios.map((x) => {
    const t = trabajoEn(x.op.trabajo, x.op.ap), nuevo = x.op.tipo === 'crear', num = t?.numero ?? x.numero, de = num ?? (altasDe.has(x.op.trabajo) ? 'un trabajo nuevo' : 'un trabajo'), parado = altas.has(x.op.trabajo), donde = sitio(t, x);
    const k: Situ = x.estado === 'rechazado' ? 'mal' : s.enLinea && !x.intentos && !parado ? 'va' : 'espera';
    return { x, t, k, num, baja: k === 'mal' && x.mensaje === DE_BAJA, que: nuevo ? QUE.crear : donde ? `${de.replace(/^u/, 'U')} · ${donde}` : `${QUE[x.op.tipo]} ${de}`, nom: [varios && (s.aeropuertos[x.op.ap]?.nombre ?? x.op.ap), (x.op.tipo === 'crear' ? x.op.datos.titulo : t?.titulo) || x.titulo], parado: parado && k !== 'mal', ficha: !nuevo && (!!t || x.op.ap !== s.ap) };
  });
}
type Uno = ReturnType<typeof useEnvios>[number];
const cosas = (n: number) => `${n} ${n === 1 ? 'cosa' : 'cosas'}`;
/** Una fila por envío, salvo lo de un trabajo dado de baja: el motivo es el mismo para todo, así que va junto. */
function enFilas(l: Uno[]): Uno[][] {
  const m = new Map<string, Uno[]>();
  for (const e of l) { const k = e.baja ? e.x.op.trabajo : String(e.x.orden); m.set(k, [...(m.get(k) ?? []), e]); }
  return [...m.values()];
}
const nombreDe = (g: Uno[]) => (g.length > 1 ? `${g[0]!.num ?? 'Un trabajo'} · ${cosas(g.length)}` : g[0]!.que);
/** Lo de un trabajo dado de baja: qué se había apuntado y qué hacer. Reintentar no sirve hasta que la oficina lo recupere, así que no es el botón principal. */
function DeBaja({ g, dentro, cierra }: { g: Uno[]; dentro: boolean; cierra: () => void }) {
  const [quita, ponQuita] = useState(false), { x, ficha } = g[0]!, n = g.length, haz = (f: () => unknown) => { cierraHoja(); void f(); };
  return (
    <><Hoja t={nombreDe(g)} sub={g[0]!.nom.filter(Boolean).join(' · ')} c="auto" cierra={cierra} pie={<><button type="button" className="b2" onClick={() => haz(() => reintenta(x.op.trabajo))}>Reintentar</button><button type="button" className="b2" onClick={() => ponQuita(true)}>Descartar</button></>}>
      <Nota i="alerta" k="rojo">{DE_BAJA}. Habla con la oficina: si lo recupera, pulsa Reintentar.</Nota>
      <ul className="env-l" aria-label="Lo que has apuntado">{g.map((e) => <li key={e.x.orden}><b>{QUE_ES[e.x.op.tipo]}</b><span>{momentoCorto(e.x.op.momento)}</span></li>)}</ul>
      {ficha && !dentro && <button type="button" className="enl env-a" onClick={() => haz(() => abreEn(x.op.ap, x.op.trabajo))}>Abrir el trabajo</button>}
    </Hoja>
      {quita && <Pregunta t={n > 1 ? `¿Descartar las ${n} cosas?` : '¿Descartar este envío?'} texto={`${n > 1 ? 'Se borran de este aparato y no llegarán' : 'Se borra de este aparato y no llegará'} a la oficina. No se puede deshacer.`} b="Descartar" haz={() => haz(async () => { for (const e of g) await descarta(e.x); })} cierra={() => ponQuita(false)} />}</>
  );
}

/** Uno rechazado: por qué y qué hacer. Si otra persona lo cambió antes, lo suyo y lo mío. Sin su alta, lo demás de un trabajo no puede llegar: se descarta con ella. */
function Rechazado({ e, dentro, cierra }: { e: Uno; /** Se ve desde la ficha de ese trabajo */ dentro: boolean; cierra: () => void }) {
  const s = useEstado(), [quita, ponQuita] = useState(false), { x } = e, cuelga = x.op.tipo === 'crear' ? s.envios.filter((y) => y !== x && y.op.trabajo === x.op.trabajo) : [], c = x.conflictos ?? [], b = bloqueDe(e.t, x), K = b?.clase === 'tabla' ? casillas(b) : [], filas = new Set(c.map((y) => K.find((z) => z.k === y.campo)?.f.id)).size, haz = (f: () => unknown) => { cierraHoja(); void f(); };
  return (
    <><Hoja t={e.que} sub={[...e.nom, momentoCorto(x.op.momento)].filter(Boolean).join(' · ')} c="auto" cierra={cierra} pie={c.length
      ? <><button type="button" className="b2" onClick={() => haz(() => descarta(x))}>Dejar lo suyo</button><button type="button" className="b1" onClick={() => haz(() => ponLoMio(x))}>Poner lo mío</button></>
      : <><button type="button" className="b2" onClick={() => ponQuita(true)}>Descartar</button><button type="button" className="b1" onClick={() => haz(() => reintenta(x.op.trabajo))}>Reintentar</button></>}>
      <Nota i="alerta" k="rojo">{x.mensaje || 'No se ha podido enviar'}</Nota>
      {c.length > 0 && <div className="choque">{c.map((y) => {
        const z = K.find((w) => w.k === y.campo), u = z ? z.c.unidad : x.op.tipo === 'responder' ? b?.unidad : '', valor = (v: unknown) => { const w = z?.c.nombres?.[z.c.opciones?.indexOf(String(v)) ?? -1] ?? enTexto(y.campo, v); return w ? `${w}${u && typeof v === 'number' ? ` ${u}` : ''}` : 'Vacío'; };
        const que = z ? (filas > 1 ? `${z.f.a}, ${z.c.texto.toLowerCase()}` : z.c.texto) : x.op.tipo === 'tabla' ? '' : (CAMBIA[y.campo] ?? y.campo);
        return <Datos key={y.campo} l={[[que ? `${que}, lo de ${y.por}` : `Lo de ${y.por}`, valor(y.actual)], ['Lo tuyo', valor(y.mio)]]} />;
      })}</div>}
      {e.ficha && !dentro && <button type="button" className="enl env-a" onClick={() => haz(() => abreEn(x.op.ap, x.op.trabajo))}>Abrir el trabajo</button>}
    </Hoja>
      {quita && <Pregunta t="¿Descartar este envío?" texto={`Se borra de este aparato${cuelga.length ? ', con lo demás de ese trabajo,' : ''} y no llegará a la oficina. No se puede deshacer.`} b="Descartar" haz={() => haz(async () => { for (const y of [...cuelga, x]) await descarta(y); })} cierra={() => ponQuita(false)} />}</>
  );
}
export function ListaEnvios({ solo, de }: { /** Solo los de una clase */ solo?: Situ | undefined; /** Solo los de un trabajo, desde su ficha */ de?: string }) {
  const s = useEstado(), l = useEnvios().filter((e) => !de || e.x.op.trabajo === de), [ver, ponVer] = useState(0), abierto = enFilas(l).find((g) => g.some((e) => e.x.orden === ver && e.k === 'mal')), viejo = l.length > 0 && Date.now() - Math.min(...l.map((e) => e.x.creado)) > 86_400_000;
  const grupo = (t: string, G: Uno[]) => G.length > 0 && <><h2 className="tit">{t}</h2><div className="filas envs">{enFilas(G).map((g) => { const e = g.at(-1)!, que = nombreDe(g); return (
    <div className="per envi" key={e.x.orden}><span className={`cuad p-${SITU[e.k][1]}`}><Ic n={e.k === 'mal' ? 'alerta' : 'nube'} /></span>
      <span className="una"><b className="dosl">{que}</b><Trozos l={[<span className={`t-${SITU[e.k][1]}`}>{e.parado ? 'Espera al alta' : e.k === 'va' ? 'Enviando' : e.k === 'mal' ? 'Rechazado' : 'Por enviar'}</span>, momentoCorto(e.x.op.momento)]} /><Trozos l={e.nom} />{e.k === 'mal' && <small className="dosl t-rojo">{e.x.conflictos?.length ? 'Otra persona lo cambió antes' : e.x.mensaje || 'No se ha podido enviar'}</small>}</span>
      {e.k === 'mal' && <button type="button" className="b2" aria-label={`Abrir: ${que}`} onClick={() => ponVer(e.x.orden)}>Abrir</button>}</div>); })}</div></>;
  if (!l.length) return <div className="per envi"><span className="cuad p-verde"><Ic n="nubeok" /></span><span className="una"><b className="una">Todo enviado</b><small className="una">No queda nada en este aparato</small></span></div>;
  const G = l.filter((e) => !solo || e.k === solo);
  return (
    <>{viejo && <Nota i="alerta" k="ambar">Hay algo sin enviar desde ayer</Nota>}
      {solo && !G.length && <p className="nada">Ninguno ahora mismo</p>}
      {grupo('Hay que mirarlo', G.filter((e) => e.k === 'mal'))}{grupo(s.enLinea ? 'Salen solos' : 'Salen solos en cuanto haya conexión', G.filter((e) => e.k !== 'mal'))}
      <button type="button" className="b2 env-b" onClick={() => (s.enLinea ? void reintenta() : di('Sin conexión. Saldrán solos en cuanto vuelva', 'sinred'))}><Ic n="env" />Enviar ahora</button>
      {abierto && (abierto[0]!.baja ? <DeBaja key={ver} g={abierto} dentro={!!de} cierra={() => ponVer(0)} /> : <Rechazado key={ver} e={abierto[0]!} dentro={!!de} cierra={() => ponVer(0)} />)}</>
  );
}
/** La sección, con su total. */
export function Envios() {
  const l = useEnvios(), [solo, pon] = useState<Situ | ''>(''), v = l.some((e) => e.k === solo) ? solo : '';
  if (!l.length) return <Vacio i="nubeok" t="Todo enviado">No queda nada pendiente en este aparato.</Vacio>;
  return <><Total<Situ> n={l.length} t="Envíos" m={3} on={(k) => k === v} pon={(k) => pon(k === v ? '' : k)} limpia={() => pon('')} grupos={[{ l: (Object.keys(SITU) as Situ[]).map((k) => ({ k, n: l.filter((e) => e.k === k).length, t: SITU[k][0], c: SITU[k][1] })) }]} /><ListaEnvios solo={v || undefined} /></>;
}

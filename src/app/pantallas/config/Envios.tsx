// Configuración › Envíos: lo que aún no ha salido de este aparato y lo que se ha rechazado.
import { useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { enTexto, NOMBRE_CAMPO, NOMBRE_PARTE, type TipoOp } from '../../../comun/operaciones.ts';
import { Ic } from '../../iconos.tsx';
import { descarta, di, ponLoMio, reintenta, trabajos, useEstado } from '../../nucleo.ts';
import { cierraHoja, Datos, Hoja, Nota, Pregunta, Total, Vacio } from '../../piezas.tsx';
import { abreEn } from '../marco/estructura.ts';

/** Lo que se hizo; detrás va el número del trabajo. */
const QUE: Record<TipoOp, string> = { crear: 'Trabajo nuevo', editar: 'Datos de', estado: 'Estado de', completar: 'Completar', reabrir: 'Reabrir', resuelto: 'Fecha de resolución de', comentar: 'Mensaje en', borrarComentario: 'Mensaje borrado en', foto: 'Foto de', quitarFoto: 'Foto quitada de', sinFoto: 'Motivo sin foto de', responder: 'Respuesta de', baja: 'Baja de', recuperar: 'Recuperar', parte: 'Horas y nota de', gastar: 'Material de', tabla: 'Casillas de', pintar: 'Desbroce de' };
/** El nombre de lo que han cambiado los dos. Las preguntas de una ficha ya traen el suyo; una casilla, ninguno: cuál es lo dice el mensaje. */
const CAMBIA: Record<string, string> = { ...NOMBRE_CAMPO, ...NOMBRE_PARTE, informe: 'Nota', estado: 'Estado', resuelto: 'Fecha de resolución', pintar: 'Lo desbrozado' };
type Situ = 'mal' | 'espera' | 'va';
const SITU: Record<Situ, [t: string, c: string]> = { mal: ['Rechazados', 'rojo'], espera: ['Por enviar', 'ambar'], va: ['Enviando', 'azul'] };
/** Cada envío con su nombre y cómo va. */
function useEnvios() {
  const s = useEstado(), ts = trabajos(s), altas = new Set(s.envios.filter((x) => x.estado === 'rechazado' && x.op.tipo === 'crear').map((x) => x.op.trabajo));
  const altasDe = new Set(s.envios.filter((x) => x.op.tipo === 'crear').map((x) => x.op.trabajo)), varios = Object.keys(s.fichas).length > 1;
  return s.envios.map((x) => {
    const t = ts.find((y) => y.id === x.op.trabajo), nuevo = x.op.tipo === 'crear', num = t?.numero ?? x.numero, de = num ?? (altasDe.has(x.op.trabajo) ? 'un trabajo nuevo' : 'un trabajo'), parado = altas.has(x.op.trabajo);
    const k: Situ = x.estado === 'rechazado' ? 'mal' : s.enLinea && !x.intentos && !parado ? 'va' : 'espera';
    return { x, k, que: nuevo ? QUE.crear : `${QUE[x.op.tipo]} ${de}`, nom: [varios && (s.aeropuertos[x.op.ap]?.nombre ?? x.op.ap), (x.op.tipo === 'crear' ? x.op.datos.titulo : t?.titulo) || x.titulo].filter(Boolean).join(' · '), parado: parado && k !== 'mal', ficha: !nuevo && (!!t || x.op.ap !== s.ap) };
  });
}
type Uno = ReturnType<typeof useEnvios>[number];

/** Uno rechazado: por qué y qué hacer. Si otra persona lo cambió antes, lo suyo y lo mío. Sin su alta, lo demás de un trabajo no puede llegar: se descarta con ella. */
function Rechazado({ e, dentro, cierra }: { e: Uno; /** Se ve desde la ficha de ese trabajo */ dentro: boolean; cierra: () => void }) {
  const s = useEstado(), [quita, ponQuita] = useState(false), { x } = e, cuelga = x.op.tipo === 'crear' ? s.envios.filter((y) => y !== x && y.op.trabajo === x.op.trabajo) : [], c = x.conflictos ?? [], haz = (f: () => unknown) => { cierraHoja(); void f(); };
  return (
    <><Hoja t={e.que} sub={[e.nom, momentoCorto(x.op.momento)].filter(Boolean).join(' · ')} c="auto" cierra={cierra} pie={c.length
      ? <><button type="button" className="b2" onClick={() => haz(() => descarta(x))}>Dejar lo suyo</button><button type="button" className="b1" onClick={() => haz(() => ponLoMio(x))}>Poner lo mío</button></>
      : <><button type="button" className="b2" onClick={() => ponQuita(true)}>Descartar</button><button type="button" className="b1" onClick={() => haz(() => reintenta(x.op.trabajo))}>Reintentar</button></>}>
      <Nota i="alerta" k="rojo">{x.mensaje || 'No se ha podido enviar'}</Nota>
      {c.length > 0 && <div className="choque">{c.map((y) => <Datos key={y.campo} l={[[x.op.tipo === 'tabla' ? `Lo de ${y.por}` : `${CAMBIA[y.campo] ?? y.campo}, lo de ${y.por}`, enTexto(y.campo, y.actual) || 'Vacío'], ['Lo tuyo', enTexto(y.campo, y.mio) || 'Vacío']]} />)}</div>}
      {e.ficha && !dentro && <button type="button" className="enl env-a" onClick={() => haz(() => abreEn(x.op.ap, x.op.trabajo))}>Abrir el trabajo</button>}
    </Hoja>
      {quita && <Pregunta t="¿Descartar este envío?" texto={`Se borra de este aparato${cuelga.length ? ', con lo demás de ese trabajo,' : ''} y no llegará a la oficina. No se puede deshacer.`} b="Descartar" haz={() => haz(async () => { for (const y of [...cuelga, x]) await descarta(y); })} cierra={() => ponQuita(false)} />}</>
  );
}
export function ListaEnvios({ solo, de }: { /** Solo los de una clase */ solo?: Situ | undefined; /** Solo los de un trabajo, desde su ficha */ de?: string }) {
  const s = useEstado(), l = useEnvios().filter((e) => !de || e.x.op.trabajo === de), [ver, ponVer] = useState(0), abierto = l.find((e) => e.x.orden === ver && e.k === 'mal'), viejo = l.length > 0 && Date.now() - Math.min(...l.map((e) => e.x.creado)) > 86_400_000;
  const grupo = (t: string, G: Uno[]) => G.length > 0 && <><h2 className="tit">{t}</h2><div className="filas envs">{G.map((e) => (
    <div className="per envi" key={e.x.orden}><span className={`cuad p-${SITU[e.k][1]}`}><Ic n={e.k === 'mal' ? 'alerta' : 'nube'} /></span>
      <span className="una"><b className="una">{e.que}</b><small className="una"><span className={`t-${SITU[e.k][1]}`}>{e.parado ? 'Espera al alta' : e.k === 'va' ? 'Enviando' : e.k === 'mal' ? 'Rechazado' : 'Por enviar'}</span> · {momentoCorto(e.x.op.momento)}</small>{e.nom && <small className="dosl">{e.nom}</small>}{e.k === 'mal' && <small className="dosl t-rojo">{e.x.conflictos?.length ? 'Otra persona lo cambió antes' : e.x.mensaje || 'No se ha podido enviar'}</small>}</span>
      {e.k === 'mal' && <button type="button" className="b2" aria-label={`Abrir: ${e.que}`} onClick={() => ponVer(e.x.orden)}>Abrir</button>}</div>))}</div></>;
  if (!l.length) return <div className="per envi"><span className="cuad p-verde"><Ic n="nubeok" /></span><span className="una"><b className="una">Todo enviado</b><small className="una">No queda nada en este aparato</small></span></div>;
  const G = l.filter((e) => !solo || e.k === solo);
  return (
    <>{viejo && <Nota i="alerta" k="ambar">Hay algo sin enviar desde ayer</Nota>}
      {solo && !G.length && <p className="nada">Ninguno ahora mismo</p>}
      {grupo('Hay que mirarlo', G.filter((e) => e.k === 'mal'))}{grupo(s.enLinea ? 'Salen solos' : 'Salen solos en cuanto haya conexión', G.filter((e) => e.k !== 'mal'))}
      <button type="button" className="b2 env-b" onClick={() => (s.enLinea ? void reintenta() : di('Sin conexión. Saldrán solos en cuanto vuelva', 'sinred'))}><Ic n="env" />Enviar ahora</button>
      {abierto && <Rechazado key={ver} e={abierto} dentro={!!de} cierra={() => ponVer(0)} />}</>
  );
}
/** La sección, con su total. */
export function Envios() {
  const l = useEnvios(), [solo, pon] = useState<Situ | ''>(''), v = l.some((e) => e.k === solo) ? solo : '';
  if (!l.length) return <Vacio i="nubeok" t="Todo enviado">No queda nada pendiente en este aparato.</Vacio>;
  return <><Total<Situ> n={l.length} t="Envíos" m={3} on={(k) => k === v} pon={(k) => pon(k === v ? '' : k)} limpia={() => pon('')} grupos={[{ l: (Object.keys(SITU) as Situ[]).map((k) => ({ k, n: l.filter((e) => e.k === k).length, t: SITU[k][0], c: SITU[k][1] })) }]} /><ListaEnvios solo={v || undefined} /></>;
}

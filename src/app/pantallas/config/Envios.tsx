// Configuración › Envíos: lo que aún no ha salido de este aparato y lo que se ha rechazado.
import { useEffect, useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { casillas, type Bloque } from '../../../comun/fichas.ts';
import { enTexto, esSuyo, NOMBRE_CAMPO, NOMBRE_PARTE, type TipoOp } from '../../../comun/operaciones.ts';
import { puede } from '../../../comun/permisos.ts';
import type { Envio } from '../../cola.ts';
import { direccion } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { callaToast, conRed, descarta, di, haSalido, lee, nuevoId, opera, oye, ponLoMio, quien, reintenta, trabajoEn, trae, useEstado, type Vista } from '../../nucleo.ts';
import { cierraHoja, Datos, Hoja, Nota, Pregunta, recuerda, Total, Trozos, Vacio } from '../../piezas.tsx';
import { CAMPO, capas, ruta, ve } from '../../ruta.ts';
import { Foto } from '../ficha/Fotos.tsx';
import { Grande } from '../ficha/Visor.tsx';
import { abreEn } from '../marco/estructura.ts';
import { apuntado, caben, enCasilla, enMensajes, enMetros, seguira } from './apuntado.ts';

/** Lo que se hizo; detrás va el número del trabajo. */
const QUE: Record<TipoOp, string> = { crear: 'Trabajo nuevo', editar: 'Datos de', estado: 'Estado de', completar: 'Completar', reabrir: 'Reabrir', resuelto: 'Fecha de resolución de', comentar: 'Mensaje en', borrarComentario: 'Mensaje borrado en', foto: 'Foto de', quitarFoto: 'Foto quitada de', sinFoto: 'Motivo sin foto de', responder: 'Respuesta de', baja: 'Baja de', recuperar: 'Recuperar', parte: 'Horas y nota de', gastar: 'Material de', tabla: 'Casillas de', pintar: 'Desbroce de' };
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
type Situ = 'mal' | 'espera' | 'va';
const SITU: Record<Situ, [t: string, c: string]> = { mal: ['Rechazados', 'rojo'], espera: ['Por enviar', 'ambar'], va: ['Enviando', 'azul'] };
/** Cada envío con su nombre y cómo va. */
function useEnvios() {
  const s = useEstado(), altas = new Set(s.envios.filter((x) => x.estado === 'rechazado' && x.op.tipo === 'crear').map((x) => x.op.trabajo));
  const altasDe = new Set(s.envios.filter((x) => x.op.tipo === 'crear').map((x) => x.op.trabajo)), varios = Object.keys(s.fichas).length > 1;
  return s.envios.map((x) => {
    const t = trabajoEn(x.op.trabajo, x.op.ap), nuevo = x.op.tipo === 'crear', num = t?.numero ?? x.numero, de = num ?? (altasDe.has(x.op.trabajo) ? 'un trabajo nuevo' : 'un trabajo'), parado = altas.has(x.op.trabajo), donde = sitio(t, x);
    const k: Situ = x.estado === 'rechazado' ? 'mal' : s.enLinea && !x.intentos && !parado ? 'va' : 'espera';
    return { x, t, k, num, que: nuevo ? QUE.crear : donde ? `${de.replace(/^u/, 'U')} · ${donde}` : `${QUE[x.op.tipo]} ${de}`, nom: [varios && (s.aeropuertos[x.op.ap]?.nombre ?? x.op.ap), (x.op.tipo === 'crear' ? x.op.datos.titulo : t?.titulo) || x.titulo], parado: parado && k !== 'mal', ficha: !nuevo && (!!t || x.op.ap !== s.ap) };
  });
}
type Uno = ReturnType<typeof useEnvios>[number];
const cosas = (n: number) => `${n} ${n === 1 ? 'cosa' : 'cosas'}`;
/** Una fila por trabajo con todo lo que no ha entrado, que así se lee y se resuelve de una vez. Aparte, lo que tiene su propia respuesta: un choque con otra persona y un trabajo nuevo. */
function enFilas(l: Uno[]): Uno[][] {
  const m = new Map<string, Uno[]>();
  for (const e of l) { const k = e.k === 'mal' && !e.x.conflictos?.length && e.x.op.tipo !== 'crear' ? e.x.op.trabajo : String(e.x.orden); m.set(k, [...(m.get(k) ?? []), e]); }
  return [...m.values()];
}
const nombreDe = (g: Uno[]) => (g.length > 1 ? `${g[0]!.num ?? 'Un trabajo'} · ${cosas(g.length)}` : g[0]!.que);
const NO_VA = 'No se ha podido enviar', motivoDe = (g: Uno[]) => [...new Set(g.map((e) => e.x.mensaje || NO_VA))].join('. ');
/** Vuelve a salir. Cómo ha ido lo dice el aviso de abajo; sin conexión no se sabrá hasta que vuelva. */
const manda = (f: () => unknown) => { void f(); if (!conRed()) di('Se enviará solo en cuanto haya conexión', 'nube'); };

/** Una de las fotos que no han llegado, en grande. */
function EnGrande({ l, i, pon, cierra }: { l: Uno[]; i: number; pon: (i: number) => void; cierra: () => void }) {
  const { op } = l[i]!.x, archivo = op.tipo === 'foto' ? op.datos.archivo : '', [url, ponUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => { let v = true; ponUrl(undefined); void direccion(op.trabajo, archivo, undefined, op.ap).then((u) => v && ponUrl(u)); return () => { v = false; }; }, [archivo]);
  return <Grande i={i} n={l.length} pie={momentoCorto(op.momento)} url={url} alt={`Foto ${i + 1} sin enviar`} falla={() => ponUrl(null)} pon={pon} cierra={cierra} />;
}
/** El rechazo llega antes que la lectura que lo explica: hasta pasados unos segundos, que el trabajo parezca abierto no quiere decir nada. */
const usaFirme = () => { const [si, pon] = useState(false); useEffect(() => { const t = setTimeout(() => pon(true), 5000); return () => clearTimeout(t); }, []); return si; };
/** Lo de un trabajo que no ha entrado: por qué, todo lo que se escribió y qué se puede hacer. Si ya lo admitiría, reintentar; si está cerrado, mandarlo como mensaje, que sí llega; si está de baja, recuperarlo antes. */
function Rechazado({ t, g, dentro, cierra }: { t: string; g: Uno[]; /** Se ve desde la ficha de ese trabajo */ dentro: boolean; cierra: () => void }) {
  const s = useEstado(), [quita, ponQuita] = useState(false), [ver, ponVer] = useState<number | null>(null), { x, ficha } = g[0]!, { ap, trabajo } = x.op, tr = trabajoEn(trabajo, ap), m = s.fichas[ap] ?? null, q = quien({ ...s, ap }), n = g.length, alta = x.op.tipo === 'crear', haz = (f: () => unknown) => { cierraHoja(); void f(); };
  // Lo cerrado hace días no va en las listas: se trae para saber cómo está.
  useEffect(() => { if (!tr && ap === s.ap && !alta) trae(trabajo); }, [!tr]);
  const fijo = g.some((e) => seguira(e.x.mensaje)), firme = usaFirme(), crudo = ap === s.ap ? s.crudos[trabajo] : undefined, van = crudo ? caben(crudo, g.map((e) => e.x.op), q) : 0, entra = alta || (crudo ? van > 0 && (firme || !fijo) : !fijo && !tr?.baja), deBaja = tr ? !!tr.baja : g.some((e) => /de baja$/.test(e.x.mensaje ?? '')), recupera = puede(m, 'planificar') || esSuyo(tr, q.uid);
  const fotos = g.filter((e) => e.x.op.tipo === 'foto'), textos = enMensajes(tr, g.map((e) => e.x.op)), habla = !entra && !!tr && !tr.baja && textos.length > 0 && puede(m, 'trabajar');
  const mensaje = async () => {
    let op: string | null = null;
    for (const texto of textos) if (!(op = await opera('comentar', trabajo, { comentario: nuevoId(), texto }, undefined, ap))) return;
    for (const e of g) if (!fotos.includes(e)) await descarta(e.x);
    // Si no lo admitiera tampoco, el mensaje queda aquí con todo dentro, y se avisa.
    const sale = conRed() ? await haSalido(op!) : 'no';
    if (sale === 'si') di('Mandado a la conversación', 'env'); else if (sale === 'no') di('Queda en la conversación. Se enviará solo', 'nube');
  }, copia = () => void navigator.clipboard.writeText([tr?.titulo || x.titulo, ...textos].filter(Boolean).join('\n')).then(() => di('Copiado', 'copiar'), () => di('No se ha podido copiar', 'alerta'));
  const reintentar = (c: string) => <button type="button" className={c} onClick={() => haz(() => manda(() => reintenta(trabajo)))}>Reintentar</button>;
  return (
    <><Hoja t={t} sub={g[0]!.nom.filter(Boolean).join(' · ')} c="auto" cierra={cierra} pie={<>{!entra && !habla && reintentar('b2')}<button type="button" className="b2" onClick={() => ponQuita(true)}>Descartar</button>{habla && <button type="button" className="b1" onClick={() => haz(mensaje)}>Mandar como mensaje</button>}{entra && reintentar('b1')}</>}>
      <Nota i="alerta" k="rojo">{motivoDe(g)}{deBaja ? (recupera ? '. Ábrelo y recupéralo; después pulsa Reintentar.' : '. Habla con la oficina: si lo recupera, pulsa Reintentar.') : entra ? fijo && (van < n ? '. Una parte ya se puede enviar: pulsa Reintentar.' : '. Ahora sí se puede enviar: pulsa Reintentar.') : habla && '. Mándalo como mensaje y se leerá en su conversación.'}</Nota>
      <ul className="env-l" aria-label="Lo que has apuntado">{g.flatMap((e) => apuntado(tr, e.x.op).map(([que, valor], i) => { const f = fotos.indexOf(e); return <li key={`${e.x.orden}-${i}`}><b>{que}</b><span>{momentoCorto(e.x.op.momento)}</span>{f >= 0 && e.x.op.tipo === 'foto' ? <Foto t={trabajo} f={{ por: q.uid, nombre: q.nombre, en: e.x.op.momento, archivo: e.x.op.datos.archivo, tipo: e.x.op.datos.tipo }} n={f + 1} abre={() => ponVer(f)} /> : <p className="saltos">{valor}</p>}</li>; }))}</ul>
      <div className="env-a">{textos.length > 0 && <button type="button" className="b2" onClick={copia}><Ic n="copiar" />Copiar</button>}{ficha && !dentro && <button type="button" className="b2" onClick={() => haz(() => abreEn(ap, trabajo))}><Ic n="doc" />Abrir el trabajo</button>}{habla && reintentar('b2')}</div>
    </Hoja>
      {ver !== null && fotos[ver] && <EnGrande l={fotos} i={ver} pon={ponVer} cierra={() => ponVer(null)} />}
      {quita && <Pregunta t={n > 1 ? `¿Descartar las ${n} cosas?` : '¿Descartar este envío?'} texto={`${n > 1 ? 'Se borran de este aparato y no llegarán' : 'Se borra de este aparato y no llegará'} a la oficina. No se puede deshacer.`} b="Descartar" haz={() => haz(async () => { for (const e of [...g].reverse()) await descarta(e.x); di('Descartado', 'borrar'); })} cierra={() => ponQuita(false)} />}</>
  );
}
/** Otra persona cambió lo mismo antes: lo suyo, lo mío y con cuál se queda. */
function Choque({ e, dentro, cierra }: { e: Uno; dentro: boolean; cierra: () => void }) {
  const { x } = e, c = x.conflictos ?? [], b = bloqueDe(e.t, x), K = b?.clase === 'tabla' ? casillas(b) : [], filas = new Set(c.map((y) => K.find((z) => z.k === y.campo)?.f.id)).size, haz = (f: () => unknown) => { cierraHoja(); void f(); };
  return (
    <Hoja t={e.que} sub={[...e.nom, momentoCorto(x.op.momento)].filter(Boolean).join(' · ')} c="auto" cierra={cierra} pie={<><button type="button" className="b2" onClick={() => haz(async () => { await descarta(x); di(`Se queda lo de ${c[0]!.por}`); })}>Dejar lo suyo</button><button type="button" className="b1" onClick={() => haz(() => manda(() => ponLoMio(x)))}>Poner lo mío</button></>}>
      <Nota i="alerta" k="rojo">{x.mensaje || NO_VA}</Nota>
      <div className="choque">{c.map((y) => {
        const z = K.find((w) => w.k === y.campo), op = x.op, valor = (v: unknown, mio?: boolean) => (op.tipo === 'pintar' ? enMetros(mio ? op.datos : (e.t?.pasada ?? undefined)) : z ? enCasilla(z.c, v) : enTexto(y.campo, v) && `${enTexto(y.campo, v)}${op.tipo === 'responder' && b?.unidad && typeof v === 'number' ? ` ${b.unidad}` : ''}`) || 'Vacío';
        const que = z ? (filas > 1 ? `${z.f.a}, ${z.c.texto.toLowerCase()}` : z.c.texto) : op.tipo === 'tabla' ? '' : (CAMBIA[y.campo] ?? y.campo);
        return <Datos key={y.campo} l={[[que ? `${que}, lo de ${y.por}` : `Lo de ${y.por}`, valor(y.actual)], ['Lo tuyo', valor(y.mio, true)]]} />;
      })}</div>
      {e.ficha && !dentro && <div className="env-a"><button type="button" className="b2" onClick={() => haz(() => abreEn(x.op.ap, x.op.trabajo))}><Ic n="doc" />Abrir el trabajo</button></div>}
    </Hoja>
  );
}
export function ListaEnvios({ solo, de }: { /** Solo los de una clase */ solo?: Situ | undefined; /** Solo los de un trabajo, desde su ficha */ de?: string }) {
  const s = useEstado(), l = useEnvios().filter((e) => !de || e.x.op.trabajo === de), [ver, ponVer] = useState(0), abierto = enFilas(l).find((g) => g.some((e) => e.x.orden === ver && e.k === 'mal')), viejo = l.length > 0 && Date.now() - Math.min(...l.map((e) => e.x.creado)) > 86_400_000;
  // Aquí ya se ve: el aviso que ofrece «Ver» taparía la fila.
  useEffect(() => { if (lee().toast?.accion?.nombre === 'Ver') callaToast(); }, []);
  const grupo = (t: string, G: Uno[]) => G.length > 0 && <><h2 className="tit">{t}</h2><div className="filas envs">{enFilas(G).map((g) => { const e = g.at(-1)!, que = nombreDe(g); return (
    <div className="per envi" key={e.x.orden}><span className={`cuad p-${SITU[e.k][1]}`}><Ic n={e.k === 'mal' ? 'alerta' : 'nube'} /></span>
      <span className="una"><b className="dosl">{que}</b><Trozos l={[<span className={`t-${SITU[e.k][1]}`}>{e.parado ? 'Espera al alta' : e.k === 'va' ? 'Enviando' : e.k === 'mal' ? 'Rechazado' : 'Por enviar'}</span>, momentoCorto(e.x.op.momento)]} /><Trozos l={e.nom} />{e.k === 'mal' && <small className="dosl t-rojo">{e.x.conflictos?.length ? 'Otra persona lo cambió antes' : motivoDe(g)}</small>}</span>
      {e.k === 'mal' && <button type="button" className="b2" aria-label={`Abrir: ${que}`} onClick={() => ponVer(e.x.orden)}>Abrir</button>}</div>); })}</div></>;
  if (!l.length) return <div className="per envi"><span className="cuad p-verde"><Ic n="nubeok" /></span><span className="una"><b className="una">Todo enviado</b><small className="una">No queda nada en este aparato</small></span></div>;
  const G = l.filter((e) => !solo || e.k === solo);
  return (
    <>{viejo && <Nota i="alerta" k="ambar">Hay algo sin enviar desde ayer</Nota>}
      {solo && !G.length && <p className="nada">Ninguno ahora mismo</p>}
      {grupo('Hay que mirarlo', G.filter((e) => e.k === 'mal'))}{grupo(s.enLinea ? 'Salen solos' : 'Salen solos en cuanto haya conexión', G.filter((e) => e.k !== 'mal'))}
      <button type="button" className="b2 env-b" onClick={() => (s.enLinea ? void reintenta() : di('Sin conexión. Saldrán solos en cuanto vuelva', 'sinred'))}><Ic n="env" />Enviar ahora</button>
      {abierto && (abierto[0]!.x.conflictos?.length ? <Choque key={ver} e={abierto[0]!} dentro={!!de} cierra={() => ponVer(0)} />
        : <Rechazado key={ver} t={nombreDe(abierto)} g={abierto[0]!.x.op.tipo === 'crear' ? [...abierto, ...l.filter((e) => e.parado && e.x.op.trabajo === abierto[0]!.x.op.trabajo)] : abierto} dentro={!!de} cierra={() => ponVer(0)} />)}</>
  );
}
/** La sección, con su total. */
export function Envios() {
  const l = useEnvios(), [solo, pon] = useState<Situ | ''>(''), v = l.some((e) => e.k === solo) ? solo : '';
  if (!l.length) return <Vacio i="nubeok" t="Todo enviado">No queda nada pendiente en este aparato.</Vacio>;
  return <><Total<Situ> n={l.length} t="Envíos" m={3} on={(k) => k === v} pon={(k) => pon(k === v ? '' : k)} limpia={() => pon('')} grupos={[{ l: (Object.keys(SITU) as Situ[]).map((k) => ({ k, n: l.filter((e) => e.k === k).length, t: SITU[k][0], c: SITU[k][1] })) }]} /><ListaEnvios solo={v || undefined} /></>;
}

/* ---------- Avisar de lo rechazado ---------- */
// Una vez por cada cosa y cuando la cola termina, no una por envío. Lo que ya estaba rechazado al abrir la app no se repite; lo que se vuelve a mandar dice cómo ha ido.
let antes = lee().envios, reloj: ReturnType<typeof setTimeout>, bien = 0, vueltas = 0;
const nuevos = new Set<number>(), otraVez = new Set<number>();
function dilo() {
  const s = lee(), va = s.enLinea && s.envios.some((x) => x.estado === 'espera' && !x.intentos && !s.envios.some((y) => y.op.tipo === 'crear' && y.estado === 'rechazado' && y.op.trabajo === x.op.trabajo));
  // Espera a que acabe lo que está saliendo, unos segundos, y a que se vaya un aviso con «Deshacer».
  if (s.fase !== 'dentro' || (va && vueltas++ < 8) || (s.toast?.accion && s.toast.accion.nombre !== 'Ver')) { reloj = setTimeout(dilo, 700); return; }
  const n = nuevos.size, sigue = n > 0 && [...nuevos].every((o) => otraVez.has(o)), k = bien;
  for (const o of nuevos) otraVez.delete(o);
  nuevos.clear(); bien = vueltas = 0;
  // Quien lo mandaba y esperaba la respuesta ya lo ha dicho.
  if (/^No se ha aceptado/.test(s.toast?.texto ?? '')) return;
  // «Ver» no sale si ya se está viendo ni si hay una ventana abierta, que podría tener algo escrito.
  const ver = ruta()[0] === 'envios' || capas.some((c) => c.paso) ? undefined : { nombre: 'Ver', haz: () => { if (CAMPO.includes(ruta()[0] ?? '')) { recuerda('mas-ventana', 'envios'); ve('mas'); } else ve('envios'); } };
  if (n) di(k ? `Enviado. ${n === 1 ? 'Queda 1' : `Quedan ${n}`} sin enviar` : sigue ? `${n === 1 ? 'Sigue' : 'Siguen'} sin poderse enviar` : n === 1 ? '1 cambio no se ha podido enviar' : `${n} cambios no se han podido enviar`, 'alerta', ver);
  else if (k) di(k === 1 ? 'Enviado' : `${k} cambios enviados`, 'nubeok');
}
oye(() => {
  const s = lee(), l = s.envios, era = antes;
  if (l === era) return;
  antes = l;
  if (s.fase === 'fuera' || !s.yo && !l.length) { nuevos.clear(); otraVez.clear(); bien = 0; return; }
  for (const x of era) {
    const y = l.find((z) => z.orden === x.orden);
    if (y?.estado === x.estado) continue;
    if (y?.estado === 'rechazado') nuevos.add(x.orden); else { nuevos.delete(x.orden); if (y) otraVez.add(x.orden); else if (otraVez.delete(x.orden) && x.estado === 'espera') bien++; }
  }
  if (nuevos.size || bien) { clearTimeout(reloj); reloj = setTimeout(dilo, 700); }
});

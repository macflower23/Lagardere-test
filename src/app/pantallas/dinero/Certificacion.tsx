// Facturas › Certificación: lo de un mes, lo que falta para emitirla y su PDF. En qué grupo cae cada cosa se calcula: aquí no se mueve a mano.
import { where } from 'firebase/firestore';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { calcula, mesMas, tituloCert, vigente, type Catalogo, type Certificacion, type Contrato, type Cuenta, type Linea, type Obra, type Precios, type Problema } from '../../../comun/certificacion.ts';
import { eur, leeImporte, leeNumero, numero } from '../../../comun/dinero.ts';
import { diaDe, enCorto, nombreMes } from '../../../comun/fechas.ts';
import type { Importe } from '../../../comun/importes.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { logoBytes } from '../../logo.ts';
import { di, nuevoId, puedo, trabajo, useEstado } from '../../nucleo.ts';
import { aLaPar, aLoMal, Busca, Campo, capaCierra, Chip, cierraHoja, cuantos, enPuestos, Et, Eur, Fact, Fallida, Fase, Formulario, Hoja, Hueco, ListaLarga, llano, Meses, Nadie, NoCoincide, Nota, PasoL, Pregunta, Puestos, QUIETO, Sugiere, useRecuerdo, VentanaFiltros, type Filtros, type FiltroF } from '../../piezas.tsx';
import { abre, ve } from '../../ruta.ts';
import { manda, useDoc, useLista } from '../../vivo.ts';
import { tomaPedido, usaOrden } from '../comun.tsx';
import { baja } from '../ficha/Documento.tsx';
import { cambiaImporte, enCaja } from '../ficha/Economica.tsx';
import { usaCrear } from '../marco/Crear.tsx';
import { CajaEuros } from './CajaEuros.tsx';
import { VACIA } from './Contrato.tsx';

const MALIMP = 'Escribe el importe así: 1234,50';
/** El total cuenta hasta su nuevo valor, para que se vea que ha cambiado. */
function Suma({ v }: { v: number }) {
  const [x, pon] = useState(v), antes = useRef(v);
  useEffect(() => {
    const a = antes.current; antes.current = v;
    if (a === v || QUIETO.matches) return pon(v);
    let k = 0; const t0 = performance.now(), paso = (t: number) => { const p = Math.min(1, (t - t0) / 450); pon(Math.round(a + (v - a) * (1 - (1 - p) ** 3))); if (p < 1) k = requestAnimationFrame(paso); };
    k = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(k);
  }, [v]);
  return <b id="tot" aria-label={eur(v)}>{eur(x)}</b>;
}

/* ---------- Lo que entra en el mes ---------- */
type Clase = 'fijo' | 'penalizacion' | 'regularizacion' | 'incidencias' | 'preventivos' | 'obra';
/** Una tarjeta. `falta`: por qué no se puede emitir todavía. */
interface Cosa { id: string; clase: Clase; falta: '' | 'precio' | 'importe' | 'aprobacion'; ref: string; t: string; et: ReactNode; chips: ReactNode; importe: string | null; trabajo?: string; sitio: string }
/** De qué clases es cada celda del total. */
const CELDA: Record<string, Clase[]> = { fijo: ['fijo', 'penalizacion', 'regularizacion'], material: ['incidencias', 'preventivos'], obras: ['obra'] };
const CAMPOS: FiltroF[] = [{ k: 'clase', t: 'Concepto', ops: [['', 'Todos'], ['fijo', 'Importe fijo'], ['penalizacion', 'Penalizaciones'], ['regularizacion', 'Regularizaciones'], ['incidencias', 'Material de incidencias'], ['preventivos', 'Material de preventivos'], ['obra', 'Obras menores']] }, { k: 'precio', t: 'Solo sin precio o importe' }, { k: 'aprobacion', t: 'Solo obras sin aprobar' }];
const cumple = (x: Cosa, f: Filtros) => (!f.clase || x.clase === f.clase) && (!f.precio || x.falta === 'precio' || x.falta === 'importe') && (!f.aprobacion || x.falta === 'aprobacion');
const NADA = { celda: '', q: '', f: {} as Filtros };
const porRef = (a: Cosa, b: Cosa) => a.ref.localeCompare(b.ref, 'es', { numeric: true });
const mesSolo = (m: string) => nombreMes(m).split(' ')[0]!.toLowerCase();
type Ed = { que: 'numero' } | { que: 'ajuste'; id: string; tipo: 'penalizacion' | 'regularizacion' } | { que: 'linea'; id: string } | { que: 'reabrir' } | { que: 'emitir' } | null;

/** El hueco de los dos botones, para que nada se mueva al llegar. */
const DosHuecos = () => <><span className="hue" /><span className="hue" /></>;
const Cargando = () => <Hueco c="hue-f" altos={[98, 58, 66, 48, 118, 118, 118]} />;
function Mes({ mes, pon, contrato, precios, catalogo }: { mes: string; pon: (m: string) => void; contrato: Contrato | null; precios: Precios; catalogo: Catalogo | null }) {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, certs = useLista<Certificacion>(`certs-${s.ap}`, `${R}/certificaciones`), ts = useLista<Trabajo>(`cobrar-${s.ap}`, `${R}/trabajos`, where('modulo', '==', 'incidencias'), where('porCobrar', '==', true)), im = useLista<Importe>(`impv-${s.ap}`, `${R}/importes`, where('vivo', '==', true));
  const [ed, ponEd] = useState<Ed>(null), [va, ponVa] = useState<'' | 'pdf' | 'emitir' | 'reabrir'>(''), [mal, ponMal] = useState(''), [ver, ponVer] = useState(false), [filtra, ponFiltra] = useState(false), [precio, ponPrecio] = useState(''), [e, ponE] = useRecuerdo('en-certificacion', NADA), [pleg, ponPleg] = useRecuerdo<number[]>('pleg-certificacion', []), franja = useRef<HTMLElement>(null);
  useEffect(() => { ponVer(false); ponMal(''); ponPrecio(''); }, [mes]);
  const cert = certs.d?.find((c) => c.id === mes) ?? null, importes = useMemo(() => Object.fromEntries((im.d ?? []).map((i) => [i.id, i])), [im.d]), listo = !!(certs.d && ts.d && im.d), fallo = certs.mal || ts.mal || im.mal;
  const borr = useMemo(() => calcula({ mes, cert, contrato, precios, trabajos: ts.d ?? [], importes, emitidos: new Set((certs.d ?? []).filter((c) => c.estado === 'emitida').map((c) => c.id)) }), [mes, cert, contrato, precios, ts.d, importes, certs.d]);
  const em = cert?.emision, c: Cuenta = em?.cuenta ?? borr.cuenta, pr: Problema[] = em ? [] : borr.problemas, t = c.totales, ant = certs.d?.find((x) => x.id === mesMas(mes, -1))?.emision?.cuenta.totales.total;
  const plan = puedo('planificar', s), edita = listo && !em && plan, v = cert?.version ?? 0, sig = mesMas(mes, 1), cambia = (cambio: unknown, hecho?: string) => manda('certificacion/guardar', { mes, version: v, cambio }, hecho);
  usaCrear(edita ? [
    { i: 'menos', t: 'Penalización', s: 'Se resta del importe fijo', haz: () => ponEd({ que: 'ajuste', id: nuevoId(), tipo: 'penalizacion' }) }, { i: 'euro', t: 'Regularización', s: 'Suma o resta al importe fijo', haz: () => ponEd({ que: 'ajuste', id: nuevoId(), tipo: 'regularizacion' }) },
    { i: 'caja', t: 'Material de preventivos', s: 'El que no sale de una incidencia', haz: () => ponEd({ que: 'linea', id: nuevoId() }) }] : []);

  const sitio = (id: string | undefined) => (id ? (ts.d?.find((x) => x.id === id) ?? trabajo(id, s))?.lugar ?? '' : ''), de = (q: Problema['que'], id: string) => pr.some((x) => x.que === q && ('linea' in x ? x.linea === id : 'trabajo' in x && x.trabajo === id));
  const deLinea = (l: Linea): Cosa => { const lu = sitio(l.trabajo); return { id: l.id, clase: l.trabajo ? 'incidencias' : 'preventivos', falta: !em && l.precio === null ? 'precio' : '', ref: l.ref || 'Sin número', t: l.nombre, et: <Et c="gr">MATERIAL</Et>, sitio: lu, importe: l.precio === null ? null : eur(l.importe), ...(l.trabajo && { trabajo: l.trabajo }),
    chips: <><Chip i="caja">{l.precio === null ? `${numero(l.cantidad)} ${l.cantidad === 1 ? 'unidad' : 'unidades'}` : `${numero(l.cantidad)} × ${eur(l.precio)}`}</Chip>{lu && <Chip i="lugar">{lu}</Chip>}</> }; };
  const deObra = (o: Obra): Cosa => { const lu = sitio(o.trabajo), sin = de('importe', o.trabajo); return { id: o.trabajo, clase: 'obra', falta: sin ? 'importe' : de('aprobacion', o.trabajo) ? 'aprobacion' : '', ref: o.ref || 'Sin número', t: o.nombre, et: <Et c="gr">OBRA MENOR</Et>, sitio: lu, importe: sin ? null : eur(o.importe), trabajo: o.trabajo,
    chips: <><Chip i="sello">{o.aprobada ? 'Aprobada' : o.excepcion ? 'Con motivo' : 'Sin aprobar'}</Chip>{lu && <Chip i="lugar">{lu}</Chip>}</> }; };
  const sinFijo = pr.some((x) => x.que === 'fijo'), C: Cosa[] = [{ id: 'fijo', clase: 'fijo', falta: sinFijo ? 'importe' : '', ref: 'Contrato', t: 'Importe fijo mensual', et: <Et c="az">FIJO</Et>, chips: <Chip i="plan">{nombreMes(mes)}</Chip>, importe: sinFijo ? null : eur(t.fijo), sitio: '' },
    ...c.ajustes.map((a): Cosa => ({ id: a.id, clase: a.tipo, falta: '', ref: 'Contrato', t: a.concepto, et: <Et c={a.tipo === 'penalizacion' ? 'sin' : 'az'}>{a.tipo === 'penalizacion' ? 'PENALIZACIÓN' : 'REGULARIZACIÓN'}</Et>, chips: <Chip i="plan">{`1 × ${eur(a.importe)}`}</Chip>, importe: eur(a.importe), sitio: '' })), ...c.obras.map(deObra), ...c.material.map(deLinea)];
  const q = llano(e.q.trim()), V = C.filter((x) => (!e.celda || CELDA[e.celda]!.includes(x.clase)) && cumple(x, e.f) && llano(`${x.ref} ${x.t} ${x.sitio}`).includes(q)), limpia = () => ponE(NADA);
  usaOrden([...V.filter((x) => x.falta).sort(porRef), ...V.filter((x) => !x.falta)].flatMap((x) => x.trabajo ?? []).filter((x, i, l) => l.indexOf(x) === i));
  if (fallo) return <><Cabeza mes={mes} pon={pon} nota="Sin datos" /><Fallida t="No se ha podido cargar">Con datos a medias el total sería falso, así que no se enseña. Comprueba la conexión.</Fallida></>;
  if (!listo) return <><Cabeza mes={mes} pon={pon}><DosHuecos /></Cabeza><Cargando /></>;

  /* ---------- Lo que se hace ---------- */
  const pdf = async () => {
    if (va) return; ponVa('pdf');
    try {
      const m = await import('../../../comun/documentos.ts'), x = em ?? { por: '', nombre: '', en: new Date().toISOString(), cuenta: c, expediente: contrato?.expediente ?? '', empresa: contrato?.empresa ?? VACIA, cliente: contrato?.cliente ?? VACIA };
      baja(new Blob([await m.pdfCertificacion(x, cert?.numero ?? '', await logoBytes(), !em) as BlobPart], { type: 'application/pdf' }), `${em ? '' : 'BORRADOR '}${tituloCert(mes)}.pdf`);
    } catch { di('No se ha podido crear el PDF. Vuelve a intentarlo', 'alerta'); }
    ponVa('');
  };
  /** Emitir y reabrir: el botón espera sin cambiar de sitio y, si no sale, el motivo se queda arriba. */
  const delicado = async (k: 'emitir' | 'reabrir', d: Record<string, unknown>, hecho: string) => { ponMal(''); ponVa(k); const m = await manda(`certificacion/${k}`, { mes, ...d }, hecho); ponVa(''); ponMal(m && `${k === 'emitir' ? 'No se ha emitido' : 'No se ha reabierto'}. ${m}`); if (!m) ponVer(false); };
  const avisa = async (f: Promise<string>, hecho: string, deshaz?: () => Promise<string>) => { const m = await f; if (m) di(m, 'alerta'); else di(hecho, 'ok', deshaz && { nombre: 'Deshacer', haz: () => void deshaz().then((x) => { if (x) di(x, 'alerta'); }) }); };
  const pasa = (id: string) => { const i = importes[id], w = i?.version ?? 0; return avisa(cambiaImporte(id, w, { que: 'mes', mes: sig, motivo: de('aprobacion', id) ? 'Sin aprobar todavía' : 'Se cobra al mes siguiente' }), `Pasa a ${nombreMes(sig).toLowerCase()}`, () => cambiaImporte(id, w + 1, { que: 'mes', mes: i?.mes ?? '', motivo: i?.motivoMes ?? '' })); };
  const quita = (x: Cosa) => { const que = x.clase === 'preventivos' ? 'linea' : 'ajuste', era = que === 'linea' ? cert!.lineas[x.id] : cert!.ajustes[x.id]; return avisa(cambia({ que, id: x.id, valor: null }), `${x.t}: quitado`, () => manda('certificacion/guardar', { ap: s.ap, mes, version: v + 1, cambio: { que, id: x.id, valor: era } })); };
  const ponPrecioDe = (x: string) => { ponE(NADA); ponPleg(pleg.filter((k) => k !== 1)); ponPrecio(x); };
  const guardaPrecio = (x: Cosa) => (p: number | null) => (x.trabajo ? cambiaImporte(x.trabajo, importes[x.trabajo]?.version ?? 0, { que: 'precio', gasto: x.id, precio: p }) : cambia({ que: 'linea', id: x.id, valor: { ...cert!.lineas[x.id]!, precio: p } }, 'Precio guardado'));
  // Con el teclado, al guardar el precio el cursor sigue en su tarjeta. Cambia de fase cuando llega lo guardado: por eso se insiste un poco.
  const sale = (id: string) => () => { ponPrecio(''); for (const ms of [60, 600, 1800]) setTimeout(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>(`.fact[data-k="${id}"] button`)?.focus({ preventScroll: true }); }, ms); };

  const abreDe = (x: Cosa) => (x.trabajo ? () => abre(x.trabajo!, 'economica') : x.clase === 'fijo' ? () => ve('contrato') : !edita ? undefined : x.clase === 'preventivos' ? () => ponEd({ que: 'linea', id: x.id }) : () => ponEd({ que: 'ajuste', id: x.id, tipo: x.clase as 'penalizacion' }));
  const b = (x: Cosa, n: string, haz: () => unknown) => <button type="button" className="b2" aria-label={`${n}: ${x.t}`} onClick={() => void haz()}>{n}</button>;
  const paso = (x: Cosa) => (x.clase === 'fijo' ? (x.falta ? b(x, 'Ir al contrato', () => ve('contrato')) : undefined) : !edita ? undefined
    : x.falta === 'precio' ? (precio === x.id ? <CajaEuros n={x.t} v={null} foco guarda={guardaPrecio(x)} fuera={sale(x.id)} /> : b(x, 'Poner precio', () => ponPrecio(x.id)))
      : x.falta ? b(x, x.falta === 'importe' ? 'Poner importe' : 'Ver obra', () => abre(x.trabajo!, 'economica')) : x.clase === 'obra' ? b(x, `Pasar a ${mesSolo(sig)}`, () => pasa(x.trabajo!)) : x.trabajo ? undefined : b(x, 'Quitar', () => quita(x)));
  const Carta = ({ x, k }: { x: Cosa; k: string }) => { const a = abreDe(x); return <Fact key={x.id} id={x.id} n={x.ref} {...(a && { abre: a })} k={k} arriba={x.et} t={x.t} chips={x.chips} eur={precio === x.id && x.falta ? <span className="cada-u">Por unidad</span> : <Eur v={x.importe} no={x.falta === 'precio' ? 'Sin precio' : 'Sin importe'} />} b={paso(x)} />; };
  const G = ([[1, 'Falta algo', 'ambar', V.filter((x) => !em && x.falta).sort(porRef), 'No falta nada'], [2, 'Lista para emitir', 'azul', V.filter((x) => !em && !x.falta), 'Todavía no hay nada listo'], [3, 'Emitida', 'verde', em ? V : [], 'Este mes no está emitido']] as const).filter(([i]) => !em || i === 3);

  const aj = ed?.que === 'ajuste' ? cert?.ajustes[ed.id] : undefined, n = pr.length, dif = ant === undefined ? null : t.total - ant, reap = cert?.reaperturas.at(-1), celdas = [['fijo', t.neto, 'Fijo', 'azul'], ['material', t.material, 'Material', 'nar'], ['obras', t.obras, 'Obras menores', 'verde']] as const;
  const resuelve = (x: Problema): [string, string, ReactNode] => {
    const o = (m: string, haz: () => unknown, que = '') => <button type="button" className="b2" key={m} {...(que && { 'aria-label': `${m}: ${que}` })} onClick={() => void haz()}>{m}</button>;
    if (x.que === 'fijo') return [`Importe fijo de ${mesSolo(mes)}`, 'Se pone en el contrato', o('Ir al contrato', () => ve('contrato'))];
    if (x.que === 'precio') return [x.nombre, 'Material sin precio', edita && o('Poner precio', () => ponPrecioDe(x.linea), x.nombre)];
    if (x.que === 'importe') return [x.nombre, 'Obra sin importe', o(edita ? 'Poner importe' : 'Ver obra', () => abre(x.trabajo, 'economica'), x.nombre)];
    return [x.nombre, 'Obra sin aprobar por AENA', <>{o('Ver obra', () => abre(x.trabajo, 'economica'), x.nombre)}{edita && o(`Pasar a ${mesSolo(sig)}`, () => pasa(x.trabajo), x.nombre)}</>];
  };
  const [ci, ck, ct]: [Icono, string, string] = em ? ['ok', 'verde', `Emitida el ${enCorto(diaDe(em.en))} por ${em.nombre}`] : n ? ['alerta', 'ambar', n === 1 ? 'Queda 1 cosa para emitir' : `Quedan ${n} cosas para emitir`] : ['ok', 'verde', 'Todo listo para emitir'];
  const quedan = `${n === 1 ? 'queda' : 'quedan'} ${n}`, emite = () => { if (va) return; if (!n) return ponEd({ que: 'emitir' }); ponVer(true); setTimeout(() => { franja.current?.scrollIntoView({ block: 'nearest' }); franja.current?.querySelector<HTMLElement>('.pasos button')?.focus({ preventScroll: true }); }, 0); };
  return (
    <><Cabeza mes={mes} pon={pon} nota={[cert?.numero && `N.º ${cert.numero}`, em ? 'Emitida' : 'Borrador'].filter(Boolean).join(' · ')}>
      <button type="button" className="b2" aria-busy={va === 'pdf'} aria-disabled={!!va && va !== 'pdf'} onClick={() => void pdf()}><Ic n="bajar" />{va === 'pdf' ? 'Creando…' : em ? 'PDF' : 'Borrador'}</button>
      {em ? puedo('reabrir', s) && <button type="button" className="b2" aria-busy={va === 'reabrir'} onClick={() => !va && ponEd({ que: 'reabrir' })}><Ic n="volver" />{va === 'reabrir' ? 'Reabriendo…' : 'Reabrir'}</button>
        : puedo('emitir', s) && <button type="button" className="b1" aria-busy={va === 'emitir'} aria-disabled={n > 0} {...(n > 0 && !va && { 'aria-label': `Emitir · ${quedan}` })} onClick={emite}><Ic n="sello" />{va === 'emitir' ? 'Emitiendo…' : <span>Emitir{n > 0 && <span className="faltan"> · {quedan}</span>}</span>}</button>}</Cabeza>
      {mal && <div role="alert"><Nota i="alerta" k="rojo">{mal}</Nota></div>}
      <section className="caja total dinero" aria-label="Total sin IVA"><button type="button" className="n" aria-label={`${eur(t.total)} total sin IVA, quitar filtros`} onClick={limpia}><Suma v={t.total} /><span>Total sin IVA</span></button>
        <div className="g"><div><div className="celdas" ref={aLaPar} role="group" aria-label="Filtrar" style={{ '--c': dif === null ? 3 : 4, '--m': 2 } as React.CSSProperties}>{celdas.map(([k, x, tt, col]) => <button type="button" className="cel" key={k} aria-pressed={e.celda === k} onClick={() => ponE({ ...e, celda: e.celda === k ? '' : k })}><b className={x ? `t-${col}` : ''}>{eur(x)}</b><span>{tt}</span></button>)}
          {dif !== null && <div className="cel quieta"><b>{dif > 0 ? '+ ' : ''}{eur(dif)}</b><span>Sobre {mesSolo(mesMas(mes, -1))}</span></div>}</div></div></div></section>
      <section className={`caja cierre-c p-${ck}`} ref={franja} aria-label="Para emitir"><button type="button" className="cierre" aria-expanded={ver} onClick={() => ponVer(!ver)}><Ic n={ci} /><span><b>{ct}</b></span><Ic n={ver ? 'arriba' : 'abajo'} /></button>
        {ver && <ul className="pasos">{pr.map((x, i) => { const [tt, sub, bs] = resuelve(x); return <PasoL key={i} ok={false} i="alerta" t={tt} s={sub}><span className="bts">{bs}</span></PasoL>; })}
          <PasoL ok={!!cert?.numero} i="doc" t="Número de certificación" s={cert?.numero || 'Sin número. Sale en el PDF'}><span className="bts">{edita && <button type="button" className="b2" onClick={() => ponEd({ que: 'numero' })}>{cert?.numero ? 'Cambiar' : 'Poner número'}</button>}</span></PasoL>
          {reap && <PasoL ok={false} i="volver" t={`Reabierta ${cert!.reaperturas.length === 1 ? 'una vez' : `${cert!.reaperturas.length} veces`}`} s={`El ${enCorto(diaDe(reap.en))} por ${reap.nombre}: ${reap.motivo}. Se había emitido por ${eur(reap.total)}`} />}</ul>}</section>
      <Busca hay={V.length} v={e.q} pon={(x) => ponE({ ...e, q: x })} que="Buscar en el mes…" n={cuantos(CAMPOS, e.f)} filtros={() => ponFiltra(true)} /><Puestos l={enPuestos(CAMPOS, e.f, (f) => ponE({ ...e, f }))} todo={limpia} />
      {!V.length ? <NoCoincide quita={limpia} /> : G.map(([i, tt, k, l, no]) => { const ab = !pleg.includes(i); return <section key={i} aria-label={tt}><h2><Fase i={i} t={tt} n={l.length} k={k} abierta={ab} toca={() => ponPleg(ab ? [...pleg, i] : pleg.filter((x) => x !== i))} /></h2>{ab && (l.length ? <ListaLarga l={l} paso={20} clave={JSON.stringify(['cert', mes, i, e, s.ap])} nombre={tt}>{(x) => Carta({ x, k })}</ListaLarga> : <Nadie>{no}</Nadie>)}</section>; })}
      {filtra && <VentanaFiltros campos={CAMPOS} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => C.filter((x) => (!e.celda || CELDA[e.celda]!.includes(x.clase)) && cumple(x, f) && llano(`${x.ref} ${x.t} ${x.sitio}`).includes(q)).length} cierra={() => ponFiltra(false)} />}
      {ed?.que === 'numero' && <Formulario t="Número de certificación" i="doc" b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'n', t: 'Número', v: cert?.numero ?? '', max: 40, opcional: true }]} haz={(x) => cambia({ que: 'numero', valor: x.n ?? '' }, 'Número guardado')} />}
      {ed?.que === 'ajuste' && <Formulario t={ed.tipo === 'penalizacion' ? 'Penalización' : 'Regularización'} i={ed.tipo === 'penalizacion' ? 'menos' : 'euro'} texto={ed.tipo === 'penalizacion' ? 'Se resta del importe fijo.' : 'Suma o, con un menos delante, resta.'} b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'c', t: 'Concepto', v: aj?.concepto ?? '', max: 160 }, { k: 'i', t: 'Importe', tipo: 'importe', v: aj ? enCaja(ed.tipo === 'penalizacion' ? Math.abs(aj.importe) : aj.importe) : '' }]}
        haz={async (x) => { const i = leeImporte(x.i ?? ''); return i === null || !i ? ['i', MALIMP] : cambia({ que: 'ajuste', id: ed.id, valor: { tipo: ed.tipo, concepto: x.c, importe: i } }, 'Guardado'); }} {...(aj && { otro: { b: 'Quitar', haz: () => cambia({ que: 'ajuste', id: ed.id, valor: null }, 'Quitado') } })} />}
      {ed?.que === 'linea' && <LineaMaterial id={ed.id} cert={cert} precios={precios} catalogo={catalogo} mes={mes} cambia={cambia} cierra={() => ponEd(null)} />}
      {ed?.que === 'emitir' && <Pregunta t={`¿Emitir por ${eur(t.total)}?`} texto={`${tituloCert(mes)}. Las líneas, los precios y el PDF quedan fijados.`} b="Emitir" haz={() => delicado('emitir', { version: v, total: t.total }, `Emitida por ${eur(t.total)}`)} cierra={() => ponEd(null)} />}
      {ed?.que === 'reabrir' && <Pregunta t="¿Reabrir la certificación?" texto="Lo emitido se guarda tal como está. Habrá que emitirla otra vez." motivo="Motivo" b="Reabrir" haz={(motivo) => delicado('reabrir', { motivo }, 'Certificación reabierta')} cierra={() => ponEd(null)} />}</>
  );
}
/** El mes y, a su derecha, el PDF y emitir o reabrir. */
const Cabeza = ({ mes, pon, nota = 'Cargando', children }: { mes: string; pon: (m: string) => void; nota?: string; children?: ReactNode }) => { const { hoy } = useEstado(); return <div className="fac-h"><Meses mes={mes} pon={pon} max={hoy.slice(0, 7)} hoy={hoy} nota={nota} />{children}</div>; };

/** Material que no sale de una incidencia: qué, cuánto y a cómo. Sin precio, vale el de la lista. */
function LineaMaterial({ id, cert, precios, catalogo, mes, cambia, cierra }: { id: string; cert: Certificacion | null; precios: Precios; catalogo: Catalogo | null; mes: string; cambia: (c: unknown, hecho?: string) => Promise<string>; cierra: () => void }) {
  const l = cert?.lineas[id], ini = { n: l?.nombre ?? '', c: l ? numero(l.cantidad) : '1', p: enCaja(l?.precio) }, [d, pon] = useState(ini), [mal, ponMal] = useState<[string, string]>(['', '']), [va, ponVa] = useState(false);
  const M = Object.entries(catalogo?.lista ?? {}).filter(([, x]) => !x.baja), m = M.find(([, x]) => llano(x.nombre) === llano(d.n.trim())), deLista = m ? vigente(precios[m[0]], `${mes}-31`) : null, falla = (k: string) => (mal[0] === k ? mal[1] : '');
  const escribe = (x: Partial<typeof d>) => { ponMal(['', '']); pon({ ...d, ...x }); }, lanza = async (valor: unknown, hecho: string) => { if (va) return; ponVa(true); const r = await cambia({ que: 'linea', id, valor }, hecho); ponVa(false); if (r) ponMal(['p', r]); else cierraHoja(); };
  const guarda = () => {
    const no = (k: string, m: string) => { ponMal([k, m]); aLoMal(); }, cantidad = leeNumero(d.c), precio = d.p.trim() ? leeImporte(d.p) : null;
    if (!d.n.trim()) return no('n', 'Escribe el material');
    if (!cantidad || cantidad < 0) return no('c', 'Escríbela así: 2\u00a0o\u00a01,5');
    if (d.p.trim() && (precio === null || precio < 0)) return no('p', MALIMP);
    void lanza({ nombre: d.n, cantidad, precio, ...(m && { material: m[0] }) }, 'Material guardado');
  };
  return (
    <Hoja t="Material de preventivos" sub={nombreMes(mes)} c="auto" cierra={cierra} sucia={JSON.stringify(d) !== JSON.stringify(ini)} pie={<>{l ? <button type="button" className="b2" onClick={() => void lanza(null, 'Línea quitada')}><Ic n="borrar" />Quitar</button> : <button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button>}<button type="button" className="b1" aria-busy={va} onClick={guarda}>{va ? 'Guardando' : 'Guardar'}</button></>}>
      <div className="form"><Sugiere t="Material" v={d.n} pon={(n) => escribe({ n })} busca={(x) => M.map(([, y]) => y.nombre).filter((y) => llano(y).includes(llano(x)) && y !== x)} elige={(n) => escribe({ n })} texto={(x) => x} mal={falla('n')} />
        <div className="par"><Campo t="Cantidad" mal={falla('c')}>{(k) => <input id={k} inputMode="decimal" autoComplete="off" aria-invalid={mal[0] === 'c'} value={d.c} onChange={(x) => escribe({ c: x.target.value })} />}</Campo><Campo t="Precio por unidad" mal={falla('p')}>{(k) => <span className="unid"><input id={k} inputMode="decimal" autoComplete="off" aria-invalid={mal[0] === 'p'} value={d.p} placeholder={enCaja(deLista)} onChange={(x) => escribe({ p: x.target.value })} /><b>€</b></span>}</Campo></div>
        <Nota i="info">{deLista !== null && !d.p.trim() ? `Vale el precio de la lista: ${eur(deLista)}.` : 'Sin precio, vale el de la lista. Si no lo tiene, habrá que ponerlo antes de emitir.'}</Nota></div></Hoja>
  );
}

export function Certificaciones() {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, act = s.hoy.slice(0, 7), [mes, ponMes] = useRecuerdo('mes-certificacion', act);
  // El mes elegido sigue ahí al volver de Precios o del contrato. Quien llega desde otra pantalla a por uno, ve ese.
  useLayoutEffect(() => { const x = tomaPedido(); if (x) ponMes(x); }, []);
  const ct = useDoc<Contrato>(`${R}/reservado/contrato`), pr = useDoc<{ precios: Precios }>(`${R}/reservado/precios`), cat = useDoc<Catalogo>(`${R}/config/materiales`), listo = ct.d !== undefined && pr.d !== undefined && cat.d !== undefined;
  if (ct.mal || pr.mal || cat.mal) return <><Cabeza mes={mes} pon={ponMes} nota="Sin datos" /><Fallida t="No se ha podido cargar">Con datos a medias el total sería falso, así que no se enseña. Comprueba la conexión.</Fallida></>;
  return listo ? <Mes mes={mes} pon={ponMes} contrato={ct.d!} precios={pr.d?.precios ?? {}} catalogo={cat.d!} /> : <><Cabeza mes={mes} pon={ponMes}><DosHuecos /></Cabeza><Cargando /></>;
}

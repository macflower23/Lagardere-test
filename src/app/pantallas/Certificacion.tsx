import { where } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { calcula, diferencia, EMPRESA, mesMas, tituloCert, vigente, type Catalogo, type Certificacion, type Contrato, type Cuenta, type Empresa, type Linea, type Obra, type Precios, type Problema } from '../../comun/certificacion.ts';
import { eur, leeImporte, leeNumero, numero } from '../../comun/dinero.ts';
import { diaDe, enCorto, momentoCorto, nombreMes } from '../../comun/fechas.ts';
import type { Importe } from '../../comun/importes.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { logoBytes } from '../logo.ts';
import { di, nuevoId, puedo, trabajo, useEstado } from '../nucleo.ts';
import { Apt, Campo, Datos, Formulario, Hoja, HuecoPc, llano, Meses, Pil, Pregunta, QUIETO, Seg, Sugiere, Vacio, type CampoF } from '../piezas.tsx';
import { manda, mandaYa, useDoc, useLista } from '../vivo.ts';
import { baja } from './Documento.tsx';
import { CajaPrecio, cambiaImporte, Economia, enCaja } from './Economia.tsx';
import { Barra, Buscador } from './Oficina.tsx';
import { tomaPedido } from './Inicio.tsx';

const MALIMP = 'Escribe el importe así: 1234,50';
/** El total cuenta hasta su nuevo valor, para que se vea que ha cambiado. */
function Total({ v }: { v: number }) {
  const [x, pon] = useState(v), antes = useRef(v);
  useEffect(() => {
    const a = antes.current; antes.current = v;
    if (a === v || QUIETO.matches) return pon(v);
    let k = 0; const t0 = performance.now(), paso = (t: number) => { const p = Math.min(1, (t - t0) / 450); pon(Math.round(a + (v - a) * (1 - (1 - p) ** 3))); if (p < 1) k = requestAnimationFrame(paso); };
    k = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(k);
  }, [v]);
  return <strong id="tot" aria-label={eur(v)}>{eur(x)}</strong>;
}
const Bloque = ({ i, t, v, children, pie }: { i: Icono; t: string; v: number; children: ReactNode; pie?: ReactNode }) => (
  <section className="tar blo"><div className="sec"><Tile n={i} /><h2>{t}</h2><b>{eur(v)}</b></div>
    <table className="cifras"><colgroup><col /><col style={{ width: 96 }} /><col style={{ width: 184 }} /><col style={{ width: 128 }} /></colgroup><thead className="oculto"><tr><th>Concepto</th><th>Referencia</th><th>Detalle</th><th>Importe</th></tr></thead><tbody>{children}</tbody></table>{pie && <div className="mete-l">{pie}</div>}</section>
);
const Linea4 = ({ n, r, d, v, abre }: { n: string; r: string; d: ReactNode; v: ReactNode; abre?: (() => void) | undefined }) => <tr><td>{abre ? <button className="celda" onClick={abre}>{n}</button> : n}</td><td>{r}</td><td>{d}</td><td>{v}</td></tr>;

type Ed = { que: 'numero' } | { que: 'ajuste'; id: string; tipo: 'penalizacion' | 'regularizacion' } | { que: 'linea'; id: string } | { que: 'reabrir' } | { que: 'emitir' } | null;
function Mes({ mes, contrato, precios, catalogo }: { mes: string; contrato: Contrato | null; precios: Precios; catalogo: Catalogo | null }) {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, certs = useLista<Certificacion>(`certs-${s.ap}`, `${R}/certificaciones`), ts = useLista<Trabajo>(`cobrar-${s.ap}`, `${R}/trabajos`, where('modulo', '==', 'incidencias'), where('porCobrar', '==', true)), im = useLista<Importe>(`impv-${s.ap}`, `${R}/importes`, where('vivo', '==', true));
  const [ed, ponEd] = useState<Ed>(null), [va, ponVa] = useState(false), [ver, ponVer] = useState<string | null>(null);
  const cert = certs.d?.find((c) => c.id === mes) ?? null, importes = useMemo(() => Object.fromEntries((im.d ?? []).map((i) => [i.id, i])), [im.d]);
  const borr = useMemo(() => calcula({ mes, cert, contrato, precios, trabajos: ts.d ?? [], importes, emitidos: new Set((certs.d ?? []).filter((c) => c.estado === 'emitida').map((c) => c.id)) }), [mes, cert, contrato, precios, ts.d, importes, certs.d]);
  if (certs.mal || ts.mal || im.mal) return <Vacio i="sinred" t="No se ha podido cargar">Con datos a medias el total sería falso, así que no se enseña. Comprueba la conexión.</Vacio>;
  if (!certs.d || !ts.d || !im.d) return <HuecoPc />;
  const em = cert?.emision, c: Cuenta = em?.cuenta ?? borr.cuenta, pr: Problema[] = em ? [] : borr.problemas, t = c.totales, ant = certs.d.find((x) => x.id === mesMas(mes, -1))?.emision?.cuenta.totales.total;
  const edita = !em && puedo('planificar', s), v = cert?.version ?? 0, cambia = (cambio: unknown, hecho?: string) => manda('certificacion/guardar', { mes, version: v, cambio }, hecho);
  const pdf = async () => {
    if (va) return; ponVa(true);
    try {
      const m = await import('../../comun/documentos.ts'), e = em ?? { por: '', nombre: '', en: new Date().toISOString(), cuenta: c, expediente: contrato?.expediente ?? '', empresa: contrato?.empresa ?? VACIA, cliente: contrato?.cliente ?? VACIA };
      baja(new Blob([await m.pdfCertificacion(e, cert?.numero ?? '', await logoBytes(), !em) as BlobPart], { type: 'application/pdf' }), `${em ? '' : 'BORRADOR '}${tituloCert(mes)}.pdf`);
    } catch { di('No se ha podido crear el PDF. Vuelve a intentarlo', 'alerta'); }
    ponVa(false);
  };
  const deLinea = (l: Linea) => {
    const mia = !l.trabajo, x = l.trabajo ? importes[l.trabajo] : undefined;
    const guarda = (p: number | null) => (mia ? cambia({ que: 'linea', id: l.id, valor: { ...cert!.lineas[l.id]!, precio: p } }) : cambiaImporte(l.trabajo!, x?.version ?? 0, { que: 'precio', gasto: l.id, precio: p }));
    return <Linea4 key={l.id} n={l.nombre} r={l.ref} abre={mia ? (edita ? () => ponEd({ que: 'linea', id: l.id }) : undefined) : () => ponVer(l.trabajo!)} d={l.precio === null && edita ? <label>{numero(l.cantidad)} × <CajaPrecio n={l.nombre} v={null} guarda={guarda} /></label> : l.precio === null ? numero(l.cantidad) : `${numero(l.cantidad)} × ${eur(l.precio)}`} v={l.precio === null ? edita ? <b className="mal">Falta precio</b> : 'Sin importe' : eur(l.importe)} />;
  };
  const deObra = (o: Obra) => <Linea4 key={o.trabajo} n={o.nombre} r={o.ref} abre={() => ponVer(o.trabajo)} d={o.aprobada ? <Pil c="verde">Aprobada</Pil> : o.excepcion ? <Pil c="ambar">Con motivo</Pil> : <Pil c="rojo">Sin aprobar</Pil>} v={eur(o.importe)} />;
  const n = (q: Problema['que']) => pr.filter((x) => x.que === q), sin = n('precio'), imp = n('importe'), apr = n('aprobacion'), sig = mesMas(mes, 1);
  const Rev = ({ l, si, uno, varios, b, haz }: { l: Problema[]; si: string; uno: string; varios: string; b: string; haz: () => void }) => <li className={l.length ? 'no' : 'si'}><Ic n={l.length ? 'alerta' : 'ok'} /><span>{!l.length ? si : l.length === 1 ? uno : `${l.length} ${varios}`}</span>{l.length > 0 && <button className="b2" onClick={haz}>{b}</button>}</li>;
  const irPrecio = () => { const x = document.querySelector<HTMLElement>('.blo .pr'); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); };
  const primero = (l: Problema[]) => { const x = l[0]; if (x && 'trabajo' in x && x.trabajo) ponVer(x.trabajo); };
  const aj = ed?.que === 'ajuste' ? cert?.ajustes[ed.id] : undefined, tr = ver ? (ts.d.find((x) => x.id === ver) ?? trabajo(ver, s)) : undefined;
  const totalN = t.total || 1;
  return (
    <><div className="mesa cert"><section className="lista" aria-label="Conceptos">
      <Bloque i="doc" t="Fijo" v={t.neto} pie={edita && <><button className="enlace" onClick={() => ponEd({ que: 'ajuste', id: nuevoId(), tipo: 'penalizacion' })}>Añadir penalización</button><button className="enlace" onClick={() => ponEd({ que: 'ajuste', id: nuevoId(), tipo: 'regularizacion' })}>Añadir regularización</button></>}>
        <Linea4 n="Importe fijo mensual" r="Contrato" d={`1 × ${eur(t.fijo)}`} v={pr.some((x) => x.que === 'fijo') ? <b className="mal">Sin poner</b> : eur(t.fijo)} />
        {c.ajustes.map((a) => <Linea4 key={a.id} n={a.concepto} r={a.tipo === 'penalizacion' ? 'Penaliza' : 'Regulariza'} abre={edita ? () => ponEd({ que: 'ajuste', id: a.id, tipo: a.tipo }) : undefined} d={`1 × ${eur(a.importe)}`} v={eur(a.importe)} />)}</Bloque>
      <Bloque i="caja" t="Material" v={t.material} pie={edita && <button className="enlace" onClick={() => ponEd({ que: 'linea', id: nuevoId() })}>Añadir material de preventivos</button>}>{c.material.map(deLinea)}{!c.material.length && <tr><td colSpan={4} className="nadie">Sin material este mes.</td></tr>}</Bloque>
      <Bloque i="obra" t="Obras menores" v={t.obras}>{c.obras.map(deObra)}{!c.obras.length && <tr><td colSpan={4} className="nadie">Sin obras este mes.</td></tr>}</Bloque></section>
      <aside className="tar det"><header><b>Total sin IVA</b><Pil c={em ? 'verde' : 'gris'}>{em ? 'Emitida' : 'Borrador'}</Pil></header><div className="cuerpo"><Total v={t.total} />
        <div className="partes" aria-hidden="true">{[t.neto, t.material, t.obras].map((x, i) => x > 0 && <i key={i} className={`q${i}`} style={{ flexGrow: x / totalN, flexBasis: 0 }} />)}</div>
        <Apt i="euro" t="Reparto" c="filas"><Datos l={[[<><i className="q0" />Fijo</>, eur(t.neto)], [<><i className="q1" />Material</>, eur(t.material)], [<><i className="q2" />Obras menores</>, eur(t.obras)], ant !== undefined && ['Mes anterior', diferencia(t.total - ant)]]} /></Apt>
        <Apt i="doc" t="Certificación" c="filas"><Datos l={[['Número', edita ? <button className="enl-t" onClick={() => ponEd({ que: 'numero' })}>{cert?.numero || 'Poner'}</button> : cert?.numero || 'Sin número'], em && ['Emitida por', em.nombre], em && ['Fecha', momentoCorto(em.en)], cert && cert.reaperturas.length > 0 && ['Reabierta', `${cert.reaperturas.length} ${cert.reaperturas.length === 1 ? 'vez' : 'veces'}, ${enCorto(diaDe(cert.reaperturas.at(-1)!.en))}`]]} /></Apt>
        {!em && <Apt i="ok" t={pr.length ? 'Antes de emitir' : 'Lista para emitir'} c="filas"><ul className="rev">
          <li className={n('fijo').length ? 'no' : 'si'}><Ic n={n('fijo').length ? 'alerta' : 'ok'} /><span>{n('fijo').length ? 'Falta el fijo en Contrato' : 'Fijo puesto'}</span></li>
          <Rev l={sin} si="Material con precio" uno="Falta un precio" varios="sin precio" b="Poner precio" haz={irPrecio} />
          <Rev l={imp} si="Obras con importe" uno="Obra sin importe" varios="obras sin importe" b="Ver obra" haz={() => primero(imp)} />
          <Rev l={apr} si="Obras aprobadas" uno="Obra sin aprobar" varios="sin aprobar" b={`A ${nombreMes(sig).split(' ')[0]!.toLowerCase()}`} haz={() => { const x = apr[0]; if (x?.que === 'aprobacion') void cambiaImporte(x.trabajo, importes[x.trabajo]?.version ?? 0, { que: 'mes', mes: sig, motivo: 'Sin aprobar todavía' }).then((m) => m ? di(m, 'alerta') : di(`Pasa a ${nombreMes(sig).toLowerCase()}`)); }} /></ul></Apt>}</div>
        <footer>{em ? <><button className="b1" disabled={va} onClick={() => void pdf()}><Ic n="bajar" />PDF</button>{puedo('reabrir', s) && <button className="b2" onClick={() => ponEd({ que: 'reabrir' })}>Reabrir</button>}</>
          : <>{puedo('emitir', s) && <button className="b1" disabled={pr.length > 0 || va} onClick={() => ponEd({ que: 'emitir' })}>{pr.length ? `Quedan ${pr.length}` : 'Emitir'}</button>}<button className="b2" disabled={va} onClick={() => void pdf()}><Ic n="bajar" />Borrador</button></>}</footer></aside></div>
      {ed?.que === 'numero' && <Formulario t="Número de certificación" b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'n', t: 'Número', v: cert?.numero ?? '', max: 40, opcional: true }]} haz={(x) => cambia({ que: 'numero', valor: x.n ?? '' })} />}
      {ed?.que === 'ajuste' && <Formulario t={ed.tipo === 'penalizacion' ? 'Penalización' : 'Regularización'} texto={ed.tipo === 'penalizacion' ? 'Se resta del importe fijo.' : 'Suma o, con un menos delante, resta.'} b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'c', t: 'Concepto', v: aj?.concepto ?? '', max: 160 }, { k: 'i', t: 'Importe', tipo: 'importe', v: aj ? enCaja(ed.tipo === 'penalizacion' ? Math.abs(aj.importe) : aj.importe) : '' }]}
        haz={async (x) => { const i = leeImporte(x.i ?? ''); return i === null || !i ? MALIMP : cambia({ que: 'ajuste', id: ed.id, valor: { tipo: ed.tipo, concepto: x.c, importe: i } }); }} {...(aj && { otro: { b: 'Quitar', haz: () => cambia({ que: 'ajuste', id: ed.id, valor: null }) } })} />}
      {ed?.que === 'linea' && <LineaMaterial id={ed.id} cert={cert} precios={precios} catalogo={catalogo} mes={mes} cambia={cambia} cierra={() => ponEd(null)} />}
      {ed?.que === 'emitir' && <Pregunta t={`¿Emitir por ${eur(t.total)}?`} texto={`${tituloCert(mes)}. Las líneas, los precios y el PDF quedan fijados.`} b="Emitir" haz={async () => { ponVa(true); if (await mandaYa('certificacion/emitir', { mes, version: v, total: t.total })) di(`Emitida por ${eur(t.total)}`); ponVa(false); }} cierra={() => ponEd(null)} />}
      {ed?.que === 'reabrir' && <Pregunta t="¿Reabrir la certificación?" texto="Lo emitido se guarda tal como está. Habrá que emitirla otra vez." motivo="Motivo" b="Reabrir" haz={(motivo) => mandaYa('certificacion/reabrir', { mes, motivo }, 'Certificación reabierta')} cierra={() => ponEd(null)} />}
      {tr && <Hoja t={tr.titulo} sub={`${tr.numero} · Importes`} cierra={() => ponVer(null)}><Economia t={tr} /></Hoja>}</>
  );
}
const VACIA = Object.fromEntries(Object.keys(EMPRESA).map((k) => [k, ''])) as unknown as Empresa;
function LineaMaterial({ id, cert, precios, catalogo, mes, cambia, cierra }: { id: string; cert: Certificacion | null; precios: Precios; catalogo: Catalogo | null; mes: string; cambia: (c: unknown, hecho?: string) => Promise<string>; cierra: () => void }) {
  const l = cert?.lineas[id], M = Object.entries(catalogo?.lista ?? {}).filter(([, x]) => !x.baja), [n, ponN] = useState(l?.nombre ?? ''), [c, ponC] = useState(l ? numero(l.cantidad) : '1'), [p, ponP] = useState(enCaja(l?.precio)), [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  const m = M.find(([, x]) => llano(x.nombre) === llano(n.trim())), deLista = m ? vigente(precios[m[0]], `${mes}-31`) : null;
  const fin = (r: string) => { ponVa(false); if (r) ponMal(r); else document.querySelector<HTMLElement>('.ficha .red')?.click(); };
  const guarda = () => {
    const cantidad = leeNumero(c), precio = p.trim() ? leeImporte(p) : null;
    if (!n.trim()) return ponMal('Escribe el material');
    if (!cantidad || cantidad < 0) return ponMal('La cantidad no es válida');
    if (p.trim() && precio === null) return ponMal(MALIMP);
    ponVa(true);
    void cambia({ que: 'linea', id, valor: { nombre: n, cantidad, precio, ...(m && { material: m[0] }) } }).then(fin);
  };
  return (
    <Hoja t="Material de preventivos" sub={nombreMes(mes)} cierra={cierra} pie={<button className="b1" disabled={va} onClick={guarda}><Ic n="ok" />Guardar</button>}>
      <Apt i="caja" t="Material"><Sugiere t="Material" v={n} pon={(v) => { ponN(v); ponMal(''); }} busca={(v) => M.map(([, x]) => x.nombre).filter((x) => llano(x).includes(llano(v)) && x !== v)} elige={ponN} texto={(x) => x} />
        <div className="dos"><Campo t="Cantidad">{(k) => <input id={k} inputMode="decimal" autoComplete="off" value={c} onChange={(e) => ponC(e.target.value)} />}</Campo><Campo t="Precio">{(k) => <span className="unid"><input id={k} inputMode="decimal" autoComplete="off" value={p} placeholder={deLista === null ? '' : enCaja(deLista)} onChange={(e) => ponP(e.target.value)} /><b>€</b></span>}</Campo></div>
        {deLista !== null && !p.trim() && <p className="que">Se usa el precio de la lista: {eur(deLista)}.</p>}{mal && <p className="mal" role="alert">{mal}</p>}</Apt>
      {l && <div className="gestion"><button className="b2" disabled={va} onClick={() => { ponVa(true); void cambia({ que: 'linea', id, valor: null }).then(fin); }}><Ic n="borrar" />Quitar la línea</button></div>}</Hoja>
  );
}

function Lista({ catalogo, precios }: { catalogo: Catalogo | null; precios: Precios }) {
  const s = useEstado(), plan = puedo('planificar', s), [q, ponQ] = useState(''), [ed, ponEd] = useState<string | null>(null), L = Object.entries(catalogo?.lista ?? {}).filter(([, x]) => !x.baja).sort(([, a], [, b]) => a.nombre.localeCompare(b.nombre, 'es')), V = L.filter(([, x]) => llano(x.nombre).includes(llano(q.trim())));
  const x = ed ? catalogo?.lista[ed] : undefined, h = ed ? precios[ed] : undefined;
  return (
    <><div className="barrita"><Buscador v={q} pon={ponQ} que="Buscar material" />{plan && <button className="b1" onClick={() => ponEd('')}><Ic n="mas" />Nuevo material</button>}</div>
      <div className="gente suelta">{V.map(([k, m]) => { const p = vigente(precios[k], s.hoy), u = precios[k]?.filter((y) => y.desde <= s.hoy).at(-1); return <button key={k} className="tar it b-verde baja2" onClick={() => plan && ponEd(k)}><Tile n="caja" c="p" /><span className="l1 sola"><strong>{m.nombre}</strong></span><b className="precio">{p === null ? 'Sin precio' : eur(p)}</b><span className="l2 una"><span className="chip"><Ic n="plan" /><span>{u ? `Desde ${enCorto(u.desde)}` : 'Sin fecha'}</span></span></span></button>; })}
        {!V.length && <p className="tar nada">{L.length ? 'Ningún material coincide.' : 'La lista está vacía.'}</p>}</div>
      {ed !== null && <Formulario t={x ? 'Cambiar material' : 'Nuevo material'} texto={h?.length ? `Precio actual: ${h.map((y) => `${eur(y.importe)} desde ${enCorto(y.desde)}`).at(-1)}. Lo hecho antes no cambia.` : undefined} b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'nombre', t: 'Material', v: x?.nombre ?? '', max: 160 }, { k: 'p', t: x ? 'Precio nuevo' : 'Precio', tipo: 'importe', opcional: true }, { k: 'desde', t: 'Vale desde', tipo: 'fecha', v: x ? s.hoy : `${s.hoy.slice(0, 7)}-01` }] satisfies CampoF[]}
        haz={async (v) => { const p = v.p ? leeImporte(v.p) : null; return v.p && (p === null || p < 0) ? MALIMP : manda('material/guardar', { id: ed || nuevoId(), nombre: v.nombre, precio: p === null ? null : { desde: v.desde, importe: p } }, 'Material guardado'); }} {...(x && { otro: { b: 'Retirar de la lista', haz: () => manda('material/guardar', { id: ed, nombre: x.nombre, baja: true }, 'Material retirado') } })} />}</>
  );
}
function DatosContrato({ c }: { c: Contrato | null }) {
  const s = useEstado(), puedeE = puedo('emitir', s), [d, pon] = useState({ expediente: c?.expediente ?? '', empresa: c?.empresa ?? VACIA, cliente: c?.cliente ?? VACIA }), [fijo, ponFijo] = useState(false), v = c?.version ?? 0;
  const parte = (t: string, k: 'empresa' | 'cliente') => <Apt i={k === 'empresa' ? 'obra' : 'personas'} t={t}>{(Object.entries(EMPRESA) as [keyof Empresa, string][]).map(([q, n]) => <Campo key={q} t={n}>{(id) => <input id={id} value={d[k][q]} maxLength={120} disabled={!puedeE} autoComplete="off" onChange={(e) => pon({ ...d, [k]: { ...d[k], [q]: e.target.value } })} />}</Campo>)}</Apt>;
  return (
    <div className="contrato"><Apt i="euro" t="Importe fijo mensual" c="filas"><Datos l={(c?.fijos ?? []).slice(-6).reverse().map((f) => [`Desde ${nombreMes(f.desde).toLowerCase()}`, eur(f.importe)])} />{!c?.fijos.length && <p className="nadie">Sin importe fijo.</p>}{puedeE && <button className="enlace" onClick={() => ponFijo(true)}>Cambiar el importe</button>}</Apt>
      <Apt i="doc" t="Contrato"><Campo t="Expediente">{(id) => <input id={id} value={d.expediente} maxLength={120} disabled={!puedeE} autoComplete="off" onChange={(e) => pon({ ...d, expediente: e.target.value })} />}</Campo></Apt>
      {parte('Contratista', 'empresa')}{parte('Cliente', 'cliente')}
      {puedeE && <button className="b1" onClick={() => void mandaYa('contrato/guardar', { version: v, ...d }, 'Datos guardados')}><Ic n="ok" />Guardar datos</button>}
      {fijo && <Formulario t="Importe fijo mensual" texto="Los meses ya emitidos no cambian." b="Guardar" cierra={() => ponFijo(false)} campos={[{ k: 'i', t: 'Importe sin IVA', tipo: 'importe' }, { k: 'desde', t: 'Vale desde', tipo: 'elige', v: s.hoy.slice(0, 7), ops: Array.from({ length: 16 }, (_, k) => mesMas(s.hoy.slice(0, 7), 3 - k)).map((m) => [m, nombreMes(m)] as const) }]}
        haz={async (x) => { const i = leeImporte(x.i ?? ''); return i === null || i < 0 ? MALIMP : manda('contrato/guardar', { version: v, ...d, fijo: { desde: x.desde, importe: i } }, 'Importe guardado'); }} />}</div>
  );
}
export function Certificaciones() {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, act = s.hoy.slice(0, 7), [hoja, ponHoja] = useState<'mes' | 'lista' | 'contrato'>('mes'), [mes, ponMes] = useState(() => tomaPedido() ?? act);
  const ct = useDoc<Contrato>(`${R}/reservado/contrato`), pr = useDoc<{ precios: Precios }>(`${R}/reservado/precios`), cat = useDoc<Catalogo>(`${R}/config/materiales`), listo = ct.d !== undefined && pr.d !== undefined && cat.d !== undefined, precios = pr.d?.precios ?? {};
  return (
    <main><Barra t="Certificación">{hoja === 'mes' && <Meses mes={mes} pon={ponMes} max={act} />}</Barra>
      <div className="lienzo"><Seg nombre="Apartado" v={hoja} pon={ponHoja} ops={[['mes', 'Mes'], ['lista', 'Precios'], ['contrato', 'Contrato']]} />
        {ct.mal || pr.mal || cat.mal ? <Vacio i="sinred" t="No se ha podido cargar">Comprueba la conexión.</Vacio> : !listo ? <HuecoPc /> : hoja === 'mes' ? <Mes key={mes} mes={mes} contrato={ct.d!} precios={precios} catalogo={cat.d!} /> : hoja === 'lista' ? <Lista catalogo={cat.d!} precios={precios} /> : <DatosContrato key={ct.d?.version ?? 0} c={ct.d!} />}</div></main>
  );
}

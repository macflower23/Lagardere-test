import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { calculaPrecio, mesMas, type Certificacion, type Precios } from '../../../comun/certificacion.ts';
import { eur, leeImporte, numero } from '../../../comun/dinero.ts';
import { diaDe, enCorto, mesDe, nombreMes } from '../../../comun/fechas.ts';
import { CLASE, documentosDe, margenes, PASO, nombrePaso, pasoDe, type Accion, type Clase, type Importe } from '../../../comun/importes.ts';
import { esObra, gastosDe } from '../../../comun/operaciones.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { Ic } from '../../iconos.tsx';
import { apDe, di, nuevoId, puedo, useEstado } from '../../nucleo.ts';
import { Apt, Datos, Fallida, Formulario, Hueco, Menu, PasoL, Pil, Pregunta, Vacio } from '../../piezas.tsx';
import { manda, subeArchivo, useDoc, useLista } from '../../vivo.ts';
import { seAbre } from '../dinero/estrena.ts';
import { Adjuntos } from './Documento.tsx';

export const enCaja = (v: number | null | undefined) => (v === null || v === undefined ? '' : (v / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, useGrouping: false }));
type Pide = 'cifras' | 'rechazar' | 'retirar' | 'mes' | 'excepcion' | 'enviado' | 'aena' | 'ejecutado' | null;
const LISTO: Partial<Record<Accion['que'], string>> = { abrir: 'Presupuesto abierto', aprobar: 'Presupuesto aprobado', rechazar: 'Presupuesto rechazado', retirar: 'Aprobación retirada', cifras: 'Importe guardado', mes: 'Mes guardado', excepcion: 'Guardado', quitar: 'Documento quitado' }, HITO = { enviado: 'Enviado a AENA', aena: 'Aprobado por AENA', ejecutado: 'Ejecutado' } as const;
const dicho = (a: Accion) => (a.que === 'sinOferta' ? (a.valor ? 'Sin subcontrata' : 'Con oferta de subcontrata') : a.que === 'hito' ? (a.dia ? `${HITO[a.hito]} el ${enCorto(a.dia)}` : 'Fecha quitada') : LISTO[a.que]);

/** Cambios sobre los importes de un trabajo. La versión evita pisar a otra persona. */
export const cambiaImporte = (trabajo: string, version: number, accion: Accion) => manda('importe/cambiar', { ap: apDe(trabajo), trabajo, version, accion }, dicho(accion));

/** Al dar un paso su botón puede irse («Aprobar», «Abrir presupuesto»): con teclado se sigue por el paso siguiente, no por «Cerrar». Lo guardado tarda en llegar, y si ya se está en otro sitio de la ficha no se mueve. */
const sigueAqui = (yo: Element) => { for (const ms of [120, 900]) setTimeout(() => { const f = [...document.querySelectorAll('section.ficha')].at(-1), en = document.activeElement; if (f && !yo.isConnected && (en === document.body || (f.contains(en) && !en!.closest('.cuerpo')))) (f.querySelector<HTMLElement>('.pasos button') ?? f.querySelector<HTMLElement>('[role=tab][aria-selected=true]'))?.focus({ preventScroll: true }); }, ms); };

/** El importe de un trabajo y cómo se cambia. Lo usan la pestaña y el pie de la ficha. `fijo`: no puede tocar cifras, documentos, fechas ni mes. `apr`: puede aprobar, rechazar, retirar y cobrar sin AENA. Son permisos distintos y ninguno pide el otro. */
function useImporte(t: Trabajo) {
  const s = useEstado(), { d, mal } = useDoc<Importe>(`aeropuertos/${s.ap}/importes/${t.id}`), [va, ponVa] = useState(false), v = d?.version ?? 0, con = (a: Accion) => cambiaImporte(t.id, v, a);
  const haz = async (a: Accion) => { if (va) return; const yo = document.activeElement; ponVa(true); const m = await con(a); ponVa(false); if (m) di(m, 'alerta'); else if (yo) sigueAqui(yo); };
  return { i: d, mal, va, v, con, haz, paso: d ? pasoDe(d) : undefined, fijo: !!t.certificado || !puedo('planificar', s), apr: !t.certificado && puedo('aprobar', s) };
}
const n = (x: number) => `${x} ${x === 1 ? 'documento' : 'documentos'}`;
const ACEPTA = '.pdf,.jpg,.jpeg,.png,.xlsx,.xls,.ods,.docx,.doc,.odt';

/** Pestaña Económica: pasos del presupuesto, importe, documentos y en qué mes se cobra. */
export function Economica({ t }: { t: Trabajo }) {
  const s = useEstado(), { i, mal, va, v, con, haz, paso, fijo, apr } = useImporte(t), pr = useDoc<{ precios: Precios }>(`aeropuertos/${s.ap}/reservado/precios`).d, certs = useLista<Certificacion>(`certs-${s.ap}`, `aeropuertos/${s.ap}/certificaciones`).d;
  const [pide, ponPide] = useState<Pide>(null), [junto, ponJunto] = useState<HTMLElement | null>(null), [sube, ponSube] = useState(false), [cual, ponCual] = useState(''), clase = useRef<Clase>('oferta'), en = useRef<HTMLInputElement>(null), anade = useRef<HTMLButtonElement>(null), cuantos = documentosDe(i?.presupuesto).length;
  // El documento nuevo entra encima del botón y lo empuja: quien va con el teclado lo sigue teniendo a la vista.
  useEffect(() => { if (anade.current && anade.current === document.activeElement) anade.current.scrollIntoView({ block: 'nearest' }); }, [cuantos]);
  if (mal) return <Fallida t="No se ha podido cargar">Comprueba la conexión.</Fallida>;
  if (i === undefined) return s.enLinea ? <Hueco altos={[34, 440, 34, 260]} /> : <Vacio i="sinred" t="Sin conexión">Los importes se ven al volver la conexión.</Vacio>;
  if (!i?.presupuesto && seAbre(t.id)) return <Vacio i="euro" t="Creando el presupuesto">Se abre en cuanto la obra llegue al servidor.</Vacio>;
  const p = i?.presupuesto, cerrado = !!(p?.interno || p?.aena), obra = esObra(t), gastos = gastosDe(t), m = margenes(i?.coste ?? null, i?.venta ?? null), emitidos = new Set((certs ?? []).filter((c) => c.estado === 'emitida').map((c) => c.id));
  const docs = (c: Clase) => documentosDe(p, c).map(([id, x]) => ({ id, archivo: x.archivo, nombre: x.nombre, tipo: x.tipo, pie: `${CLASE[c].replace(' de subcontrata', '')} · ${enCorto(diaDe(x.en))}`, fijo: fijo || (cerrado && c !== 'pedido') }));
  const sinAena = apr && obra && !p?.aena && !i?.excepcion, D = [...docs('oferta'), ...docs('propio'), ...docs('pedido')], cabe = !p || fijo ? [] : (['oferta', 'propio', 'pedido'] as const).filter((c) => (c === 'pedido' ? !!p.interno : !cerrado && !(c === 'oferta' && p.sinOferta)));
  const pon = (c: Clase) => { clase.current = c; en.current?.click(); };
  // El trabajo, su aeropuerto y la clase, los de ahora: mientras sube se puede cambiar de todo. Si no se guarda, se dice cuál.
  const manda1 = async (f: File) => { const c = clase.current, ap = apDe(t.id); ponSube(true); const m = await subeArchivo(ap, t.id, f).then((a) => manda('importe/cambiar', { ap, trabajo: t.id, version: v, accion: { que: 'documento', id: nuevoId(), clase: c, ...a } }, `${f.name}: guardado`), (e: Error) => e.message); if (m) di(`No se ha guardado ${f.name}. ${m}`, 'alerta'); ponSube(false); };
  /** El botón de un paso dice de cuál es. Mientras se guarda no se apaga, que se llevaría el foco: no hace caso. */
  const b = (x: string, de: string, h: () => void) => <button type="button" className="b2" aria-label={de ? `${x}: ${de}` : undefined} aria-busy={va && cual === x + de} onClick={() => { if (!va) { ponCual(x + de); h(); } }}>{x}</button>;
  const hito = (k: keyof typeof HITO, antes: boolean, puede: boolean) => <PasoL ok={!!p?.[k]} t={HITO[k]} s={p?.[k] && enCorto(p[k].dia)}>{antes && puede && b(p?.[k] ? 'Cambiar' : 'Anotar', HITO[k], () => ponPide(k))}</PasoL>;
  return (
    <>{t.certificado && <p className="nota i c p-verde"><Ic n="ok" /><span>Certificado en {nombreMes(t.certificado).toLowerCase()}. Ya no se cambia</span></p>}
      {p?.rechazo && <p className="nota i c p-rojo"><Ic n="alerta" /><span>Rechazado: {p.rechazo.motivo}<small>{p.rechazo.nombre} · {enCorto(diaDe(p.rechazo.en))}</small></span></p>}
      {!p && t.certificado && i?.venta != null ? null : !p ? <Vacio i="euro" t="Sin presupuesto" {...(!fijo && { b: 'Abrir presupuesto', haz: () => void haz({ que: 'abrir' }) })}>{fijo ? 'No se ha abierto ninguno.' : 'Ábrelo para pedir la oferta, poner el importe y llevarlo a aprobar.'}</Vacio> : <>
        <Apt i="ok" t="Pasos" c="suelto" n={paso && <Pil c={PASO[paso].color}>{nombrePaso(i!)}</Pil>}><ul className="panel pasos">
          <PasoL ok={!!p.sinOferta || docs('oferta').length > 0} t={p.sinOferta ? 'Sin subcontrata' : 'Oferta de subcontrata'} s={docs('oferta').length ? n(docs('oferta').length) : p.sinOferta ? 'No hace falta oferta' : 'Falta el documento'}>{!fijo && !cerrado && !docs('oferta').length && b(p.sinOferta ? 'Con oferta' : 'Sin oferta', '', () => void haz({ que: 'sinOferta', valor: !p.sinOferta }))}</PasoL>
          <PasoL ok={i!.coste !== null && i!.venta !== null} t="Coste y venta" s="Sin IVA">{!fijo && !cerrado && b(i!.venta === null ? 'Poner' : 'Cambiar', 'Coste y venta', () => ponPide('cifras'))}</PasoL>
          <PasoL ok={docs('propio').length > 0} t="Presupuesto propio" s={docs('propio').length ? n(docs('propio').length) : 'Falta el documento'} />
          <PasoL ok={!!p.interno} t="Aprobación interna" s={p.interno ? enCorto(p.interno.dia) : 'La da quien tiene el permiso'}>{apr && cerrado && b('Retirar', 'Aprobación interna', () => ponPide('retirar'))}</PasoL>
          {hito('enviado', !!p.interno, !fijo)}{hito('aena', !!p.interno, apr)}{hito('ejecutado', !!p.aena, !fijo)}</ul>
          {paso === 'interno' && apr && <button type="button" className="b2 bajo" onClick={() => ponPide('rechazar')}>AENA lo ha rechazado</button>}</Apt></>}
      <Apt i="euro" t="Importe" c="suelto"><Datos l={[['Coste', i?.coste == null ? 'Sin poner' : eur(i.coste)], ['Venta', i?.venta == null ? 'Sin poner' : eur(i.venta)], m && ['Ganancia', eur(m.ganancia)], m?.sobreVenta != null && ['Sobre la venta', `${numero(m.sobreVenta)} %`], m?.sobreCoste != null && ['Sobre el coste', `${numero(m.sobreCoste)} %`]]} />
        {!p && !fijo && <button type="button" className="b2 bajo" onClick={() => ponPide('cifras')}>{obra ? 'Poner importe' : 'Poner un importe cerrado'}</button>}</Apt>
      {!obra && gastos.length > 0 && i?.venta == null && <Apt i="caja" t="Precio del material" c="suelto"><ul className="panel precios">{gastos.map(([k, g]) => <Precio key={k} k={k} n={`${numero(g.cantidad)} × ${g.nombre}`} v={calculaPrecio(t, i ?? undefined, k, pr?.precios ?? {})} fijo={fijo} guarda={(precio) => con({ que: 'precio', gasto: k, precio })} />)}</ul></Apt>}
      {p && (D.length > 0 || cabe.length > 0) && <Apt i="clip" t="Documentos" n={D.length || ''} c="suelto"><div className="filas">
        <Adjuntos l={D} dueno={t.id} de="presupuesto" que="" quita={(id) => void haz({ que: 'quitar', id })} />
        {cabe.length > 0 && <button type="button" ref={anade} className="b2 ancho-t" aria-busy={sube} aria-haspopup={cabe.length > 1 ? 'menu' : undefined} onClick={(e) => sube || (cabe.length > 1 ? ponJunto(e.currentTarget) : pon(cabe[0]!))}><Ic n="mas" />{sube ? 'Subiendo' : 'Añadir documento'}</button>}
        <input ref={en} type="file" className="oculto" tabIndex={-1} aria-hidden="true" accept={ACEPTA} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && !sube) void manda1(f); }} /></div></Apt>}
      {(t.porCobrar || i?.mes || t.sinCobro) && <Apt i="sello" t="Certificación" c="suelto"><Datos l={[['Se cobra en', i?.mes === 'no' ? 'No se cobra' : i?.mes ? nombreMes(i.mes) : t.completado ? 'El mes que le toca' : 'Al completarlo'], i?.motivoMes && ['Motivo', i.motivoMes], i?.excepcion && ['Sin aprobación', i.excepcion.motivo]]} />
        {(!fijo || sinAena) && <div className={`${!fijo && sinAena ? 'dos' : 'filas'} bajo`}>{!fijo && b('Cambiar el mes', '', () => ponPide('mes'))}{sinAena && b('Cobrar sin AENA', '', () => ponPide('excepcion'))}</div>}</Apt>}
      {junto && <Menu t="Qué documento es" junto={junto} cierra={() => ponJunto(null)} l={cabe.map((c) => ({ t: CLASE[c], i: 'doc', haz: () => pon(c) }))} />}
      {pide === 'cifras' && <Formulario t="Coste y venta" i="euro" texto="Sin IVA." b="Guardar" cierra={() => ponPide(null)} campos={[{ k: 'coste', t: 'Coste', tipo: 'importe', v: enCaja(i?.coste), opcional: true }, { k: 'venta', t: 'Venta', tipo: 'importe', v: enCaja(i?.venta), opcional: true }]} haz={async (x) => { const l = [x.coste, x.venta].map((k) => (k ? leeImporte(k) : null)); return (x.coste && l[0] === null) || (x.venta && l[1] === null) ? 'Escribe el importe así: 1234,50' : con({ que: 'cifras', coste: l[0]!, venta: l[1]! }); }} />}
      {(pide === 'enviado' || pide === 'aena' || pide === 'ejecutado') && <Formulario t={HITO[pide]} i="plan" b="Guardar" cierra={() => ponPide(null)} campos={[{ k: 'dia', t: 'Fecha', tipo: 'fecha', v: p?.[pide]?.dia ?? s.hoy }]} haz={(x) => con({ que: 'hito', hito: pide, dia: x.dia! })} {...(p?.[pide] && { otro: { b: 'Quitar la fecha', haz: () => con({ que: 'hito', hito: pide, dia: null }) } })} />}
      {pide === 'mes' && <Formulario t="¿Cuándo se cobra?" i="sello" b="Guardar" cierra={() => ponPide(null)} campos={[{ k: 'mes', t: 'Mes', tipo: 'elige', opcional: true, v: i?.mes ?? '', ops: [['', 'El que le toca'], ...Array.from({ length: 8 }, (_, k) => mesMas(mesDe(s.hoy), k - 1)).filter((x) => !emitidos.has(x)).map((x) => [x, nombreMes(x)] as const), ['no', 'No se cobra']] }, { k: 'motivo', t: 'Motivo', v: i?.motivoMes ?? '', opcional: true }]} haz={async (x) => con({ que: 'mes', mes: x.mes ?? '', motivo: x.motivo ?? '' })} />}
      {pide === 'rechazar' && <Pregunta t="¿Rechazar el presupuesto?" motivo="Motivo" b="Rechazar" haz={(motivo) => haz({ que: 'rechazar', motivo })} cierra={() => ponPide(null)} />}
      {pide === 'retirar' && <Pregunta t="¿Retirar la aprobación?" texto="Vuelve a quedar por aprobar." motivo="Motivo" b="Retirar" haz={(motivo) => haz({ que: 'retirar', motivo })} cierra={() => ponPide(null)} />}
      {pide === 'excepcion' && <Pregunta t="¿Cobrar sin aprobación de AENA?" texto="Quedará anotado con tu nombre." motivo="Motivo" b="Aceptar" haz={(motivo) => haz({ que: 'excepcion', motivo })} cierra={() => ponPide(null)} />}
    </>
  );
}
/** Pie de la pestaña: Rechazar y Aprobar cuando es lo que falta. Si no, el que se le pase. */
export function PieEconomica({ t, si = null }: { t: Trabajo; si?: ReactNode }) {
  const { paso, va, haz, apr } = useImporte(t), [rechaza, ponRechaza] = useState(false);
  if (paso !== 'aprobar' || !apr) return <>{si}</>;
  return <><button type="button" className="b2" onClick={() => va || ponRechaza(true)}>Rechazar</button><button type="button" className="b1" aria-busy={va} onClick={() => void haz({ que: 'aprobar' })}><Ic n="ok" />Aprobar</button>
    {rechaza && <Pregunta t="¿Rechazar el presupuesto?" motivo="Motivo" b="Rechazar" haz={(motivo) => haz({ que: 'rechazar', motivo })} cierra={() => ponRechaza(false)} />}</>;
}
/** Precio de una línea: se guarda al salir del campo o con Intro. Si no vale, se dice debajo hasta corregirlo. */
export function Precio({ k, n, v, fijo, guarda }: { k: string; n: string; v: number | null; fijo: boolean; guarda: (p: number | null) => Promise<string> }) {
  return <li key={k}><span>{n}</span>{fijo ? <b>{v === null ? 'Sin precio' : eur(v)}</b> : <CajaPrecio n={n} v={v} guarda={guarda} />}</li>;
}
export function CajaPrecio({ n, v, guarda }: { n: string; v: number | null; guarda: (p: number | null) => Promise<string> }) {
  const [x, pon] = useState<string | null>(null), [va, ponVa] = useState(false), [mal, ponMal] = useState(''), id = useId();
  const fin = async () => {
    if (x === null || va) return;
    const p = x.trim() ? leeImporte(x) : null;
    if (x.trim() && (p === null || p < 0)) return ponMal('Escribe el precio así: 12,50');
    if (p === v) { ponMal(''); return pon(null); }
    ponVa(true);
    const m = await guarda(p);
    ponVa(false);
    ponMal(m);
    if (!m) pon(null);
  };
  return <><input className="pr" inputMode="decimal" autoComplete="off" placeholder="Precio" aria-label={`Precio de ${n}`} aria-invalid={!!mal} aria-describedby={mal ? id : undefined} readOnly={va} value={x ?? enCaja(v)} onChange={(e) => { ponMal(''); pon(e.target.value); }} onBlur={() => void fin()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (matchMedia('(pointer:coarse)').matches) e.currentTarget.blur(); else void fin(); } }} />{mal && <p className="falla" id={id} role="alert"><Ic n="alerta" />{mal}</p>}</>;
}

import { useState, type ReactNode } from 'react';
import { calculaPrecio, mesMas, type Certificacion, type Precios } from '../../comun/certificacion.ts';
import { eur, leeImporte, numero } from '../../comun/dinero.ts';
import { diaDe, enCorto, mesDe, nombreMes } from '../../comun/fechas.ts';
import { CLASE, documentosDe, margenes, PASO, pasoDe, type Accion, type Clase, type Importe } from '../../comun/importes.ts';
import { esObra, gastosDe } from '../../comun/operaciones.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { Ic } from '../iconos.tsx';
import { di, nuevoId, puedo, useEstado } from '../nucleo.ts';
import { Apt, Datos, Formulario, Pil, Pregunta } from '../piezas.tsx';
import { manda, mandaYa, subeArchivo, useDoc, useLista } from '../vivo.ts';
import { Adjuntos } from './Documento.tsx';

export const enCaja = (v: number | null | undefined) => (v === null || v === undefined ? '' : (v / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, useGrouping: false }));
type Pide = 'cifras' | 'rechazar' | 'retirar' | 'mes' | 'excepcion' | 'enviado' | 'aena' | 'ejecutado' | null;
const LISTO: Partial<Record<Accion['que'], string>> = { aprobar: 'Presupuesto aprobado', rechazar: 'Presupuesto rechazado', retirar: 'Aprobación retirada', cifras: 'Importe guardado', mes: 'Mes guardado', excepcion: 'Guardado' };

/** Cambios sobre los importes de un trabajo. La versión evita pisar a otra persona. */
export const cambiaImporte = (trabajo: string, version: number, accion: Accion) => manda('importe/cambiar', { trabajo, version, accion }, LISTO[accion.que]);

const Fila = ({ ok, t, children }: { ok: boolean; t: ReactNode; children?: ReactNode }) => <li className={ok ? 'si' : 'pte'}><Ic n={ok ? 'ok' : 'hora'} /><span>{t}</span>{children}</li>;

/** Presupuesto, precios y mes de cobro de una incidencia. Se usa en Presupuestos, en la ficha y en Certificación. */
export function Economia({ t, solo = false }: { t: Trabajo; solo?: boolean }) {
  const s = useEstado(), { d, mal } = useDoc<Importe>(`aeropuertos/${s.ap}/importes/${t.id}`), pr = useDoc<{ precios: Precios }>(`aeropuertos/${s.ap}/reservado/precios`).d, certs = useLista<Certificacion>(`certs-${s.ap}`, `aeropuertos/${s.ap}/certificaciones`).d;
  const [pide, ponPide] = useState<Pide>(null), [va, ponVa] = useState(false);
  if (mal) return <p className="nadie">No se ha podido cargar. Comprueba la conexión.</p>;
  if (d === undefined) return <p className="nadie" role="status">Cargando</p>;
  const i = d, p = i?.presupuesto, paso = i ? pasoDe(i) : undefined, v = i?.version ?? 0, plan = puedo('planificar', s), apr = puedo('aprobar', s), fijo = !!t.certificado || !plan, cerrado = !!(p?.interno || p?.aena);
  const haz = async (a: Accion) => { if (va) return; ponVa(true); const m = await cambiaImporte(t.id, v, a); ponVa(false); if (m) di(m, 'alerta'); };
  const con = (a: Accion) => cambiaImporte(t.id, v, a);
  const sube = (clase: Clase) => async (f: File[]) => { try { const a = await subeArchivo(t.id, f[0]!); await mandaYa('importe/cambiar', { trabajo: t.id, version: v, accion: { que: 'documento', id: nuevoId(), clase, ...a } }, 'Documento guardado'); } catch (e) { di((e as Error).message, 'alerta'); } };
  const docs = (c: Clase) => documentosDe(p, c).map(([id, x]) => ({ id, archivo: x.archivo, nombre: x.nombre, tipo: x.tipo, pie: `Añadido el ${enCorto(diaDe(x.en))}` }));
  const m = margenes(i?.coste ?? null, i?.venta ?? null), gastos = gastosDe(t), obra = esObra(t), emitidos = new Set((certs ?? []).filter((c) => c.estado === 'emitida').map((c) => c.id));
  const hito = (k: 'enviado' | 'aena' | 'ejecutado', n: string, antes: boolean, puede: boolean) => (
    <Fila ok={!!p?.[k]} t={<>{n}{p?.[k] && <small>{enCorto(p[k].dia)}</small>}</>}>{!fijo && antes && puede && <button className="b2" disabled={va} onClick={() => ponPide(k)}>{p?.[k] ? 'Cambiar' : 'Anotar'}</button>}</Fila>
  );
  const ACEPTA = '.pdf,.jpg,.jpeg,.png,.xlsx,.xls,.ods,.docx,.doc,.odt';
  return (
    <>{t.certificado && <p className="aviso verde"><Ic n="ok" />Certificado en {nombreMes(t.certificado).toLowerCase()}</p>}
      {p?.rechazo && <Apt i="alerta" t="Rechazado"><p className="que">{p.rechazo.motivo}</p><p className="que mut">{p.rechazo.nombre}, {enCorto(diaDe(p.rechazo.en))}</p></Apt>}
      {!p ? (!solo && !fijo && <Apt i="doc" t="Presupuesto"><button className="b2" disabled={va} onClick={() => void haz({ que: 'abrir' })}><Ic n="mas" />Abrir presupuesto</button></Apt>) : <>
        <Apt i="ok" t="Pasos" c="filas" n={paso && <Pil c={PASO[paso].color}>{PASO[paso].nombre}</Pil>}><ul className="rev pasos5">
          <Fila ok={p.sinOferta || docs('oferta').length > 0} t={p.sinOferta ? 'Sin subcontrata' : 'Oferta de subcontrata'}>{!fijo && !cerrado && !docs('oferta').length && <button className="b2" disabled={va} onClick={() => void haz({ que: 'sinOferta', valor: !p.sinOferta })}>{p.sinOferta ? 'Con oferta' : 'No hace falta'}</button>}</Fila>
          <Fila ok={i!.coste !== null && i!.venta !== null} t="Coste y venta">{!fijo && !cerrado && <button className="b2" disabled={va} onClick={() => ponPide('cifras')}>{i!.venta === null ? 'Poner' : 'Cambiar'}</button>}</Fila>
          <Fila ok={docs('propio').length > 0} t="Presupuesto propio" />
          <Fila ok={!!p.interno} t={<>Aprobación interna{p.interno && <small>{enCorto(p.interno.dia)}</small>}</>}>{!fijo && apr && cerrado && <button className="b2" disabled={va} onClick={() => ponPide('retirar')}>Retirar</button>}</Fila>
          {hito('enviado', 'Enviado a AENA', !!p.interno, true)}{hito('aena', 'Aprobado por AENA', !!p.interno, apr)}{hito('ejecutado', 'Ejecutado', !!p.aena, true)}</ul></Apt>
        {(['oferta', 'propio', 'pedido'] as const).map((c) => (docs(c).length > 0 || !fijo) && !(c === 'oferta' && p.sinOferta) && !(c === 'pedido' && !docs(c).length && !p.interno) && <Apt key={c} i="clip" t={CLASE[c]}>
          <Adjuntos l={docs(c)} dueno={t.id} de="presupuesto" que="Añadir documento" acepta={ACEPTA} sube={fijo || (cerrado && c !== 'pedido') ? undefined : sube(c)} quita={fijo || (cerrado && c !== 'pedido') ? undefined : (id) => void haz({ que: 'quitar', id })} />
          {!docs(c).length && (fijo || cerrado) && <p className="nadie">Sin documento.</p>}</Apt>)}
      </>}
      <Apt i="euro" t="Importe" c="filas"><Datos l={[['Coste', i?.coste === null || !i ? 'Sin poner' : eur(i.coste)], ['Venta', <b>{i?.venta === null || !i ? 'Sin poner' : eur(i.venta)}</b>], m && ['Ganancia', eur(m.ganancia)], m?.sobreVenta != null && ['Sobre la venta', `${numero(m.sobreVenta)} %`], m?.sobreCoste != null && ['Sobre el coste', `${numero(m.sobreCoste)} %`]]} />
        {!p && !fijo && <button className="enlace" onClick={() => ponPide('cifras')}>{obra ? 'Poner importe' : 'Poner un importe cerrado'}</button>}</Apt>
      {!obra && gastos.length > 0 && i?.venta == null && <Apt i="caja" t="Precio del material"><ul className="gastos precios">{gastos.map(([k, g]) => <Precio key={k} k={k} n={`${numero(g.cantidad)} × ${g.nombre}`} v={calculaPrecio(t, i ?? undefined, k, pr?.precios ?? {})} fijo={fijo} guarda={(precio) => con({ que: 'precio', gasto: k, precio })} />)}</ul></Apt>}
      {(t.porCobrar || i?.mes || t.sinCobro) && <Apt i="sello" t="Certificación" c="filas"><Datos l={[['Se cobra en', i?.mes === 'no' ? 'No se cobra' : i?.mes ? nombreMes(i.mes) : t.completado ? 'El mes que le toca' : 'Al completarlo'], i?.motivoMes && ['Motivo', i.motivoMes], i?.excepcion && ['Sin aprobación', i.excepcion.motivo]]} />
        {!fijo && <button className="enlace" onClick={() => ponPide('mes')}>Cambiar el mes</button>}{!fijo && apr && obra && !p?.aena && !i?.excepcion && <button className="enlace" onClick={() => ponPide('excepcion')}>Cobrar sin aprobación de AENA</button>}</Apt>}
      {paso === 'aprobar' && !fijo && (apr ? <div className="dos gestion"><button className="b1" disabled={va} onClick={() => void haz({ que: 'aprobar' })}><Ic n="ok" />Aprobar</button><button className="b2" disabled={va} onClick={() => ponPide('rechazar')}>Rechazar</button></div> : <p className="nadie">Falta que lo apruebe quien tiene ese permiso.</p>)}
      {paso === 'interno' && !fijo && apr && <button className="enlace" onClick={() => ponPide('rechazar')}>AENA lo ha rechazado</button>}
      {pide === 'cifras' && <Formulario t="Coste y venta" texto="Sin IVA." b="Guardar" cierra={() => ponPide(null)} campos={[{ k: 'coste', t: 'Coste', tipo: 'importe', v: enCaja(i?.coste), opcional: true }, { k: 'venta', t: 'Venta', tipo: 'importe', v: enCaja(i?.venta), opcional: true }]} haz={async (x) => { const l = [x.coste, x.venta].map((k) => (k ? leeImporte(k) : null)); return (x.coste && l[0] === null) || (x.venta && l[1] === null) ? 'Escribe el importe así: 1234,50' : con({ que: 'cifras', coste: l[0]!, venta: l[1]! }); }} />}
      {(pide === 'enviado' || pide === 'aena' || pide === 'ejecutado') && <Formulario t={{ enviado: 'Enviado a AENA', aena: 'Aprobado por AENA', ejecutado: 'Ejecutado' }[pide]} b="Guardar" cierra={() => ponPide(null)} campos={[{ k: 'dia', t: 'Fecha', tipo: 'fecha', v: p?.[pide]?.dia ?? s.hoy }]} haz={(x) => con({ que: 'hito', hito: pide, dia: x.dia! })} {...(p?.[pide] && { otro: { b: 'Quitar la fecha', haz: () => con({ que: 'hito', hito: pide, dia: null }) } })} />}
      {pide === 'mes' && <Formulario t="¿Cuándo se cobra?" b="Guardar" cierra={() => ponPide(null)} campos={[{ k: 'mes', t: 'Mes', tipo: 'elige', v: i?.mes ?? '', ops: [['', 'El que le toca'], ...Array.from({ length: 8 }, (_, k) => mesMas(mesDe(s.hoy), k - 1)).filter((x) => !emitidos.has(x)).map((x) => [x, nombreMes(x)] as const), ['no', 'No se cobra']] }, { k: 'motivo', t: 'Motivo', v: i?.motivoMes ?? '', opcional: true }]} haz={async (x) => con({ que: 'mes', mes: x.mes ?? '', motivo: x.motivo ?? '' })} />}
      {pide === 'rechazar' && <Pregunta t="¿Rechazar el presupuesto?" motivo="Motivo" b="Rechazar" haz={(motivo) => haz({ que: 'rechazar', motivo })} cierra={() => ponPide(null)} />}
      {pide === 'retirar' && <Pregunta t="¿Retirar la aprobación?" texto="Vuelve a quedar por aprobar." motivo="Motivo" b="Retirar" haz={(motivo) => haz({ que: 'retirar', motivo })} cierra={() => ponPide(null)} />}
      {pide === 'excepcion' && <Pregunta t="¿Cobrar sin aprobación de AENA?" texto="Quedará anotado con tu nombre." motivo="Motivo" b="Aceptar" haz={(motivo) => haz({ que: 'excepcion', motivo })} cierra={() => ponPide(null)} />}
    </>
  );
}
/** Precio de una línea: se guarda al salir del campo o con Intro. */
export function Precio({ k, n, v, fijo, guarda }: { k: string; n: string; v: number | null; fijo: boolean; guarda: (p: number | null) => Promise<string> }) {
  return <li key={k}><span>{n}</span>{fijo ? <b>{v === null ? 'Sin precio' : eur(v)}</b> : <CajaPrecio n={n} v={v} guarda={guarda} />}</li>;
}
export function CajaPrecio({ n, v, guarda }: { n: string; v: number | null; guarda: (p: number | null) => Promise<string> }) {
  const [x, pon] = useState<string | null>(null), [va, ponVa] = useState(false);
  const fin = async () => {
    if (x === null || va) return;
    const p = x.trim() ? leeImporte(x) : null;
    if (x.trim() && (p === null || p < 0)) return di('Escribe el precio así: 12,50', 'alerta');
    if (p === v) return pon(null);
    ponVa(true);
    const m = await guarda(p);
    ponVa(false);
    if (m) di(m, 'alerta'); else pon(null);
  };
  return <input className="pr" inputMode="decimal" autoComplete="off" placeholder="Precio" aria-label={`Precio de ${n}`} disabled={va} value={x ?? enCaja(v)} onChange={(e) => pon(e.target.value)} onBlur={() => void fin()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />;
}

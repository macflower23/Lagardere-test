// Los totales de antes, contados sobre la copia tal cual, y los de después, contados sobre lo que ha quedado en la base.
// Las dos cuentas no comparten código: si coinciden es porque los datos son los mismos.
import type { Certificacion } from '../../src/comun/certificacion.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import type { Zona } from '../../src/comun/vegetacion.ts';
import type { Origen } from './origen.ts';
import { limpio, lista, type J } from './util.ts';

export interface Fila { que: string; antes: number; despues: number; nota?: string }
export interface Cuadre { titulo: string; unidad: 'n' | 'eur' | 'm2'; filas: Fila[]; /** Diferencia que se debe solo a redondear */ margen?: number }
const cuenta = <T>(l: T[], k: (x: T) => string | null) => { const m = new Map<string, number>(); for (const x of l) { const c = k(x); if (c !== null) m.set(c, (m.get(c) ?? 0) + 1); } return m; };
const junta = (a: Map<string, number>, b: Map<string, number>): Fila[] => [...new Set([...a.keys(), ...b.keys()])].sort().map((que) => ({ que, antes: a.get(que) ?? 0, despues: b.get(que) ?? 0 }));
const dia = (ms: number) => new Date(ms + 2 * 3_600_000).toISOString().slice(0, 10);

export function cuadres(o: Origen, base: { VGO: Trabajo[]; IBZ: Trabajo[]; zonas: Zona[]; certs: Certificacion[] }, fijo: number, corte: string): Cuadre[] {
  const I = lista(o.incidencias.inc), P = lista(o.preventivos.preventivos), ti = base.VGO.filter((t) => t.modulo === 'incidencias'), tp = base.VGO.filter((t) => t.modulo === 'preventivos' && t.origen);
  const A: Record<string, string> = { PENDIENTE: 'Pendiente', 'ESPERA DE CONDICIÓN': 'Pendiente', 'ESPERA DE APROBACIÓN': 'Pendiente', PRESUPUESTO: 'Con presupuesto, sin terminar', 'EN PROGRESO': 'En curso', 'ESPERA DE MATERIAL': 'Sin material', 'N/A': 'No aplica', COMPLETADO: 'Completada' };
  const N: Record<Trabajo['estado'], string> = { previsto: 'Pendiente', curso: 'En curso', material: 'Sin material', noaplica: 'No aplica', completado: 'Completada' };
  // Un presupuesto abierto es un pendiente con presupuesto: se cuenta aparte en los dos lados.
  // En el origen se sabe por sus documentos, su aprobación o, en una obra, por el paso puesto a mano, aunque el estado sea otro.
  const conPresupuesto = (i: J) => [i.pdfs, i.pdfsSaidres, i.pedidos].some((d) => lista(d).length > 0) || [i.aprobadoPM, i.rechazadoPM].some((v) => String(v) === 'true') || (!!i.esObraMenor && !!(limpio(i.estadoPresupManual) || limpio(i.importePresup)));
  const porEstado = junta(cuenta(I, (i) => (A[i.estado as string] === 'Pendiente' && conPresupuesto(i) ? 'Con presupuesto, sin terminar' : A[i.estado as string] ?? String(i.estado))), cuenta(ti, (t) => (t.estado === 'previsto' && t.presupuesto ? 'Con presupuesto, sin terminar' : N[t.estado])));
  const mes = (l: J[], si: (p: J) => boolean) => cuenta(l.filter(si), (p) => String(p.fecha).slice(0, 7));
  const hechos = junta(mes(P, (p) => p.estado === 'COMPLETADO'), cuenta(tp.filter((t) => t.estado === 'completado'), (t) => t.previsto.slice(0, 7)));
  const abiertos = junta(mes(P, (p) => p.estado !== 'COMPLETADO' && p.fecha <= corte), cuenta(tp.filter((t) => t.estado !== 'completado' && t.previsto <= corte), (t) => t.previsto.slice(0, 7)));
  const cierre = junta(cuenta(P.filter((p) => p.estado === 'COMPLETADO'), (p) => (p.completadoAt ? dia(Date.parse(p.completadoAt)) : String(p.fecha)).slice(0, 7)), cuenta(tp.filter((t) => t.completado), (t) => t.completado!.dia.slice(0, 7)));
  // La misma suma que hacía la pantalla de certificación.
  const c = (o.incidencias.certif ?? {}) as J, meses = base.certs.filter((x) => x.emision).map((x) => x.id).sort(), num = (v: unknown) => Number(limpio(v).replace(',', '.')) || 0;
  const partes = (m: string) => { const f = I.filter((i) => i.certifFacturada && limpio(i.certifMesFac).startsWith(m)), s = (l: J[]) => l.reduce((a, i) => a + num(i.certifImporte), 0); return { material: s(f.filter((i) => limpio(i.material) && !i.esObraMenor)) + lista(c.matPrevPorMes?.[m]).reduce((a, l) => a + num(l.cantidad) * num(l.precioUnit), 0), obras: s(f.filter((i) => i.esObraMenor)) }; };
  const cert = meses.flatMap((m) => { const p = partes(m), e = base.certs.find((x) => x.id === m)!.emision!.cuenta.totales; return [{ que: `${m}, materiales`, antes: Math.round(p.material * 100), despues: e.material }, { que: `${m}, obras`, antes: Math.round(p.obras * 100), despues: e.obras }, { que: `${m}, total`, antes: Math.round(p.material * 100) + Math.round(p.obras * 100) + fijo, despues: e.total }]; });
  const zv = lista(o.vegetacion.zonas), des = base.IBZ.filter((t) => t.labor === 'desbroce' && t.pasada);
  const m2 = zv.filter((z) => lista(z.desbroceHistorial).length).sort((a, b) => a.id - b.id).map((z): Fila => { const id = `z-${String(z.id).padStart(3, '0')}`, f = base.zonas.find((x) => x.id === id); return { que: `${f?.codigo ?? z.id} ${f?.nombre ?? limpio(z.nombre)}`, antes: Math.round(lista(z.desbroceHistorial).reduce((a, h) => a + Number(h.areaHecha), 0)), despues: des.filter((t) => t.zonaId === id).reduce((a, t) => a + t.pasada!.m2, 0) }; });
  const mesM2 = (() => { const a = new Map<string, number>(), b = new Map<string, number>(); for (const z of zv) for (const h of lista(z.desbroceHistorial)) { const k = dia(h.fecha).slice(0, 7); a.set(k, (a.get(k) ?? 0) + Number(h.areaHecha)); } for (const t of des) { const k = t.completado!.dia.slice(0, 7); b.set(k, (b.get(k) ?? 0) + t.pasada!.m2); } return junta(new Map([...a].map(([k, v]) => [k, Math.round(v)])), b); })();
  // Lo que enseña el plano: la superficie de cada zona, medida otra vez.
  const urls = new Set<string>(), mete = (v: unknown): void => { if (typeof v === 'string') { if (/^https:\/\/res\.cloudinary\.com\//.test(v)) urls.add(v); } else if (v && typeof v === 'object') for (const x of Object.values(v)) mete(x); };
  const sinHistorial = (l: J[]) => l.map(({ historial: _, ...x }) => x);
  mete([sinHistorial(I), o.incidencias.albaranes, sinHistorial(P), o.preventivos.tipos_prev, sinHistorial(lista(o.vegetacion.avisos)), zv, o.vegetacion.vallados, o.vegetacion.planificacionDiaria]);
  return [
    { titulo: 'Incidencias por estado', unidad: 'n', filas: porEstado }, { titulo: 'Preventivos completados, por mes previsto', unidad: 'n', filas: hechos }, { titulo: 'Preventivos completados, por mes en que se cerraron', unidad: 'n', filas: cierre },
    { titulo: 'Preventivos sin completar hasta la última actividad, por mes', unidad: 'n', filas: abiertos }, { titulo: 'Certificado por mes', unidad: 'eur', filas: cert },
    { titulo: 'Metros cuadrados desbrozados por zona', unidad: 'm2', filas: m2, margen: 0.5 }, { titulo: 'Metros cuadrados desbrozados por mes', unidad: 'm2', filas: mesM2, margen: 0.5 },
    { titulo: 'Cortes de vallado', unidad: 'n', filas: [{ que: 'Total', antes: lista(o.vegetacion.vallados).flatMap((v) => lista(v.cortadoHistorial)).filter((h) => h.cortado !== false).length, despues: base.IBZ.filter((t) => t.labor === 'corte' && t.pasada).length }] },
    { titulo: 'Fotos y documentos distintos', unidad: 'n', filas: [{ que: 'Total', antes: urls.size, despues: -1 }] },
  ];
}
/** Con decimales a los dos lados, cada pasada puede variar medio metro al redondear. */
export const cuadra = (c: Cuadre, f: Fila) => Math.abs(f.antes - f.despues) <= (c.margen ? Math.max(1, c.margen * 15) : 0);

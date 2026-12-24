// La certificación de un mes. Pantalla, servidor y PDF usan esta misma cuenta: no hay otra.
import { eur, porCantidad, type Centimos } from './dinero.ts';
import { nombreMes, ultimoDia, type Dia } from './fechas.ts';
import type { Importe } from './importes.ts';
import { esObra, gastosDe } from './operaciones.ts';
import type { Autoria, Trabajo } from './tipos.ts';

export interface Empresa { nombre: string; nif: string; direccion: string; cp: string; ciudad: string; telefono: string; correo: string }
export const EMPRESA: Record<keyof Empresa, string> = { nombre: 'Empresa', nif: 'NIF', direccion: 'Dirección', cp: 'Código postal', ciudad: 'Ciudad', telefono: 'Teléfono', correo: 'Correo' };
/** Importe que vale desde un mes o un día. Cambiarlo hoy no altera lo anterior. */
export interface Vigencia { desde: string; importe: Centimos }
export interface Contrato { expediente: string; empresa: Empresa; cliente: Empresa; fijos: Vigencia[]; cambiado?: Autoria; version: number }
export interface Catalogo { lista: Record<string, { nombre: string; baja?: boolean }>; version: number }
export type Precios = Record<string, Vigencia[]>;

export interface Ajuste { tipo: 'penalizacion' | 'regularizacion'; concepto: string; importe: Centimos }
export interface LineaMes { nombre: string; cantidad: number; precio: Centimos | null; material?: string }
export interface Certificacion {
  id: string;
  estado: 'borrador' | 'emitida';
  numero: string;
  ajustes: Record<string, Ajuste>;
  /** Material de los preventivos del mes, que no sale de ninguna incidencia */
  lineas: Record<string, LineaMes>;
  emision?: Autoria & { cuenta: Cuenta; expediente: string; empresa: Empresa; cliente: Empresa };
  reaperturas: (Autoria & { motivo: string; total: Centimos })[];
  cambiado: Autoria;
  version: number;
}
export interface Linea { id: string; trabajo?: string; ref: string; nombre: string; cantidad: number; precio: Centimos | null; importe: Centimos }
export interface Obra { trabajo: string; ref: string; nombre: string; importe: Centimos; aprobada: boolean; excepcion: string }
export type Problema = { que: 'fijo' } | { que: 'precio'; linea: string; trabajo?: string; nombre: string } | { que: 'importe'; trabajo: string; nombre: string } | { que: 'aprobacion'; trabajo: string; nombre: string };
export interface Cuenta {
  mes: string;
  fijo: Centimos;
  ajustes: (Ajuste & { id: string })[];
  material: Linea[];
  obras: Obra[];
  totales: { fijo: Centimos; ajustes: Centimos; neto: Centimos; material: Centimos; obras: Centimos; total: Centimos };
  /** Los que entran, para marcarlos al emitir */
  trabajos: string[];
}

/** El importe que valía ese día o ese mes. null si todavía no había ninguno. */
export function vigente(l: Vigencia[] | undefined, cuando: string): Centimos | null {
  return [...(l ?? [])].filter((x) => x.desde <= cuando).sort((a, b) => b.desde.localeCompare(a.desde))[0]?.importe ?? null;
}
/** Mes en que se cobra un trabajo. Si el suyo ya se emitió, pasa al siguiente sin emitir. */
export function mesDeCobro(t: Trabajo, i: Importe | undefined, emitidos: ReadonlySet<string>): string | null {
  if (!t.completado || i?.mes === 'no' || t.sinCobro) return null;
  let m = i?.mes || t.completado.dia.slice(0, 7);
  while (emitidos.has(m)) m = mesMas(m, 1);
  return m;
}
export const mesMas = (mes: string, n: number): string => {
  const [a, m] = mes.split('-').map(Number) as [number, number], x = a * 12 + m - 1 + n;
  return `${Math.floor(x / 12)}-${String((x % 12) + 1).padStart(2, '0')}`;
};

export interface Entrada {
  mes: string;
  cert: Certificacion | null;
  contrato: Contrato | null;
  precios: Precios;
  trabajos: Trabajo[];
  importes: Record<string, Importe | undefined>;
  emitidos: ReadonlySet<string>;
}
/** Con qué número la conoce el cliente. */
export const refDe = (t: Trabajo): string => t.aviso || t.numero || '';
export const calculaPrecio = (t: Trabajo, i: Importe | undefined, gasto: string, precios: Precios): Centimos | null => {
  const g = t.materiales[gasto];
  return i?.precios[gasto] ?? (g?.material ? vigente(precios[g.material], (t.completado?.dia ?? g.en.slice(0, 10)) as Dia) : null);
};
/** Lo que se cobra por un trabajo, línea a línea. */
export function lineasDe(t: Trabajo, i: Importe | undefined, precios: Precios): Linea[] {
  const ref = refDe(t);
  // Importe cerrado: vale el total puesto a mano y no se suma además el material.
  if (i?.venta !== null && i?.venta !== undefined) return [{ id: t.id, trabajo: t.id, ref, nombre: t.titulo, cantidad: 1, precio: i.venta, importe: i.venta }];
  return gastosDe(t).map(([id, g]) => { const p = calculaPrecio(t, i, id, precios); return { id, trabajo: t.id, ref, nombre: g.nombre, cantidad: g.cantidad, precio: p, importe: p === null ? 0 : porCantidad(g.cantidad, p) }; });
}
const suma = (l: { importe: Centimos }[]) => l.reduce((s, x) => s + x.importe, 0);
const porRef = (a: Trabajo, b: Trabajo) => (a.numero ?? '').localeCompare(b.numero ?? '', 'es', { numeric: true });

export function calcula(e: Entrada): { cuenta: Cuenta; problemas: Problema[] } {
  const problemas: Problema[] = [], fijo = vigente(e.contrato?.fijos, e.mes);
  if (fijo === null) problemas.push({ que: 'fijo' });
  const ts = e.trabajos.filter((t) => t.modulo === 'incidencias' && t.porCobrar && mesDeCobro(t, e.importes[t.id], e.emitidos) === e.mes).sort(porRef);
  const ajustes = Object.entries(e.cert?.ajustes ?? {}).map(([id, a]) => ({ id, ...a })).sort((a, b) => a.id.localeCompare(b.id));
  const material: Linea[] = Object.entries(e.cert?.lineas ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([id, l]) => {
    const p = l.precio ?? (l.material ? vigente(e.precios[l.material], ultimoDia(e.mes)) : null);
    return { id, ref: 'Preventivos', nombre: l.nombre, cantidad: l.cantidad, precio: p, importe: p === null ? 0 : porCantidad(l.cantidad, p) };
  });
  const obras: Obra[] = [];
  for (const t of ts) {
    const i = e.importes[t.id];
    if (!esObra(t)) { material.push(...lineasDe(t, i, e.precios)); continue; }
    const aprobada = !!i?.presupuesto?.aena, excepcion = i?.excepcion?.motivo ?? '', venta = i?.venta ?? null;
    if (venta === null) problemas.push({ que: 'importe', trabajo: t.id, nombre: t.titulo });
    if (!aprobada && !excepcion) problemas.push({ que: 'aprobacion', trabajo: t.id, nombre: t.titulo });
    obras.push({ trabajo: t.id, ref: refDe(t), nombre: t.titulo, importe: venta ?? 0, aprobada, excepcion });
  }
  for (const l of material) if (l.precio === null) problemas.push({ que: 'precio', linea: l.id, nombre: l.nombre, ...(l.trabajo && { trabajo: l.trabajo }) });
  const f = fijo ?? 0, a = suma(ajustes), m = suma(material), o = suma(obras);
  return {
    problemas,
    cuenta: { mes: e.mes, fijo: f, ajustes, material, obras, trabajos: ts.map((t) => t.id), totales: { fijo: f, ajustes: a, neto: f + a, material: m, obras: o, total: f + a + m + o } },
  };
}
export const certVacia = (mes: string, firma: Autoria): Certificacion => ({ id: mes, estado: 'borrador', numero: '', ajustes: {}, lineas: {}, reaperturas: [], cambiado: firma, version: 0 });
export const tituloCert = (mes: string) => `Certificación de ${nombreMes(mes).toLowerCase()}`;
export const diferencia = (d: Centimos) => (d === 0 ? 'Igual que el anterior' : `${eur(Math.abs(d))} ${d < 0 ? 'menos' : 'más'}`);

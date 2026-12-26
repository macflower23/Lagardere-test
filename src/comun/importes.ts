// Lo económico de cada incidencia: precios, presupuesto y mes de certificación. Va en un
// documento aparte del trabajo porque solo lo recibe quien tiene permiso para ver importes.
import { esImporte, eur, redondea, type Centimos } from './dinero.ts';
import { diaDe, enCorto, esDia, nombreMes, type Dia } from './fechas.ts';
import { ErrorOp, esId, gastosDe, type Cambio, type Quien } from './operaciones.ts';
import { puede, type Permiso } from './permisos.ts';
import type { Autoria, Paso, Trabajo } from './tipos.ts';

export type Clase = 'oferta' | 'propio' | 'pedido';
export const CLASE: Record<Clase, string> = { oferta: 'Oferta de subcontrata', propio: 'Presupuesto propio', pedido: 'Pedido' };
export interface Documento extends Autoria { clase: Clase; nombre: string; archivo: string; tipo: string; baja?: Autoria }
export type Hito = Autoria & { dia: Dia; importe?: Centimos };
export interface Presupuesto {
  documentos: Record<string, Documento>;
  /** Lo hace la empresa: no hay oferta que esperar */
  sinOferta: boolean;
  interno?: Hito; enviado?: Hito; aena?: Hito; ejecutado?: Hito;
  rechazo?: Autoria & { motivo: string };
}
export interface Importe {
  id: string;
  modulo: 'incidencias';
  numero: string;
  titulo: string;
  /** Precio por unidad puesto a mano en una línea de material */
  precios: Record<string, Centimos>;
  coste: Centimos | null;
  venta: Centimos | null;
  /** Mes en que se cobra si no es el que le toca. «no» = no se cobra */
  mes: string;
  motivoMes: string;
  /** Se cobra sin aprobación de AENA, con explicación */
  excepcion?: Autoria & { motivo: string };
  presupuesto?: Presupuesto;
  certificada?: string;
  /** Sigue pendiente de algo: es lo que se carga al abrir la app */
  vivo: boolean;
  cambiado: Autoria;
  version: number;
}
export const importeVacio = (t: Trabajo, firma: Autoria): Importe => ({
  id: t.id, modulo: 'incidencias', numero: t.numero ?? '', titulo: t.titulo, precios: {}, coste: null, venta: null, mes: '', motivoMes: '', vivo: true, cambiado: firma, version: 0,
});

/* ---------- Presupuesto ---------- */
export const documentosDe = (p: Presupuesto | undefined, c?: Clase) =>
  Object.entries(p?.documentos ?? {}).filter(([, d]) => !d.baja && (!c || d.clase === c)).sort(([, a], [, b]) => a.en.localeCompare(b.en));
/** El paso sale de lo que hay, no de una etiqueta puesta a mano: así no se puede quedar desfasado. */
export function pasoDe(i: Importe): Paso | undefined {
  const p = i.presupuesto;
  if (!p) return undefined;
  if (p.aena) return 'aena';
  if (p.interno) return 'interno';
  if (p.rechazo) return 'rechazado';
  if ((!p.sinOferta && !documentosDe(p, 'oferta').length) || i.coste === null || i.venta === null) return 'oferta';
  return documentosDe(p, 'propio').length ? 'aprobar' : 'propio';
}
export const PASO: Record<Paso, { nombre: string; falta: string; color: string }> = {
  oferta: { nombre: 'Falta oferta', falta: 'Oferta de la subcontrata, coste y venta', color: 'ambar' },
  propio: { nombre: 'Por preparar', falta: 'Presupuesto propio en PDF', color: 'ambar' },
  aprobar: { nombre: 'Por aprobar', falta: 'Tu aprobación', color: 'viola' },
  interno: { nombre: 'Aprobado', falta: 'Respuesta de AENA', color: 'azul' },
  aena: { nombre: 'Aprobado', falta: 'Nada', color: 'verde' },
  rechazado: { nombre: 'Rechazado', falta: 'Corregirlo y volver a presentarlo', color: 'rojo' },
};
/** Cómo se dice el paso de un presupuesto: con la oferta puesta, o si no hace falta, lo que falta es el importe. */
export const nombrePaso = (i: Importe): string => { const k = pasoDe(i), p = i.presupuesto; return !k ? '' : k === 'oferta' && (p!.sinOferta || documentosDe(p, 'oferta').length) ? 'Falta importe' : PASO[k].nombre; };
/** Las dos formas de decirlo, para que nadie confunda margen con recargo. */
export function margenes(coste: Centimos | null, venta: Centimos | null) {
  if (coste === null || venta === null) return null;
  const g = venta - coste;
  return { ganancia: g, sobreVenta: venta ? redondea((g / venta) * 1000) / 10 : null, sobreCoste: coste ? redondea((g / coste) * 1000) / 10 : null };
}

/* ---------- Cambios ---------- */
export type Accion =
  | { que: 'precio'; gasto: string; precio: Centimos | null }
  | { que: 'cifras'; coste: Centimos | null; venta: Centimos | null }
  | { que: 'mes'; mes: string; motivo: string }
  | { que: 'excepcion'; motivo: string }
  | { que: 'abrir' }
  | { que: 'sinOferta'; valor: boolean }
  | { que: 'documento'; id: string; clase: Clase; archivo: string; nombre: string; tipo: string }
  | { que: 'quitar'; id: string }
  | { que: 'aprobar' }
  | { que: 'rechazar'; motivo: string }
  | { que: 'retirar'; motivo: string }
  | { que: 'hito'; hito: 'enviado' | 'aena' | 'ejecutado'; dia: Dia | null };
/** Aprobar, rechazar y cobrar sin aprobación es de quien aprueba; el resto, de quien planifica y ve importes. */
export const permisoDe = (a: Accion): Permiso =>
  a.que === 'aprobar' || a.que === 'rechazar' || a.que === 'retirar' || a.que === 'excepcion' || (a.que === 'hito' && a.hito === 'aena') ? 'aprobar' : 'planificar';

const no = (c: 'permiso' | 'datos' | 'estado', m: string): never => { throw new ErrorOp(c, m); };
const frase = (v: unknown, max = 500): string => {
  const t = typeof v === 'string' ? v.trim() : '';
  return t && t.length <= max ? t : no('datos', t ? `Máximo ${max} caracteres` : 'Falta el motivo');
};
const cent = (v: unknown): Centimos | null => (v === null || (esImporte(v) && v >= 0 && v <= 1e10) ? v : no('datos', 'Importe no válido'));
const enEuros = (v: Centimos | null | undefined) => (v === null || v === undefined ? '' : eur(v));
export const esMes = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(v);

export function aplicaImporte(antes: Importe | null, t: Trabajo, a: Accion, q: Quien, firma: Autoria): { importe: Importe; cambios: Cambio[] } {
  if (t.modulo !== 'incidencias') return no('datos', 'Este trabajo no lleva importes');
  if (t.baja) return no('estado', 'Este trabajo está dado de baja');
  if (!puede(q.miembro, 'importes') || !puede(q.miembro, permisoDe(a))) return no('permiso', 'No tienes permiso para hacer esto');
  const v = antes ?? importeVacio(t, firma);
  const cert = t.certificado ?? v.certificada;
  if (cert && !(a.que === 'documento' && a.clase === 'pedido')) return no('estado', `Está en la certificación de ${nombreMes(cert).toLowerCase()}. Hay que reabrirla antes`);
  const n: Importe = { ...v, numero: t.numero ?? v.numero, titulo: t.titulo, cambiado: firma, version: v.version + 1 }, p = v.presupuesto;
  const fin = (campo: string, x: string, y: string) => { n.vivo = !n.certificada && n.mes !== 'no'; return { importe: n, cambios: [{ campo, antes: x, despues: y }] }; };
  const con = (c: Partial<Presupuesto>) => { n.presupuesto = { ...(p ?? no('estado', 'Este trabajo no tiene presupuesto')), ...c }; };
  const sinAprobar = () => { if (p?.interno || p?.aena) no('estado', 'Ya está aprobado. Retira antes la aprobación'); };

  switch (a.que) {
    case 'precio': {
      const g = gastosDe(t).find(([id]) => id === a.gasto)?.[1] ?? no('datos', 'Ese material ya no está en el trabajo');
      n.precios = { ...v.precios };
      const x = cent(a.precio);
      if (x === null) delete n.precios[a.gasto]; else n.precios[a.gasto] = x;
      return fin(`Precio de ${g.nombre}`, enEuros(v.precios[a.gasto]), enEuros(x));
    }
    case 'cifras': {
      sinAprobar();
      const c = cent(a.coste), w = cent(a.venta), ver = (x: Centimos | null, y: Centimos | null) => [x !== null && `coste ${eur(x)}`, y !== null && `venta ${eur(y)}`].filter(Boolean).join(', ');
      Object.assign(n, { coste: c, venta: w });
      if (p?.rechazo) { const { rechazo: _, ...r } = p; n.presupuesto = r; }
      return fin('Importe', ver(v.coste, v.venta), ver(c, w));
    }
    case 'mes': {
      if (a.mes !== '' && a.mes !== 'no' && !esMes(a.mes)) return no('datos', 'Mes no válido');
      n.mes = a.mes;
      n.motivoMes = a.mes ? frase(a.motivo) : '';
      const ver = (m: string) => (m === 'no' ? 'No se cobra' : m ? nombreMes(m) : 'El que le toca');
      return fin('Se cobra en', ver(v.mes), ver(a.mes) + (n.motivoMes ? `: ${n.motivoMes}` : ''));
    }
    case 'excepcion':
      n.excepcion = { ...firma, motivo: frase(a.motivo) };
      return fin('Se cobra sin aprobación de AENA', '', n.excepcion.motivo);
    case 'abrir':
      if (p) return no('estado', 'Ya tiene presupuesto');
      n.presupuesto = { documentos: {}, sinOferta: false };
      return fin('Presupuesto', '', 'Abierto');
    case 'sinOferta':
      sinAprobar();
      con({ sinOferta: a.valor === true });
      return fin('Lo hace la empresa, sin subcontrata', p?.sinOferta ? 'Sí' : 'No', a.valor === true ? 'Sí' : 'No');
    case 'documento': {
      if (!esId(a.id) || !esId(a.archivo) || !Object.hasOwn(CLASE, a.clase)) return no('datos', 'Documento no válido');
      if (a.clase !== 'pedido') sinAprobar();
      if (p?.documentos[a.id]) return no('estado', 'Ese documento ya está');
      const { rechazo: _, ...r } = p ?? no('estado', 'Este trabajo no tiene presupuesto');
      n.presupuesto = { ...r, documentos: { ...r.documentos, [a.id]: { ...firma, clase: a.clase, archivo: a.archivo, nombre: frase(a.nombre, 160), tipo: a.tipo } } };
      return fin(CLASE[a.clase], '', a.nombre);
    }
    case 'quitar': {
      const d = p?.documentos[a.id];
      if (!d || d.baja) return no('datos', 'Ese documento ya no está');
      if (d.clase !== 'pedido') sinAprobar();
      con({ documentos: { ...p!.documentos, [a.id]: { ...d, baja: firma } } });
      return fin(CLASE[d.clase], d.nombre, '');
    }
    case 'aprobar':
      if (pasoDe(v) !== 'aprobar') return no('estado', 'Todavía falta algo para poder aprobarlo');
      con({ interno: { ...firma, dia: diaFirma(firma), importe: v.venta! } });
      return fin('Aprobación interna', '', eur(v.venta!));
    case 'rechazar': {
      if (!p || p.aena || (pasoDe(v) !== 'aprobar' && pasoDe(v) !== 'interno')) return no('estado', 'Ahora no se puede rechazar');
      const { interno: _i, enviado: _e, ...r } = p, motivo = frase(a.motivo);
      n.presupuesto = { ...r, rechazo: { ...firma, motivo } };
      return fin('Rechazado', PASO[pasoDe(v)!].nombre, motivo);
    }
    case 'retirar': {
      if (!p?.interno && !p?.aena) return no('estado', 'No hay ninguna aprobación que retirar');
      const { interno: _i, enviado: _e, aena: _a, ejecutado: _x, ...r } = p;
      n.presupuesto = r;
      return fin('Aprobación retirada', PASO[pasoDe(v)!].nombre, frase(a.motivo));
    }
    case 'hito': {
      const NOM = { enviado: 'Enviado a AENA', aena: 'Aprobado por AENA', ejecutado: 'Ejecutado' }, antesDe = { enviado: 'interno', aena: 'interno', ejecutado: 'aena' } as const;
      if (!Object.hasOwn(NOM, a.hito)) return no('datos', 'Paso desconocido');
      if (!p?.[antesDe[a.hito]]) return no('estado', a.hito === 'ejecutado' ? 'Antes tiene que aprobarlo AENA' : 'Antes tiene que estar aprobado aquí');
      const viejo = p[a.hito];
      if (a.dia === null) {
        if (a.hito === 'aena' && p.ejecutado) return no('estado', 'Ya está ejecutado');
        const r = { ...p };
        delete r[a.hito];
        n.presupuesto = r;
        return fin(NOM[a.hito], viejo ? enCorto(viejo.dia) : '', '');
      }
      if (!esDia(a.dia) || a.dia > diaFirma(firma)) return no('datos', 'La fecha no puede ser futura');
      con({ [a.hito]: { ...firma, dia: a.dia, ...(a.hito === 'aena' && { importe: v.venta! }) } });
      return fin(NOM[a.hito], viejo ? enCorto(viejo.dia) : '', enCorto(a.dia));
    }
    default:
      return no('datos', 'Acción desconocida');
  }
}
const diaFirma = (f: Autoria): Dia => diaDe(f.en);

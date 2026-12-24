// Todo cambio en un trabajo es una operación. El móvil la aplica para enseñar el resultado
// al momento y el servidor la vuelve a aplicar para guardarla: es la misma función.
import { diaDe, enCorto, esDia, esHora, nombreMes, type Dia } from './fechas.ts';
import { numero } from './dinero.ts';
import { MODULOS, puede, ve, type Miembro, type Modulo, type Permiso } from './permisos.ts';
import type { Autoria, CampoMedida, Comprobacion, Estado, Trabajo } from './tipos.ts';

export type Editable = Pick<Trabajo, 'titulo' | 'descripcion' | 'lugar' | 'zona' | 'categoria' | 'previsto' | 'hora' | 'tecnicos' | 'aviso' | 'maximo' | 'menor' | 'pedido'>;
export type Parte = Pick<Trabajo, 'horaInicio' | 'horaFin' | 'informe'>;
export type EstadoAMano = Exclude<Estado, 'completado'>;

type OpcionalAlCrear = 'aviso' | 'maximo' | 'menor' | 'pedido';
export interface Datos {
  crear: Omit<Editable, OpcionalAlCrear> & Partial<Pick<Editable, OpcionalAlCrear>> & { modulo: Modulo; campos?: CampoMedida[]; comprobaciones?: Comprobacion[] };
  editar: { cambios: Partial<Editable>; antes: Partial<Editable> };
  estado: { estado: EstadoAMano; motivo?: string; antes: Estado };
  completar: Record<string, never>;
  reabrir: { motivo: string };
  /** Corregir el día en que se resolvió: decide el mes de cobro. */
  resuelto: { dia: Dia; antes: Dia };
  comentar: { comentario: string; texto: string; menciones?: string[] };
  parte: { cambios: Partial<Parte>; antes: Partial<Parte> };
  /** Apuntar material gastado. Cantidad null lo quita. */
  gastar: { gasto: string; nombre: string; cantidad: number | null; material?: string };
  borrarComentario: { comentario: string };
  foto: { foto: string; archivo: string; tipo: string; ancho?: number; alto?: number };
  quitarFoto: { foto: string };
  sinFoto: { motivo: string };
  medir: { campo: string; valor: number; motivo?: string; antes: number | null };
  comprobar: { comprobacion: string; valor: 'bien' | 'mal' | null };
  baja: { motivo: string };
  recuperar: Record<string, never>;
}
export type TipoOp = keyof Datos;
export type Operacion<T extends TipoOp = TipoOp> = {
  [K in T]: { id: string; ap: string; trabajo: string; tipo: K; datos: Datos[K]; momento: string };
}[T];

export interface Conflicto { campo: string; actual: unknown; mio: unknown; por: string; en: string }
export type Codigo = 'permiso' | 'datos' | 'estado' | 'conflicto' | 'noexiste';
export class ErrorOp extends Error {
  readonly codigo: Codigo;
  readonly conflictos: Conflicto[];
  constructor(codigo: Codigo, mensaje: string, conflictos: Conflicto[] = []) {
    super(mensaje);
    this.codigo = codigo;
    this.conflictos = conflictos;
  }
}
const no = (codigo: Codigo, mensaje: string): never => { throw new ErrorOp(codigo, mensaje); };

export interface Cambio { campo: string; antes: string; despues: string }
export interface Aplicado { trabajo: Trabajo; cambios: Cambio[] }

export const ESTADO: Record<Estado, string> = {
  previsto: 'Pendiente', curso: 'En curso', material: 'Sin material', noaplica: 'No aplica', completado: 'Completado',
};
export const NOMBRE_CAMPO: Record<keyof Editable, string> = {
  titulo: 'Título', descripcion: 'Qué hacer', lugar: 'Lugar', zona: 'Zona', categoria: 'Categoría', previsto: 'Previsto', hora: 'Hora', tecnicos: 'Técnico',
  aviso: 'Nº de aviso', maximo: 'MÁXIMO', menor: 'Obra menor', pedido: 'Pedido de material',
};
export const NOMBRE_PARTE: Record<keyof Parte, string> = { horaInicio: 'Hora de inicio', horaFin: 'Hora de fin', informe: 'Nota para el informe' };
export const PEDIDO: Record<Trabajo['pedido'], string> = { '': 'Sin pedir', solicitado: 'Solicitado', listo: 'Listo' };
const LARGO: Partial<Record<keyof Editable, number>> = { titulo: 160, descripcion: 4000, lugar: 160, zona: 120, categoria: 60, aviso: 20 };

/* ---------- Comprobar lo que llega ---------- */
export const esId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(v) && !(v in Object.prototype) && !v.startsWith('__');
// Fuera caracteres de control, salvo saltos de línea y tabuladores.
const limpia = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
function texto(v: unknown, max: number, que: string, obligatorio = false): string {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') return no('datos', `${que}: texto no válido`);
  const t = limpia(v);
  if (obligatorio && !t) return no('datos', `Falta: ${que.toLowerCase()}`);
  if (t.length > max) return no('datos', `${que}: máximo ${max} caracteres`);
  return t;
}
function editable<K extends keyof Editable>(k: K, v: unknown): Editable[K] {
  const vale = (x: unknown) => x as Editable[K];
  if (k === 'previsto') return esDia(v) ? vale(v) : no('datos', 'Fecha no válida');
  if (k === 'hora') return v === '' || esHora(v) ? vale(v) : no('datos', 'Hora no válida');
  if (k === 'maximo' || k === 'menor') return typeof v === 'boolean' ? vale(v) : no('datos', `${NOMBRE_CAMPO[k]} no válido`);
  if (k === 'pedido') return v === '' || v === 'solicitado' || v === 'listo' ? vale(v) : no('datos', 'Pedido no válido');
  if (k === 'tecnicos') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return no('datos', 'Técnico no válido');
    const e = Object.entries(v);
    if (e.length > 12 || !e.every(([id, n]) => esId(id) && typeof n === 'string' && n.length <= 60)) return no('datos', 'Técnico no válido');
    return vale(v);
  }
  return vale(texto(v, LARGO[k] ?? 200, NOMBRE_CAMPO[k], k === 'titulo'));
}
export const EDITABLES = Object.keys(NOMBRE_CAMPO) as (keyof Editable)[];

function campos(v: unknown): CampoMedida[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 60) return no('datos', 'Medidas no válidas');
  return v.map((c: CampoMedida) => {
    const lim = [c?.min, c?.max].filter((x) => x !== undefined);
    if (!esId(c?.id) || !lim.every(Number.isFinite) || (c.min !== undefined && c.max !== undefined && c.min > c.max)) return no('datos', 'Medidas no válidas');
    return { id: c.id, nombre: texto(c.nombre, 80, 'Medida', true), unidad: texto(c.unidad, 12, 'Unidad'), ...(c.min !== undefined && { min: c.min }), ...(c.max !== undefined && { max: c.max }) };
  });
}
function comprobaciones(v: unknown): Comprobacion[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 100) return no('datos', 'Comprobaciones no válidas');
  return v.map((c: Comprobacion) => (esId(c?.id) ? { id: c.id, texto: texto(c.texto, 200, 'Comprobación', true) } : no('datos', 'Comprobaciones no válidas')));
}

/* ---------- Consultas sobre un trabajo ---------- */
export const fueraDeLimite = (c: CampoMedida, v: number): 'bajo' | 'alto' | null =>
  c.min !== undefined && v < c.min ? 'bajo' : c.max !== undefined && v > c.max ? 'alto' : null;
export const fotosDe = (t: Trabajo) => Object.entries(t.fotos).filter(([, f]) => !f.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
export const comentariosDe = (t: Trabajo) => Object.entries(t.comentarios).filter(([, c]) => !c.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
export const gastosDe = (t: Trabajo) => Object.entries(t.materiales).filter(([, g]) => !g.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
export const estaFuera = (t: Trabajo): boolean => t.campos.some((c) => { const m = t.medidas[c.id]; return !!m && !!fueraDeLimite(c, m.valor); });
export const estaAtrasado = (t: Trabajo, hoy: Dia): boolean => t.abierto && t.previsto < hoy;

/** Se cobra por un importe aprobado y no por el material gastado. */
export const esObra = (t: Trabajo): boolean => t.menor || !!t.presupuesto;
/** Terminado y con algo que cobrar: entra solo en el borrador de la certificación. */
export const hayQueCobrar = (t: Trabajo): boolean =>
  t.modulo === 'incidencias' && t.estado === 'completado' && !t.baja && !t.certificado && !t.sinCobro && (esObra(t) || gastosDe(t).length > 0);
/** Minutos trabajados. Un fin anterior al inicio es trabajo que pasa de medianoche. */
export function minutos(inicio: string, fin: string): number | null {
  if (!esHora(inicio) || !esHora(fin)) return null;
  const m = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  return (m(fin) - m(inicio) + 1440) % 1440;
}

/** Qué falta para poder completar, en el orden en que se hace. */
export type Falta = { que: 'foto' } | { que: 'comprobar'; n: number } | { que: 'medir'; campo: CampoMedida };
export function falta(t: Trabajo): Falta | null {
  if (!fotosDe(t).length && !t.sinFoto) return { que: 'foto' };
  const n = t.comprobaciones.filter((c) => !t.resultados[c.id]).length;
  if (n) return { que: 'comprobar', n };
  const campo = t.campos.find((c) => !t.medidas[c.id]);
  return campo ? { que: 'medir', campo } : null;
}

/* ---------- Permisos ---------- */
const PERMISO_OP: Record<TipoOp, Permiso> = {
  crear: 'planificar', editar: 'planificar', baja: 'planificar', recuperar: 'planificar', reabrir: 'planificar', resuelto: 'planificar',
  estado: 'trabajar', completar: 'trabajar', comentar: 'trabajar', borrarComentario: 'trabajar', foto: 'trabajar',
  quitarFoto: 'trabajar', sinFoto: 'trabajar', medir: 'trabajar', comprobar: 'trabajar', parte: 'trabajar', gastar: 'trabajar',
};
/** Un técnico puede avisar de algo nuevo, pero no planificar preventivos ni limpiezas. */
const AVISABLES: readonly Modulo[] = ['incidencias', 'vegetacion'];

export function puedeOperar(m: Miembro | null, uid: string, op: Operacion, t: Trabajo | null): boolean {
  const mod = op.tipo === 'crear' ? op.datos.modulo : t?.modulo;
  if (!mod || !ve(m, mod)) return false;
  if (puede(m, PERMISO_OP[op.tipo])) return true;
  if (!puede(m, 'trabajar')) return false;
  if (op.tipo === 'crear') return AVISABLES.includes(op.datos.modulo) && !op.datos.campos?.length && !op.datos.comprobaciones?.length && !Object.keys(op.datos.tecnicos ?? {}).length;
  // «Deshacer»: quien lo completó puede reabrirlo ese mismo día.
  if (op.tipo === 'reabrir') return t?.completado?.por === uid && diaDe(op.momento) === t.completado.dia;
  return false;
}

/* ---------- Aplicar ---------- */
const igual = (a: unknown, b: unknown): boolean => {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const k = Object.keys(a).sort();
    return k.join() === Object.keys(b).sort().join() && k.every((x) => igual((a as Record<string, unknown>)[x], (b as Record<string, unknown>)[x]));
  }
  return a === b;
};
export const enTexto = (campo: string, v: unknown): string => {
  if (v === undefined || v === null || v === '') return '';
  if (campo === 'previsto') return enCorto(String(v));
  if (campo === 'tecnicos') return Object.values(v as Record<string, string>).join(', ') || 'Sin asignar';
  if (campo === 'pedido') return PEDIDO[v as Trabajo['pedido']] ?? String(v);
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (campo === 'estado') return ESTADO[v as Estado] ?? String(v);
  return typeof v === 'number' ? numero(v) : String(v);
};

export interface Quien { uid: string; nombre: string; miembro: Miembro | null }

export function aplica(t: Trabajo | null, op: Operacion, quien: Quien, en: string): Aplicado {
  if (!esId(op.id) || !esId(op.trabajo) || Number.isNaN(Date.parse(op.momento))) return no('datos', 'Operación no válida');
  if (op.tipo === 'crear') {
    if (!MODULOS.includes(op.datos.modulo)) return no('datos', 'Módulo desconocido');
  } else if (!t) return no('noexiste', 'Este trabajo ya no existe');
  if (!puedeOperar(quien.miembro, quien.uid, op, t)) return no('permiso', 'No tienes permiso para hacer esto');

  // Se guarda la hora del móvil si es creíble: nunca futura ni de hace más de 45 días.
  const dif = Date.parse(en) - Date.parse(op.momento);
  const momento = dif < 0 || dif > 45 * 86_400_000 ? en : op.momento;
  const firma: Autoria = { por: quien.uid, nombre: quien.nombre, en, ...(dif > 120_000 && momento !== en && { movil: momento }) };

  if (op.tipo === 'crear') {
    if (t) return no('estado', 'Este trabajo ya existe');
    const d = op.datos;
    const base = Object.fromEntries(EDITABLES.map((k) => [k, editable(k, d[k] ?? (k === 'tecnicos' ? {} : k === 'maximo' || k === 'menor' ? false : ''))])) as unknown as Editable;
    const nuevo: Trabajo = {
      ...base, id: op.trabajo, modulo: d.modulo, estado: 'previsto', motivo: '', abierto: true,
      campos: campos(d.campos), comprobaciones: comprobaciones(d.comprobaciones),
      medidas: {}, resultados: {}, fotos: {}, sinFoto: '', comentarios: {},
      horaInicio: '', horaFin: '', informe: '', materiales: {}, porCobrar: false, creado: firma, cambiado: firma, version: 1,
    };
    return { trabajo: nuevo, cambios: [{ campo: 'Trabajo creado', antes: '', despues: nuevo.titulo }] };
  }

  const v = t as Trabajo;
  const n: Trabajo = { ...v, cambiado: firma, version: v.version + 1 };
  const fin = (...cambios: Cambio[]): Aplicado => { n.porCobrar = hayQueCobrar(n); return { trabajo: n, cambios }; };
  if (v.baja && op.tipo !== 'recuperar') return no('estado', 'Este trabajo está dado de baja');
  const cerrado = () => v.estado === 'completado' && no('estado', `Ya lo completó ${v.completado?.nombre ?? 'otra persona'}`);

  // Lo ya certificado no se mueve: habría dos cuentas distintas del mismo mes.
  const cobrado = () => v.certificado && no('estado', `Está en la certificación de ${nombreMes(v.certificado).toLowerCase()}. Hay que reabrirla antes`);
  // Después de completarlo, el parte y el material solo los corrige la oficina.
  const soloOficina = () => { if (!puede(quien.miembro, 'planificar')) cerrado(); };

  switch (op.tipo) {
    case 'parte': {
      soloOficina();
      const { cambios, antes } = op.datos, cs: Cambio[] = [], choques: Conflicto[] = [];
      for (const k of Object.keys(cambios ?? {}) as (keyof Parte)[]) {
        if (!Object.hasOwn(NOMBRE_PARTE, k)) return no('datos', 'Campo desconocido');
        const x = cambios[k], mio = k === 'informe' ? texto(x, 2000, NOMBRE_PARTE[k]) : x === '' || esHora(x) ? x : no('datos', 'Hora no válida');
        if (v[k] === mio) continue;
        if (v[k] !== (antes?.[k] ?? '')) choques.push({ campo: k, actual: v[k], mio, por: v.cambiado.nombre, en: v.cambiado.en });
        else { Object.assign(n, { [k]: mio }); cs.push({ campo: NOMBRE_PARTE[k], antes: v[k], despues: mio }); }
      }
      if (choques.length) throw new ErrorOp('conflicto', `${v.cambiado.nombre} ha cambiado lo mismo mientras tanto`, choques);
      return cs.length ? fin(...cs) : { trabajo: v, cambios: [] };
    }
    case 'gastar': {
      soloOficina();
      cobrado();
      const { gasto, cantidad, material } = op.datos;
      if (!esId(gasto) || (material !== undefined && !esId(material))) return no('datos', 'Material no válido');
      const a = v.materiales[gasto], tx = (g: { nombre: string; cantidad: number }) => `${numero(g.cantidad)} × ${g.nombre}`;
      if (cantidad === null) {
        if (!a || a.baja) return { trabajo: v, cambios: [] };
        n.materiales = { ...v.materiales, [gasto]: { ...a, baja: firma } };
        return fin({ campo: 'Material', antes: tx(a), despues: '' });
      }
      if (typeof cantidad !== 'number' || !(cantidad > 0) || cantidad > 100_000 || Math.abs(Math.round(cantidad * 1000) - cantidad * 1000) > 1e-6) return no('datos', 'La cantidad no es válida');
      const nuevo = { ...firma, nombre: texto(op.datos.nombre, 160, 'Material', true), cantidad, ...(material && { material }) };
      if (a && !a.baja && a.nombre === nuevo.nombre && a.cantidad === cantidad) return { trabajo: v, cambios: [] };
      if (!a && gastosDe(v).length >= 60) return no('datos', 'Máximo 60 materiales por trabajo');
      n.materiales = { ...v.materiales, [gasto]: nuevo };
      return fin({ campo: 'Material', antes: a && !a.baja ? tx(a) : '', despues: tx(nuevo) });
    }
    case 'editar': {
      if (op.datos.cambios && 'menor' in op.datos.cambios && op.datos.cambios.menor !== v.menor) cobrado();
      const { cambios, antes } = op.datos;
      const cs: Cambio[] = [], choques: Conflicto[] = [];
      for (const k of Object.keys(cambios ?? {}) as (keyof Editable)[]) {
        if (!EDITABLES.includes(k)) return no('datos', 'Campo desconocido');
        const mio = editable(k, cambios[k]);
        if (igual(v[k], mio)) continue;
        if (!igual(v[k], antes?.[k])) choques.push({ campo: k, actual: v[k], mio, por: v.cambiado.nombre, en: v.cambiado.en });
        else {
          Object.assign(n, { [k]: mio });
          cs.push({ campo: NOMBRE_CAMPO[k], antes: enTexto(k, v[k]), despues: enTexto(k, mio) });
        }
      }
      if (choques.length) throw new ErrorOp('conflicto', `${v.cambiado.nombre} ha cambiado lo mismo mientras tanto`, choques);
      return cs.length ? fin(...cs) : { trabajo: v, cambios: [] };
    }
    case 'estado': {
      cerrado();
      const { estado, antes } = op.datos;
      if (!['previsto', 'curso', 'material', 'noaplica'].includes(estado)) return no('datos', 'Estado desconocido');
      const motivo = texto(op.datos.motivo, 500, 'Motivo', estado === 'noaplica');
      if (v.estado === estado && v.motivo === motivo) return { trabajo: v, cambios: [] };
      if (v.estado !== antes && v.estado !== estado)
        throw new ErrorOp('conflicto', `${v.cambiado.nombre} lo ha dejado en «${ESTADO[v.estado]}»`, [{ campo: 'estado', actual: v.estado, mio: estado, por: v.cambiado.nombre, en: v.cambiado.en }]);
      Object.assign(n, { estado, motivo, abierto: estado !== 'noaplica' });
      if (n.abierto) delete n.cerrado; else n.cerrado = diaDe(momento);
      return fin({ campo: 'Estado', antes: ESTADO[v.estado], despues: ESTADO[estado] + (motivo ? `: ${motivo}` : '') });
    }
    case 'completar': {
      // Dos personas lo completan: vale la primera y la segunda queda en el historial.
      if (v.estado === 'completado') return { trabajo: v, cambios: [{ campo: 'Completado también por', antes: '', despues: quien.nombre }] };
      const f = falta(v);
      if (f) return no('estado', f.que === 'foto' ? 'Falta la foto o el motivo de no hacerla' : f.que === 'medir' ? `Falta anotar: ${f.campo.nombre}` : 'Faltan comprobaciones');
      Object.assign(n, { estado: 'completado', motivo: '', abierto: false, cerrado: diaDe(momento), completado: { ...firma, dia: diaDe(momento) } });
      return fin({ campo: 'Estado', antes: ESTADO[v.estado], despues: ESTADO.completado });
    }
    case 'reabrir': {
      if (v.abierto) return { trabajo: v, cambios: [] };
      cobrado();
      const motivo = texto(op.datos.motivo, 500, 'Motivo', true);
      Object.assign(n, { estado: 'previsto', motivo: '', abierto: true });
      delete n.completado;
      delete n.cerrado;
      return fin({ campo: 'Reabierto', antes: ESTADO[v.estado], despues: motivo });
    }
    case 'resuelto': {
      const c = v.completado, { dia, antes } = op.datos;
      if (!c) return no('estado', 'Todavía no está completado');
      cobrado();
      if (!esDia(dia) || dia > diaDe(en) || dia < '2020-01-01') return no('datos', 'La fecha no es válida');
      if (c.dia === dia) return { trabajo: v, cambios: [] };
      if (c.dia !== antes) throw new ErrorOp('conflicto', `${v.cambiado.nombre} ha cambiado la fecha mientras tanto`, [{ campo: 'resuelto', actual: enCorto(c.dia), mio: enCorto(dia), por: v.cambiado.nombre, en: v.cambiado.en }]);
      Object.assign(n, { cerrado: dia, completado: { ...c, dia } });
      return fin({ campo: 'Fecha de resolución', antes: enCorto(c.dia), despues: enCorto(dia) });
    }
    case 'comentar': {
      const { comentario } = op.datos;
      if (!esId(comentario)) return no('datos', 'Mensaje no válido');
      const t2 = texto(op.datos.texto, 2000, 'Mensaje', true);
      if (v.comentarios[comentario]) return { trabajo: v, cambios: [] };
      n.comentarios = { ...v.comentarios, [comentario]: { ...firma, texto: t2 } };
      return fin({ campo: 'Mensaje', antes: '', despues: t2 });
    }
    case 'borrarComentario': {
      const c = v.comentarios[op.datos.comentario];
      if (!c || c.baja) return { trabajo: v, cambios: [] };
      if (c.por !== quien.uid && !puede(quien.miembro, 'planificar')) return no('permiso', 'Solo puedes borrar tus mensajes');
      n.comentarios = { ...v.comentarios, [op.datos.comentario]: { ...c, baja: firma } };
      return fin({ campo: 'Mensaje borrado', antes: c.texto, despues: '' });
    }
    case 'foto': {
      const { foto, archivo, tipo, ancho, alto } = op.datos;
      if (!esId(foto) || !esId(archivo) || !/^image\/(jpeg|png|webp)$/.test(tipo)) return no('datos', 'Foto no válida');
      if (v.fotos[foto]) return { trabajo: v, cambios: [] };
      if (fotosDe(v).length >= 20) return no('datos', 'Máximo 20 fotos por trabajo');
      const medida = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 && (x as number) < 20000 ? (x as number) : undefined);
      const an = medida(ancho), al = medida(alto);
      n.fotos = { ...v.fotos, [foto]: { ...firma, archivo, tipo, ...(an && al && { ancho: an, alto: al }) } };
      n.sinFoto = '';
      return fin({ campo: 'Foto', antes: '', despues: 'Añadida' });
    }
    case 'quitarFoto': {
      const f = v.fotos[op.datos.foto];
      if (!f || f.baja) return { trabajo: v, cambios: [] };
      if (f.por !== quien.uid && !puede(quien.miembro, 'planificar')) return no('permiso', 'Solo puedes quitar tus fotos');
      if (v.estado === 'completado' && !puede(quien.miembro, 'planificar')) cerrado();
      n.fotos = { ...v.fotos, [op.datos.foto]: { ...f, baja: firma } };
      return fin({ campo: 'Foto', antes: 'Añadida', despues: 'Quitada' });
    }
    case 'sinFoto': {
      cerrado();
      const motivo = texto(op.datos.motivo, 500, 'Motivo', true);
      n.sinFoto = motivo;
      return fin({ campo: 'Sin foto', antes: v.sinFoto, despues: motivo });
    }
    case 'medir': {
      cerrado();
      const c = v.campos.find((x) => x.id === op.datos.campo);
      const { valor, antes } = op.datos;
      if (!c || !Number.isFinite(valor) || Math.abs(valor) > 1e9) return no('datos', 'Medida no válida');
      const motivo = texto(op.datos.motivo, 500, 'Motivo', !!fueraDeLimite(c, valor));
      const m = v.medidas[c.id];
      if (m && m.valor === valor && (m.motivo ?? '') === motivo) return { trabajo: v, cambios: [] };
      if (m && m.valor !== antes && m.valor !== valor)
        throw new ErrorOp('conflicto', `${m.nombre} ha anotado otro valor`, [{ campo: c.nombre, actual: m.valor, mio: valor, por: m.nombre, en: m.en }]);
      n.medidas = { ...v.medidas, [c.id]: { ...firma, valor, ...(motivo && { motivo }) } };
      return fin({ campo: c.nombre, antes: m ? `${numero(m.valor)} ${c.unidad}`.trim() : '', despues: `${numero(valor)} ${c.unidad}`.trim() + (motivo ? `: ${motivo}` : '') });
    }
    case 'comprobar': {
      cerrado();
      const c = v.comprobaciones.find((x) => x.id === op.datos.comprobacion);
      const { valor } = op.datos;
      if (!c || !(valor === null || valor === 'bien' || valor === 'mal')) return no('datos', 'Comprobación no válida');
      const r = { ...v.resultados }, a = r[c.id]?.valor ?? null;
      if (a === valor) return { trabajo: v, cambios: [] };
      if (valor) r[c.id] = { ...firma, valor }; else delete r[c.id];
      n.resultados = r;
      const t2 = (x: typeof valor) => (x === 'bien' ? 'Bien' : x === 'mal' ? 'Mal' : '');
      return fin({ campo: c.texto, antes: t2(a), despues: t2(valor) });
    }
    case 'baja': {
      cobrado();
      const motivo = texto(op.datos.motivo, 500, 'Motivo', true);
      n.baja = { ...firma, motivo };
      n.abierto = false;
      return fin({ campo: 'Dado de baja', antes: '', despues: motivo });
    }
    case 'recuperar': {
      if (!v.baja) return { trabajo: v, cambios: [] };
      delete n.baja;
      n.abierto = v.estado !== 'completado' && v.estado !== 'noaplica';
      return fin({ campo: 'Recuperado', antes: v.baja.motivo, despues: '' });
    }
    default:
      return no('datos', 'Operación desconocida');
  }
}

/** Aplica encima lo que sigue pendiente de enviar. Lo que no encaja se deja como estaba. */
export function conPendientes(t: Trabajo | null, ops: Operacion[], quien: Quien): Trabajo | null {
  return ops.reduce<Trabajo | null>((a, op) => {
    try { return aplica(a, op, quien, op.momento).trabajo; } catch { return a; }
  }, t);
}

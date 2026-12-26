// Todo cambio en un trabajo es una operación. El móvil la aplica para enseñar el resultado
// al momento y el servidor la vuelve a aplicar para guardarla: es la misma función.
import { diaDe, enCorto, esDia, esHora, nombreMes, type Dia } from './fechas.ts';
import { numero } from './dinero.ts';
import { MODULOS, puede, ve, type Miembro, type Modulo, type Permiso } from './permisos.ts';
import { casillas, CLASES, COLORES, claveR, conNa, fueraDeLimite, MODELO, responde, vacias, type Bloque, type Columna, type Fila, type Plantilla, type Respuesta } from './fichas.ts';
import { esJunto, leeSitio } from './geo.ts';
import { AVISOS, fichaDeLabor, LABOR, PELIGROS, type Labor } from './vegetacion.ts';
import type { Autoria, Estado, Trabajo } from './tipos.ts';

export type Editable = Pick<Trabajo, 'titulo' | 'descripcion' | 'lugar' | 'zona' | 'categoria' | 'previsto' | 'hora' | 'tecnicos' | 'aviso' | 'maximo' | 'menor' | 'pedido' | 'hasta' | 'punto' | 'correctiva' | 'apertura'>;
export type Parte = Pick<Trabajo, 'horaInicio' | 'horaFin' | 'informe'>;
export type EstadoAMano = Exclude<Estado, 'completado'>;

type OpcionalAlCrear = 'aviso' | 'maximo' | 'menor' | 'pedido' | 'hasta' | 'punto' | 'correctiva' | 'apertura';
export interface Datos {
  crear: Omit<Editable, OpcionalAlCrear> & Partial<Pick<Editable, OpcionalAlCrear>> & { modulo: Modulo; tipo?: string; tipoVersion?: number; ficha?: Pick<Plantilla, 'bloques' | 'importante' | 'herramienta' | 'color' | 'fotoOpcional'>; aposta?: boolean; labor?: Labor; zonaId?: string };
  /** `sinFecha`: se deshace un cambio de día de algo que no tenía ninguno puesto. Solo vale si se lo quitó ese cambio. */
  editar: { cambios: Partial<Editable>; antes: Partial<Editable>; sinFecha?: boolean };
  estado: { estado: EstadoAMano; motivo?: string; antes: Estado };
  /** `dia`: se hizo otro día y se apunta ahora. Solo en Vegetación y Limpieza. */
  completar: { dia?: Dia };
  /** `deshacer`: no se corrige nada, se quita un toque. Vuelve el día que tuviera apuntado (o ninguno) y, si `libre`, a no ser de nadie. */
  reabrir: { motivo: string; deshacer?: { hecho: Dia | ''; libre: boolean } };
  /** Corregir el día en que se resolvió: decide el mes de cobro. */
  resuelto: { dia: Dia; antes: Dia };
  comentar: { comentario: string; texto: string; menciones?: string[] };
  parte: { cambios: Partial<Parte>; antes: Partial<Parte> };
  /** Apuntar material gastado. Cantidad null lo quita. */
  gastar: { gasto: string; nombre: string; cantidad: number | null; material?: string; lugar?: string };
  borrarComentario: { comentario: string };
  foto: { foto: string; archivo: string; tipo: string; ancho?: number; alto?: number; bloque?: string };
  quitarFoto: { foto: string };
  sinFoto: { motivo: string };
  /** Contestar un punto de la ficha. `valor` null lo deja sin contestar. */
  responder: { bloque: string; valor: number | string | null; na?: boolean; motivo?: string; donde?: string; antes: number | string | null };
  /** Rellenar varias casillas de una tabla a la vez. Cada una dice lo que había. */
  tabla: { bloque: string; cambios: Record<string, { valor: number | string | null; antes: number | string | null }> };
  /** Lo desbrozado: cuadros del contorno `forma`. Vacío lo borra. La superficie la calcula el servidor. */
  pintar: { forma: number; celdas: string; m2: number; total: number; antes: string };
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
  aviso: 'Nº de aviso', maximo: 'MÁXIMO', menor: 'Obra menor', pedido: 'Pedido de material', hasta: 'Hasta', punto: 'Punto en el plano', correctiva: 'Correctiva', apertura: 'Fecha de apertura',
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
  if (k === 'hasta' || k === 'apertura') return v === '' || esDia(v) ? vale(v) : no('datos', 'Fecha no válida');
  if (k === 'punto') return v === '' || leeSitio(v) ? vale(v) : no('datos', 'El punto del plano no es válido');
  if (k === 'maximo' || k === 'menor' || k === 'correctiva') return typeof v === 'boolean' ? vale(v) : no('datos', `${NOMBRE_CAMPO[k]} no válido`);
  if (k === 'pedido') return v === '' || v === 'solicitado' || v === 'listo' ? vale(v) : no('datos', 'Pedido no válido');
  if (k === 'tecnicos') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return no('datos', 'Técnico no válido');
    const e = Object.entries(v);
    if (e.length > 12 || !e.every(([id, n]) => esId(id) && typeof n === 'string' && n.length <= 60)) return no('datos', 'Técnico no válido');
    return vale(v);
  }
  return vale(texto(v, LARGO[k] ?? 200, NOMBRE_CAMPO[k], k === 'titulo'));
}
/** Los trabajos de antes no llevan los campos nuevos: sin campo es lo mismo que vacío. */
export const valorDe = <K extends keyof Editable>(t: Partial<Editable>, k: K): Editable[K] => (t[k] ?? (k === 'maximo' || k === 'menor' || k === 'correctiva' ? false : k === 'tecnicos' ? {} : '')) as Editable[K];
export const EDITABLES = Object.keys(NOMBRE_CAMPO) as (keyof Editable)[];

const OPCIONES_MAX = 60;
/** Comprueba la ficha de un tipo y la deja limpia, sin nada que no toque a cada clase de bloque. */
export function leeBloques(v: unknown): Bloque[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 120) return no('datos', 'La ficha no es válida');
  const ids = new Set<string>();
  return v.map((b: Bloque) => {
    if (!esId(b?.id) || ids.has(b.id) || !CLASES.includes(b.clase)) return no('datos', 'La ficha no es válida');
    ids.add(b.id);
    const l = { ...b }, t = texto(l.texto, l.clase === 'texto' ? 2000 : 200, 'Nombre del bloque', !['imagen', 'foto', 'material', 'tabla'].includes(l.clase));
    const lista = (x: unknown, que: string) => { if (!Array.isArray(x) || x.length > OPCIONES_MAX) return no('datos', `${que}: máximo ${OPCIONES_MAX}`); return x.map((y) => texto(y, 120, que)).filter(Boolean); };
    const o: Bloque = { id: l.id, clase: l.clase, texto: t };
    if (l.ayuda) o.ayuda = texto(l.ayuda, 160, 'Ayuda');
    if (l.opcional) o.opcional = true;
    if (l.oculto) o.oculto = true;
    if (l.clase === 'numero') {
      o.unidad = texto(l.unidad, 12, 'Unidad');
      for (const k of ['min', 'max'] as const) if (l[k] !== undefined && l[k] !== null) o[k] = typeof l[k] === 'number' && Number.isFinite(l[k]) ? l[k] : no('datos', `${t}: el límite no es un número`);
      if (o.min !== undefined && o.max !== undefined && o.min > o.max) return no('datos', `${t}: el mínimo es mayor que el máximo`);
      if (l.riesgo) o.riesgo = true;
    }
    if (l.clase === 'sino') { if (l.donde) o.donde = true; if (l.malo === 'si' || l.malo === 'no') o.malo = l.malo; }
    if (l.clase === 'elige') { o.opciones = lista(l.opciones, 'Opciones'); if (o.opciones.length < 2) return no('datos', `${t}: pon al menos dos opciones`); }
    if (l.clase === 'material') { o.lugares = lista(l.lugares ?? [], 'Ubicaciones'); o.opciones = lista(l.opciones ?? [], 'Materiales'); }
    if (l.clase === 'imagen') {
      if (l.archivo) o.archivo = esId(l.archivo) ? l.archivo : no('datos', 'Imagen no válida');
      if (l.tabla) { if (!Array.isArray(l.tabla) || l.tabla.length > 80) return no('datos', 'Tabla del plano: máximo 80 filas'); o.tabla = l.tabla.map((f) => ({ a: texto(f?.a, 30, 'Código'), b: texto(f?.b, 120, 'Nombre') })).filter((f) => f.a || f.b); }
    }
    if (l.clase === 'tabla') Object.assign(o, leeTabla(l));
    return o;
  });
}
const FILAS_MAX = 120;
function leeTabla(l: Bloque): Pick<Bloque, 'filas' | 'columnas' | 'modelo'> {
  const F = l.filas, C = l.columnas, mal = () => no('datos', 'La tabla no es válida'), corto = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(x) && !(x in Object.prototype);
  if (!Array.isArray(F) || !Array.isArray(C) || !F.length || F.length > FILAS_MAX || !C.length || C.length > 6) return mal();
  if (new Set(F.map((f) => f?.id)).size !== F.length || new Set(C.map((c) => c?.id)).size !== C.length || ![...F, ...C].every((x) => corto(x?.id))) return mal();
  const columnas = C.map((c): Columna => {
    if (!['elige', 'numero', 'corto'].includes(c.clase)) return mal();
    const ops = c.clase === 'elige' ? (Array.isArray(c.opciones) && c.opciones.length > 1 && c.opciones.length <= 5 ? c.opciones.map((x) => texto(x, 20, 'Opción', true)) : mal()) : undefined;
    return { id: c.id, clase: c.clase, texto: texto(c.texto, 60, 'Columna', true), ...(ops && { opciones: ops }), ...(ops && Array.isArray(c.nombres) && c.nombres.length === ops.length && { nombres: c.nombres.map((x) => texto(x, 30, 'Opción')) }), ...(ops && c.malo && ops.includes(c.malo) && { malo: c.malo }), ...(c.unidad && { unidad: texto(c.unidad, 12, 'Unidad') }), ...(c.opcional && { opcional: true }), ...(c.pone && C.some((x) => x.id === c.pone!.col && x.clase === 'corto') && { pone: { col: c.pone.col, texto: texto(c.pone.texto, 60, 'Texto') } }) };
  });
  const filas = F.map((f): Fila => ({ id: f.id, a: texto(f.a, 80, 'Fila', true), ...(f.sub && { sub: texto(f.sub, 80, 'Fila') }), ...(f.grupo && { grupo: texto(f.grupo, 60, 'Grupo') }), ...(Array.isArray(f.colores) && f.colores.length && { colores: f.colores.slice(0, 6).map((x) => texto(x, 30, 'Color')) }), ...(Array.isArray(f.solo) && { solo: f.solo.filter((x) => columnas.some((c) => c.id === x)) }) }));
  return { filas, columnas, ...(l.modelo && Object.hasOwn(MODELO, l.modelo) && { modelo: l.modelo }) };
}

/* ---------- Consultas sobre un trabajo ---------- */
export const fotosDe = (t: Trabajo) => Object.entries(t.fotos).filter(([, f]) => !f.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
export const comentariosDe = (t: Trabajo) => Object.entries(t.comentarios).filter(([, c]) => !c.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
export const gastosDe = (t: Trabajo) => Object.entries(t.materiales).filter(([, g]) => !g.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
export const estaFuera = (t: Trabajo): boolean => t.bloques.some((b) => b.clase === 'numero' && !!fueraDeLimite(b, t.respuestas[b.id]?.valor));
/** Cuándo se abrió: la fecha puesta a mano o, si no hay, el día en que se apuntó. */
export const aperturaDe = (t: Trabajo): Dia => t.apertura || diaDe(t.creado.en);
export const estaAtrasado = (t: Trabajo, hoy: Dia): boolean => t.abierto && !t.sinFecha && (t.hasta || t.previsto) < hoy;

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
export type Falta = { que: 'pintar' } | { que: 'foto'; bloque?: Bloque } | { que: 'responder'; bloque: Bloque; n: number };
export const visibles = (t: Pick<Trabajo, 'bloques'>) => t.bloques.filter((b) => !b.oculto);
export function falta(t: Trabajo): Falta | null {
  if (t.labor === 'desbroce' && !t.pasada) return { que: 'pintar' };
  const fotos = fotosDe(t), V = visibles(t), pideFoto = !t.sinFoto && !t.fotoOpcional && !fotos.length;
  // Si la ficha dice dónde va cada foto, se sigue su orden; si no, la foto va primero.
  if (pideFoto && !V.some((b) => b.clase === 'foto')) return { que: 'foto' };
  const l = V.filter((b) => !b.opcional && (b.clase === 'foto' ? !t.sinFoto && !fotos.some(([, f]) => f.bloque === b.id) : b.clase === 'tabla' ? vacias(b, t.respuestas).length > 0 : responde(b) && !t.respuestas[b.id])), b = l[0];
  if (b) return b.clase === 'foto' ? { que: 'foto', bloque: b } : { que: 'responder', bloque: b, n: l.reduce((a, x) => a + (x.clase === 'tabla' ? vacias(x, t.respuestas).length : 1), 0) };
  return pideFoto ? { que: 'foto' } : null;
}

/* ---------- Permisos ---------- */
const PERMISO_OP: Record<TipoOp, Permiso> = {
  crear: 'planificar', editar: 'planificar', baja: 'planificar', recuperar: 'planificar', reabrir: 'planificar', resuelto: 'planificar',
  estado: 'trabajar', completar: 'trabajar', comentar: 'trabajar', borrarComentario: 'trabajar', foto: 'trabajar',
  quitarFoto: 'trabajar', sinFoto: 'trabajar', responder: 'trabajar', tabla: 'trabajar', pintar: 'trabajar', parte: 'trabajar', gastar: 'trabajar',
};
/** Un técnico puede avisar de algo nuevo, pero no planificar preventivos ni limpiezas. */
export const AVISABLES: readonly Modulo[] = ['incidencias', 'vegetacion', 'limpieza'];
/** En Ibiza quien está en el campo corrige lo suyo: la fecha, lo pintado o un registro de más. */
export const CAMPO: readonly Modulo[] = ['vegetacion', 'limpieza'];
const SUYOS = ['titulo', 'descripcion', 'categoria', 'lugar', 'punto', 'correctiva', 'previsto'];
export const esSuyo = (t: Trabajo | null, uid: string) => !!t && CAMPO.includes(t.modulo) && !t.serie && (t.completado ? t.completado.por === uid : t.creado.por === uid);

export function puedeOperar(m: Miembro | null, uid: string, op: Operacion, t: Trabajo | null): boolean {
  const mod = op.tipo === 'crear' ? op.datos.modulo : t?.modulo;
  if (!mod || !ve(m, mod)) return false;
  if (puede(m, PERMISO_OP[op.tipo])) return true;
  if (!puede(m, 'trabajar')) return false;
  if (op.tipo === 'crear') return AVISABLES.includes(op.datos.modulo) && op.datos.labor !== 'extra' && !op.datos.tipo && !op.datos.ficha && !Object.keys(op.datos.tecnicos ?? {}).length;
  // «Deshacer»: quien lo completó puede reabrirlo ese mismo día, también si lo apuntó en otro.
  if (op.tipo === 'baja' || op.tipo === 'recuperar') return esSuyo(t, uid);
  if (op.tipo === 'editar') return esSuyo(t, uid) && Object.keys(op.datos.cambios ?? {}).every((k) => SUYOS.includes(k));
  if (op.tipo === 'resuelto' || op.tipo === 'reabrir') { if (esSuyo(t, uid)) return true; }
  if (op.tipo === 'reabrir') return t?.completado?.por === uid && [t.completado.dia, diaDe(t.completado.en)].includes(diaDe(op.momento));
  return false;
}

/* ---------- Aplicar ---------- */
/** Una ficha larga, como la de cubiertas, puede llevar varias por edificio. */
const FOTOS_MAX = 60;
const FIJAS: Record<string, string> = { si: 'Sí', no: 'No', bien: 'Bien', mal: 'Mal' };
/** Lo contestado, como se lee en la ficha, el historial y los documentos. */
export function enRespuesta(b: Bloque, r: Respuesta | undefined): string {
  if (!r) return '';
  if (r.na) return 'N/A';
  const v = typeof r.valor === 'number' ? `${numero(r.valor)}${b.unidad ? ` ${b.unidad}` : ''}` : b.clase === 'sino' || b.clase === 'comprobar' ? (FIJAS[r.valor] ?? r.valor) : r.valor;
  return `${v}${r.donde ? `, ${r.donde}` : ''}${r.motivo ? `. Motivo: ${r.motivo}` : ''}`;
}
const igual = (a: unknown, b: unknown): boolean => {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const k = Object.keys(a).sort();
    return k.join() === Object.keys(b).sort().join() && k.every((x) => igual((a as Record<string, unknown>)[x], (b as Record<string, unknown>)[x]));
  }
  return a === b;
};
export const enTexto = (campo: string, v: unknown): string => {
  if (v === undefined || v === null || v === '') return '';
  if ((campo === 'previsto' || campo === 'hasta' || campo === 'apertura') && v) return enCorto(String(v));
  if (campo === 'tecnicos') return Object.values(v as Record<string, string>).join(', ') || 'Sin técnico';
  if (campo === 'punto') return 'Marcado en el plano';
  if (campo === 'pedido') return PEDIDO[v as Trabajo['pedido']] ?? String(v);
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (campo === 'estado') return ESTADO[v as Estado] ?? String(v);
  return typeof v === 'number' ? numero(v) : (FIJAS[String(v)] ?? String(v));
};

/** Quién puso lo que hay en ese dato. Si no se sabe, «otra persona»: decir un nombre que no es sería peor. */
export const autorDe = (t: Trabajo, k: string): { por: string; en: string } => { const a = t.tocado?.[k]; return { por: a?.nombre ?? 'otra persona', en: a?.en ?? t.cambiado.en }; };
/** «Marta Souto y otra persona», para empezar una frase. */
export const nombresDe = (l: string[]): string => [...new Set(l)].sort((a, b) => Number(a === 'otra persona') - Number(b === 'otra persona')).join(' y ').replace(/^otra persona/, 'Otra persona');
const lioDe = (l: Conflicto[]) => new ErrorOp('conflicto', `${nombresDe(l.map((c) => c.por))} ${new Set(l.map((c) => c.por)).size > 1 ? 'han' : 'ha'} cambiado lo mismo mientras tanto`, l);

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
    const base = Object.fromEntries(EDITABLES.map((k) => [k, editable(k, valorDe(d, k))])) as unknown as Editable;
    if (d.tipo !== undefined && !esId(d.tipo)) return no('datos', 'Tipo no válido');
    if (d.labor !== undefined && (!Object.hasOwn(LABOR, d.labor) || !CAMPO.includes(d.modulo) || d.tipo !== undefined)) return no('datos', 'Trabajo no válido');
    if (d.labor && LABOR[d.labor].en ? !esId(d.zonaId) : d.zonaId !== undefined) return no('datos', 'Falta la zona');
    if ((d.labor === 'aviso' || d.labor === 'peligro') && !(d.labor === 'aviso' ? AVISOS : PELIGROS as readonly string[]).includes(base.categoria as never)) return no('datos', 'Elige qué es');
    if (base.hasta && base.hasta < base.previsto) return no('datos', 'El último día es anterior al primero');
    if (base.apertura && base.apertura > diaDe(momento)) return no('datos', 'La fecha de apertura no puede ser futura');
    const fi = d.labor ? { importante: '', herramienta: '', color: undefined, ...fichaDeLabor(d.labor) } : d.ficha;
    const nuevo: Trabajo = {
      ...base, id: op.trabajo, modulo: d.modulo, estado: 'previsto', motivo: '', abierto: true,
      bloques: leeBloques(fi?.bloques), respuestas: {}, importante: texto(fi?.importante, 2000, 'Importante'), herramienta: texto(fi?.herramienta, 160, 'Herramienta'),
      ...(d.tipo && { tipo: d.tipo, tipoVersion: Number(d.tipoVersion) || 1 }), ...(fi?.color && Object.hasOwn(COLORES, fi.color) && { color: fi.color }), ...(fi?.fotoOpcional && { fotoOpcional: true }), ...(d.labor && { labor: d.labor }), ...(d.zonaId && { zonaId: d.zonaId }),
      fotos: {}, sinFoto: '', comentarios: {},
      horaInicio: '', horaFin: '', informe: '', materiales: {}, porCobrar: false, creado: firma, cambiado: firma, version: 1,
    };
    return { trabajo: nuevo, cambios: [{ campo: 'Trabajo creado', antes: '', despues: nuevo.titulo }] };
  }

  const v = t as Trabajo;
  const n: Trabajo = { ...v, cambiado: firma, version: v.version + 1 };
  const toca = (...K: string[]) => { n.tocado = { ...n.tocado, ...Object.fromEntries(K.map((k) => [k, { por: firma.por, nombre: firma.nombre, en }])) }; };
  const fin = (...cambios: Cambio[]): Aplicado => { n.porCobrar = hayQueCobrar(n); return { trabajo: n, cambios }; };
  if (v.baja && op.tipo !== 'recuperar') return no('estado', 'Este trabajo está dado de baja');
  const cerrado = () => v.estado === 'completado' && no('estado', `Ya lo completó ${v.completado?.nombre ?? 'otra persona'}`);

  // Lo ya certificado no se mueve: habría dos cuentas distintas del mismo mes.
  const cobrado = () => v.certificado && no('estado', `Está en la certificación de ${nombreMes(v.certificado).toLowerCase()}. Hay que reabrirla antes`);
  // Después de completarlo, el parte y el material solo los corrige la oficina.
  const soloOficina = () => { if (!puede(quien.miembro, 'planificar') && !esSuyo(v, quien.uid)) cerrado(); };

  switch (op.tipo) {
    case 'parte': {
      soloOficina();
      const { cambios, antes } = op.datos, cs: Cambio[] = [], choques: Conflicto[] = [];
      for (const k of Object.keys(cambios ?? {}) as (keyof Parte)[]) {
        if (!Object.hasOwn(NOMBRE_PARTE, k)) return no('datos', 'Campo desconocido');
        const x = cambios[k], mio = k === 'informe' ? texto(x, 2000, NOMBRE_PARTE[k]) : x === '' || esHora(x) ? x : no('datos', 'Hora no válida');
        if (v[k] === mio) continue;
        if (v[k] !== (antes?.[k] ?? '')) choques.push({ campo: k, actual: v[k], mio, ...autorDe(v, k) });
        else { Object.assign(n, { [k]: mio }); toca(k); cs.push({ campo: NOMBRE_PARTE[k], antes: v[k], despues: mio }); }
      }
      if (choques.length) throw lioDe(choques);
      return cs.length ? fin(...cs) : { trabajo: v, cambios: [] };
    }
    case 'gastar': {
      soloOficina();
      cobrado();
      const { gasto, cantidad, material } = op.datos, lugar = texto(op.datos.lugar, 120, 'Ubicación');
      if (!esId(gasto) || (material !== undefined && !esId(material))) return no('datos', 'Material no válido');
      const a = v.materiales[gasto], tx = (g: { nombre: string; cantidad: number; lugar?: string }) => `${numero(g.cantidad)} × ${g.nombre}${g.lugar ? `, ${g.lugar}` : ''}`;
      if (cantidad === null) {
        if (!a || a.baja) return { trabajo: v, cambios: [] };
        n.materiales = { ...v.materiales, [gasto]: { ...a, baja: firma } };
        return fin({ campo: 'Material', antes: tx(a), despues: '' });
      }
      if (typeof cantidad !== 'number' || !(cantidad > 0) || cantidad > 100_000 || Math.abs(Math.round(cantidad * 1000) - cantidad * 1000) > 1e-6) return no('datos', 'La cantidad no es válida');
      const nuevo = { ...firma, nombre: texto(op.datos.nombre, 160, 'Material', true), cantidad, ...(material && { material }), ...(lugar && { lugar }) };
      if (a && !a.baja && a.nombre === nuevo.nombre && a.cantidad === cantidad && (a.lugar ?? '') === lugar) return { trabajo: v, cambios: [] };
      if (!a && gastosDe(v).length >= 60) return no('datos', 'Máximo 60 materiales por trabajo');
      n.materiales = { ...v.materiales, [gasto]: nuevo };
      return fin({ campo: 'Material', antes: a && !a.baja ? tx(a) : '', despues: tx(nuevo) });
    }
    case 'editar': {
      if (op.datos.cambios && 'menor' in op.datos.cambios && op.datos.cambios.menor !== v.menor) cobrado();
      const { cambios, antes } = op.datos;
      // `sinFecha: false` solo lo deja ponerle día a algo que no lo tenía: es lo único que se puede dejar otra vez sin él.
      const cs: Cambio[] = [], choques: Conflicto[] = [], sin = op.datos.sinFecha === true && v.sinFecha === false && v.abierto;
      for (const k of Object.keys(cambios ?? {}) as (keyof Editable)[]) {
        if (!EDITABLES.includes(k)) return no('datos', 'Campo desconocido');
        const mio = editable(k, cambios[k]);
        // Ponerle el mismo día que llevaba guardado sin enseñarlo también es ponérselo.
        if (igual(valorDe(v, k), mio) && !(k === 'previsto' && (sin || v.sinFecha))) continue;
        if (!igual(valorDe(v, k), valorDe(antes ?? {}, k))) choques.push({ campo: k, actual: v[k], mio, ...autorDe(v, k) });
        else {
          toca(k);
          Object.assign(n, { [k]: mio }, k === 'previsto' && (sin || v.sinFecha) && { sinFecha: sin });
          cs.push({ campo: NOMBRE_CAMPO[k], antes: k === 'previsto' && v.sinFecha ? 'Sin fecha' : enTexto(k, v[k]), despues: k === 'previsto' && sin ? 'Sin fecha' : enTexto(k, mio) });
        }
      }
      if (choques.length) throw lioDe(choques);
      if (n.hasta && n.hasta < n.previsto) return no('datos', 'El último día es anterior al primero');
      if (cambios?.apertura && cambios.apertura > diaDe(momento)) return no('datos', 'La fecha de apertura no puede ser futura');
      return cs.length ? fin(...cs) : { trabajo: v, cambios: [] };
    }
    case 'estado': {
      cerrado();
      const { estado, antes } = op.datos;
      if (!['previsto', 'curso', 'material', 'noaplica'].includes(estado)) return no('datos', 'Estado desconocido');
      const motivo = texto(op.datos.motivo, 500, 'Motivo', estado === 'noaplica');
      if (v.estado === estado && v.motivo === motivo) return { trabajo: v, cambios: [] };
      if (v.estado !== antes && v.estado !== estado) {
        const a = autorDe(v, 'estado');
        throw new ErrorOp('conflicto', `${nombresDe([a.por])} lo ha dejado en «${ESTADO[v.estado]}»`, [{ campo: 'estado', actual: v.estado, mio: estado, ...a }]);
      }
      Object.assign(n, { estado, motivo, abierto: estado !== 'noaplica' });
      toca('estado');
      if (n.abierto) delete n.cerrado; else n.cerrado = diaDe(momento);
      return fin({ campo: 'Estado', antes: ESTADO[v.estado], despues: ESTADO[estado] + (motivo ? `: ${motivo}` : '') });
    }
    case 'completar': {
      // Dos personas lo completan: vale la primera y la segunda queda en el historial.
      if (v.estado === 'completado') return { trabajo: v, cambios: [{ campo: 'Completado también por', antes: '', despues: quien.nombre }] };
      const f = falta(v);
      if (f) return no('estado', f.que === 'pintar' ? 'Falta marcar lo desbrozado' : f.que === 'foto' ? 'Falta la foto o el motivo de no hacerla' : f.bloque.clase === 'tabla' ? `Faltan ${f.n} casillas por rellenar` : `Falta contestar: ${f.bloque.texto}`);
      const elDia = diaDe(momento), dia = op.datos.dia ?? v.hecho ?? elDia;
      if (dia !== elDia && dia !== v.hecho && (!CAMPO.includes(v.modulo) || !esDia(dia) || dia > elDia || dia < '2020-01-01')) return no('datos', 'La fecha no es válida');
      Object.assign(n, { estado: 'completado', motivo: '', abierto: false, cerrado: dia, completado: { ...firma, dia } });
      toca('estado', 'resuelto');
      delete n.hecho;
      // Si no era de nadie, pasa a ser de quien lo ha hecho.
      if (!Object.keys(v.tecnicos).length) n.tecnicos = { [quien.uid]: quien.nombre };
      return fin({ campo: 'Estado', antes: ESTADO[v.estado], despues: ESTADO.completado });
    }
    case 'reabrir': {
      if (v.abierto) return { trabajo: v, cambios: [] };
      cobrado();
      const motivo = texto(op.datos.motivo, 500, 'Motivo', true), des = op.datos.deshacer, c = v.completado;
      Object.assign(n, { estado: 'previsto', motivo: '', abierto: true });
      toca('estado');
      // Al corregir se queda el día en que se hizo. Al deshacer, el de antes; otro distinto solo lo pone quien planifica.
      if (c && (!des || des.hecho)) n.hecho = des && esDia(des.hecho) && puede(quien.miembro, 'planificar') ? des.hecho : c.dia;
      // Pasó a ser de quien lo completó: vuelve a no ser de nadie. A otra persona no se le quita.
      if (c && des?.libre && Object.keys(v.tecnicos).join() === c.por) n.tecnicos = {};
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
      if (c.dia !== antes) { const a = autorDe(v, 'resuelto'); throw new ErrorOp('conflicto', `${nombresDe([a.por])} ha cambiado la fecha mientras tanto`, [{ campo: 'resuelto', actual: enCorto(c.dia), mio: enCorto(dia), ...a }]); }
      Object.assign(n, { cerrado: dia, completado: { ...c, dia } });
      toca('resuelto');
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
      const { foto, archivo, tipo, ancho, alto, bloque } = op.datos;
      if (!esId(foto) || !esId(archivo) || !/^image\/(jpeg|png|webp)$/.test(tipo)) return no('datos', 'Foto no válida');
      if (v.fotos[foto]) return { trabajo: v, cambios: [] };
      const de = bloque === undefined ? undefined : v.bloques.find((b) => b.id === bloque && b.clase === 'foto') ?? no('datos', 'Ese apartado no admite fotos');
      if (fotosDe(v).length >= FOTOS_MAX) return no('datos', `Máximo ${FOTOS_MAX} fotos por trabajo`);
      const medida = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 && (x as number) < 20000 ? (x as number) : undefined);
      const an = medida(ancho), al = medida(alto);
      n.fotos = { ...v.fotos, [foto]: { ...firma, archivo, tipo, ...(an && al && { ancho: an, alto: al }), ...(de && { bloque: de.id }) } };
      n.sinFoto = '';
      return fin({ campo: de?.texto ? `Foto de ${de.texto}` : 'Foto', antes: '', despues: 'Añadida' });
    }
    case 'quitarFoto': {
      const f = v.fotos[op.datos.foto];
      if (!f || f.baja) return { trabajo: v, cambios: [] };
      if (f.por !== quien.uid && !puede(quien.miembro, 'planificar')) return no('permiso', 'Solo puedes quitar tus fotos');
      soloOficina();
      n.fotos = { ...v.fotos, [op.datos.foto]: { ...f, baja: firma } };
      return fin({ campo: 'Foto', antes: 'Añadida', despues: 'Quitada' });
    }
    case 'sinFoto': {
      cerrado();
      const motivo = texto(op.datos.motivo, 500, 'Motivo', true);
      n.sinFoto = motivo;
      return fin({ campo: 'Sin foto', antes: v.sinFoto, despues: motivo });
    }
    case 'responder': {
      if (v.labor === 'altura') soloOficina(); else cerrado();
      const b = v.bloques.find((x) => x.id === op.datos.bloque), a = v.respuestas[op.datos.bloque], { valor, antes } = op.datos;
      if (!b || !responde(b)) return no('datos', 'Ese punto no está en la ficha');
      const ya = claveR(a), t2 = (r: Respuesta | undefined) => enRespuesta(b, r);
      let mio: Respuesta | undefined;
      if (op.datos.na) { if (!conNa(b)) return no('datos', `${b.texto}: aquí no vale N/A`); mio = { ...firma, valor: '', na: true }; }
      else if (valor !== null) {
        if (b.clase === 'numero' ? typeof valor !== 'number' || !Number.isFinite(valor) || Math.abs(valor) > 1e9
          : b.clase === 'sino' ? valor !== 'si' && valor !== 'no' : b.clase === 'comprobar' ? valor !== 'bien' && valor !== 'mal' : b.clase === 'elige' ? !b.opciones?.includes(String(valor)) : typeof valor !== 'string') return no('datos', `${b.texto}: respuesta no válida`);
        const val = b.clase === 'corto' || b.clase === 'largo' ? texto(valor, b.clase === 'corto' ? 200 : 2000, b.texto) : valor;
        const motivo = b.clase === 'numero' ? texto(op.datos.motivo, 500, 'Motivo', !!fueraDeLimite(b, val)) : '', donde = b.donde ? texto(op.datos.donde, 200, 'Dónde') : '';
        if (val !== '') mio = { ...firma, valor: val, ...(motivo && { motivo }), ...(donde && { donde }) };
      }
      const nueva = claveR(mio);
      if (ya === nueva && (a?.motivo ?? '') === (mio?.motivo ?? '') && (a?.donde ?? '') === (mio?.donde ?? '')) return { trabajo: v, cambios: [] };
      if (a && ya !== antes && ya !== nueva) throw new ErrorOp('conflicto', `${a.nombre} ha anotado otra cosa en «${b.texto}»`, [{ campo: b.texto, actual: ya, mio: nueva, por: a.nombre, en: a.en }]);
      n.respuestas = { ...v.respuestas };
      if (!mio && v.labor === 'altura' && v.completado) return no('datos', 'Escribe la altura');
      if (mio) n.respuestas[b.id] = mio; else delete n.respuestas[b.id];
      return fin({ campo: b.texto, antes: t2(a), despues: t2(mio) });
    }
    case 'tabla': {
      soloOficina();
      const b = v.bloques.find((x) => x.id === op.datos.bloque && x.clase === 'tabla'), E = Object.entries(op.datos.cambios ?? {});
      if (!b || !E.length || E.length > 800) return no('datos', 'Esa tabla no está en la ficha');
      const K = new Map(casillas(b).map((x) => [x.k, x])), R = { ...v.respuestas }, cs: Cambio[] = [], choques: Conflicto[] = [];
      for (const [k, { valor, antes }] of E) {
        const x = K.get(k) ?? no('datos', 'Esa casilla no está en la tabla'), { c, f } = x, a = R[k], ya = claveR(a), donde = `${f.a}, ${c.texto.toLowerCase()}`;
        let mio: number | string | null = null;
        if (valor !== null) {
          if (c.clase === 'numero' ? typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || valor > 1e6 : typeof valor !== 'string' || (c.clase === 'elige' && !c.opciones!.includes(valor))) return no('datos', `${donde}: respuesta no válida`);
          mio = c.clase === 'corto' ? texto(valor, 200, donde) || null : valor;
        }
        if (ya === mio) continue;
        if (a && ya !== antes) { choques.push({ campo: k, actual: ya, mio, por: a.nombre, en: a.en }); continue; }
        if (mio === null) delete R[k]; else R[k] = { ...firma, valor: mio };
        cs.push({ campo: donde, antes: ya === null ? '' : enTexto('', ya), despues: mio === null ? '' : enTexto('', mio) });
      }
      if (choques.length) { const c = K.get(choques[0]!.campo)!; throw new ErrorOp('conflicto', `${choques[0]!.por} ha anotado otra cosa en ${choques.length > 1 ? `${choques.length} casillas` : `«${c.f.a}»`}`, choques); }
      if (!cs.length) return { trabajo: v, cambios: [] };
      n.respuestas = R;
      // Rellenar cien casillas de golpe es un movimiento, no cien.
      return fin(...(cs.length > 12 ? [...cs.slice(0, 11), { campo: b.texto || 'Tabla', antes: '', despues: `y ${cs.length - 11} casillas más` }] : cs));
    }
    case 'pintar': {
      if (v.labor !== 'desbroce') return no('datos', 'Este trabajo no lleva plano');
      soloOficina();
      const { forma, celdas, m2, total, antes } = op.datos, ya = v.pasada?.celdas ?? '';
      if (!esJunto(celdas) || !Number.isInteger(forma) || forma < 1 || ![m2, total].every((x) => typeof x === 'number' && x >= 0 && x < 1e8) || (celdas !== '' && !m2)) return no('datos', 'Lo marcado en el plano no es válido');
      if (ya === celdas && (!celdas || v.pasada!.forma === forma)) return { trabajo: v, cambios: [] };
      if (ya !== antes) { const a = autorDe(v, 'pintar'); throw new ErrorOp('conflicto', `${nombresDe([a.por])} ha marcado otra parte de la zona`, [{ campo: 'pintar', actual: ya, mio: celdas, ...a }]); }
      if (celdas) n.pasada = { forma, celdas, m2, total }; else if (v.estado === 'completado') return no('datos', 'Marca al menos un cuadro'); else delete n.pasada;
      toca('pintar');
      const tx = (p: Trabajo['pasada']) => (p ? `${numero(p.m2)} m², el ${p.total ? Math.round((p.m2 / p.total) * 100) : 0} %` : '');
      return fin({ campo: 'Desbrozado', antes: tx(v.pasada), despues: tx(n.pasada) });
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

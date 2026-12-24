// La ficha de un preventivo: qué hay que mirar, medir y fotografiar. La define la oficina en el tipo
// y cada trabajo lleva su copia, para que un cambio de hoy no altere lo que se hizo ayer.
import type { Ciclo } from './series.ts';
import type { Modulo } from './permisos.ts';
import type { Autoria } from './tipos.ts';

export const CLASE = {
  titulo: 'Título', subtitulo: 'Subtítulo', texto: 'Texto', imagen: 'Imagen o plano', sino: 'Sí o No', numero: 'Número', comprobar: 'Comprobación',
  corto: 'Texto corto', largo: 'Texto largo', elige: 'Elegir una opción', foto: 'Foto', material: 'Ubicaciones y material', tabla: 'Tabla',
} as const;
export type Clase = keyof typeof CLASE;
export const CLASES = Object.keys(CLASE) as Clase[];
/** Una columna de una tabla: lo que se anota en cada fila. */
export interface Columna {
  id: string;
  texto: string;
  clase: 'elige' | 'numero' | 'corto';
  opciones?: string[];
  /** Qué significa cada opción, si son letras */
  nombres?: string[];
  /** La opción que dice que algo está mal */
  malo?: string;
  unidad?: string;
  opcional?: boolean;
  /** Al marcar la mala, escribe esto en otra columna si está vacía */
  pone?: { col: string; texto: string };
}
/** `solo`: columnas que lleva esa fila; sin él, todas. `sub`: aclaración bajo el nombre. */
export interface Fila { id: string; a: string; sub?: string; grupo?: string; colores?: string[]; solo?: string[] }
/** Modelos con un documento propio */
export const MODELO = { rgs02: 'RGS02', rgs03: 'RGS03', limpieza: 'Parte de limpieza' } as const;
export type Modelo = keyof typeof MODELO;
export interface Bloque {
  id: string;
  clase: Clase;
  texto: string;
  ayuda?: string;
  unidad?: string;
  min?: number;
  max?: number;
  /** Zona a la que no se puede entrar: se mide a distancia */
  riesgo?: boolean;
  /** En un Sí o No, pregunta también dónde */
  donde?: boolean;
  /** Qué respuesta es la mala */
  malo?: 'si' | 'no';
  /** Las que se pueden elegir; en «material», las que se proponen */
  opciones?: string[];
  /** En «material», las ubicaciones que se proponen */
  lugares?: string[];
  archivo?: string;
  /** Tabla que acompaña a un plano */
  tabla?: { a: string; b: string }[];
  /** En «tabla»: qué se mira y qué se anota */
  filas?: Fila[];
  columnas?: Columna[];
  modelo?: Modelo;
  opcional?: boolean;
  oculto?: boolean;
}
export interface Respuesta extends Autoria { valor: number | string; na?: boolean; motivo?: string; donde?: string }

export const COLORES = { azul: 'Azul', verde: 'Verde', ambar: 'Ámbar', viola: 'Violeta', cian: 'Cian', gris: 'Gris' } as const;
export type ColorTipo = keyof typeof COLORES;
/** Lo que un tipo pone en cada uno de sus trabajos. */
export interface Plantilla { nombre: string; descripcion: string; importante: string; herramienta: string; lugar: string; color: ColorTipo; fotoOpcional: boolean; bloques: Bloque[]; ciclo?: Ciclo; /** Un trabajo que se hace a lo largo de la semana o del mes */ dura?: 'semana' | 'mes' }
export interface Tipo extends Plantilla { id: string; modulo: Modulo; activo: boolean; version: number; cambiado: Autoria }

const RESPONDE: readonly Clase[] = ['sino', 'numero', 'comprobar', 'corto', 'largo', 'elige'];
export const responde = (b: Bloque) => RESPONDE.includes(b.clase);
/** Los que admiten «N/A» */
export const conNa = (b: Bloque) => b.clase === 'numero' || b.clase === 'corto' || b.clase === 'comprobar';
export const fueraDeLimite = (b: Bloque, v: unknown): 'bajo' | 'alto' | null =>
  typeof v !== 'number' ? null : b.min !== undefined && v < b.min ? 'bajo' : b.max !== undefined && v > b.max ? 'alto' : null;
/** Una respuesta que dice que algo está mal, sin ser una medida. */
export const esMala = (b: Bloque, r: Respuesta | undefined): boolean => !!r && !r.na && ((b.clase === 'sino' && !!b.malo && r.valor === b.malo) || (b.clase === 'comprobar' && r.valor === 'mal'));
export const claveR = (r: Respuesta | undefined): number | string | null => (!r ? null : r.na ? 'N/A' : r.valor);

/* ---------- Tablas ---------- */
export const celda = (b: Pick<Bloque, 'id'>, f: string, c: string) => `${b.id}.${f}.${c}`;
export const lleva = (f: Fila, c: Columna) => !f.solo || f.solo.includes(c.id);
/** Cada casilla de una tabla, con la fila y la columna que la forman. */
export const casillas = (b: Bloque): { k: string; f: Fila; c: Columna }[] => (b.filas ?? []).flatMap((f) => (b.columnas ?? []).filter((c) => lleva(f, c)).map((c) => ({ k: celda(b, f.id, c.id), f, c })));
/** Casillas obligatorias que siguen vacías. */
export const vacias = (b: Bloque, r: Record<string, Respuesta>) => casillas(b).filter(({ k, c }) => !c.opcional && !r[k]);
export const malas = (b: Bloque, r: Record<string, Respuesta>) => casillas(b).filter(({ k, c }) => !!c.malo && r[k]?.valor === c.malo);

/** Las filas de una tabla como texto, para cambiarlas de una vez: «Grupo:» abre un grupo y cada fila es «nombre; aclaración; colores». */
export function escribeFilas(F: Fila[]): string {
  let g = '';
  return F.flatMap((f) => { const l = [f.a, f.sub ?? '', (f.colores ?? []).join(', ')].join('; ').replace(/[; ]+$/, ''), c = f.grupo ?? ''; if (c === g) return [l]; g = c; return [`${c}:`, l]; }).join('\n');
}
/** Al revés. Una fila que ya estaba conserva su clave, para que lo contestado en los trabajos abiertos siga en su sitio. */
export function leeFilas(t: string, antes: Fila[], nueva: () => string): Fila[] {
  const L: Omit<Fila, 'id'>[] = [];
  let grupo = '';
  for (const x of t.split('\n').map((y) => y.trim()).filter(Boolean)) {
    if (x.endsWith(':') && !x.includes(';')) { grupo = x.slice(0, -1).trim(); continue; }
    const [a = '', sub = '', col = ''] = x.split(';').map((y) => y.trim()), colores = col.split(',').map((y) => y.trim().toLowerCase()).filter(Boolean);
    if (a) L.push({ a, ...(sub && { sub }), ...(grupo && { grupo }), ...(colores.length && { colores }) });
  }
  const libres = new Set(antes.map((f) => f.id)), toma = (f: Fila | undefined) => (f && libres.delete(f.id) ? f : undefined);
  const R = L.map((f) => toma(antes.find((x) => libres.has(x.id) && x.a === f.a && (x.grupo ?? '') === (f.grupo ?? ''))));
  // Mismo número de filas: la que no se reconoce es la misma con otro nombre.
  if (L.length === antes.length) L.forEach((_, i) => { R[i] ??= toma(antes[i]); });
  return L.map((f, i) => { const solo = (R[i] ?? antes.find((x) => (x.grupo ?? '') === (f.grupo ?? '')))?.solo; return { id: R[i]?.id ?? nueva(), ...f, ...(solo && { solo }) }; });
}
const OBS: Columna = { id: 'obs', texto: 'Observaciones', clase: 'corto', opcional: true };
/** Lo que se anota en cada fila de una tabla nueva. */
export const COLUMNAS: Record<'estado' | 'altura' | 'limpieza', { nombre: string; columnas: Columna[] }> = {
  estado: { nombre: 'OK o X', columnas: [{ id: 'estado', texto: 'Estado', clase: 'elige', opciones: ['OK', 'X'], nombres: ['Bien', 'Mal'], malo: 'X' }, OBS] },
  altura: { nombre: 'Altura', columnas: [{ id: 'altura', texto: 'Altura', clase: 'numero', unidad: 'cm' }, { id: 'estado', texto: 'Estado', clase: 'elige', opciones: ['Correcto', 'Incorrecto'], malo: 'Incorrecto' }, OBS] },
  limpieza: { nombre: 'B, R o M', columnas: [{ id: 'limpieza', texto: 'Limpieza', clase: 'elige', opciones: ['B', 'R', 'M'], nombres: ['Bien', 'Regular', 'Mal'], malo: 'M' }, OBS] },
};

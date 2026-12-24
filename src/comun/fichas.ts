// La ficha de un preventivo: qué hay que mirar, medir y fotografiar. La define la oficina en el tipo
// y cada trabajo lleva su copia, para que un cambio de hoy no altere lo que se hizo ayer.
import type { Ciclo } from './series.ts';
import type { Modulo } from './permisos.ts';
import type { Autoria } from './tipos.ts';

export const CLASE = {
  titulo: 'Título', subtitulo: 'Subtítulo', texto: 'Texto', imagen: 'Imagen o plano', sino: 'Sí o No', numero: 'Número', comprobar: 'Comprobación',
  corto: 'Texto corto', largo: 'Texto largo', elige: 'Elegir una opción', foto: 'Foto', material: 'Ubicaciones y material',
} as const;
export type Clase = keyof typeof CLASE;
export const CLASES = Object.keys(CLASE) as Clase[];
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
  opcional?: boolean;
  oculto?: boolean;
}
export interface Respuesta extends Autoria { valor: number | string; na?: boolean; motivo?: string; donde?: string }

export const COLORES = { azul: 'Azul', verde: 'Verde', ambar: 'Ámbar', viola: 'Violeta', cian: 'Cian', gris: 'Gris' } as const;
export type ColorTipo = keyof typeof COLORES;
/** Lo que un tipo pone en cada uno de sus trabajos. */
export interface Plantilla { nombre: string; descripcion: string; importante: string; herramienta: string; lugar: string; color: ColorTipo; fotoOpcional: boolean; bloques: Bloque[]; ciclo?: Ciclo }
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

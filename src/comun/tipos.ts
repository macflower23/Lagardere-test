import type { Dia } from './fechas.ts';
import type { Modulo } from './permisos.ts';

export interface Aeropuerto { id: string; nombre: string; modulos: Modulo[] }

export const ESTADOS = ['previsto', 'curso', 'material', 'noaplica', 'completado'] as const;
export type Estado = (typeof ESTADOS)[number];

/** Quién y cuándo. `en` es la hora del servidor; `movil`, la del aparato si se hizo sin cobertura. */
export interface Autoria { por: string; nombre: string; en: string; movil?: string }

export interface Foto extends Autoria { archivo: string; tipo: string; ancho?: number; alto?: number; baja?: Autoria }
export interface Comentario extends Autoria { texto: string; baja?: Autoria }
export interface Medida extends Autoria { valor: number; motivo?: string }
export interface Resultado extends Autoria { valor: 'bien' | 'mal' }

export interface CampoMedida { id: string; nombre: string; unidad: string; min?: number; max?: number }
export interface Comprobacion { id: string; texto: string }

/**
 * Un trabajo de cualquier módulo. Fotos, comentarios, medidas y comprobaciones van
 * por identificador: añadir una nunca toca las demás.
 */
export interface Trabajo {
  id: string;
  modulo: Modulo;
  /** Lo pone el servidor. Mientras no llega, no existe. */
  numero?: string;
  titulo: string;
  descripcion: string;
  lugar: string;
  zona: string;
  categoria: string;
  previsto: Dia;
  hora: string;
  tecnicos: Record<string, string>;
  estado: Estado;
  motivo: string;
  abierto: boolean;
  campos: CampoMedida[];
  comprobaciones: Comprobacion[];
  medidas: Record<string, Medida>;
  resultados: Record<string, Resultado>;
  fotos: Record<string, Foto>;
  sinFoto: string;
  comentarios: Record<string, Comentario>;
  completado?: Autoria & { dia: Dia };
  /** Día en que dejó de estar abierto, por completado o por «no aplica» */
  cerrado?: Dia;
  creado: Autoria;
  cambiado: Autoria;
  baja?: Autoria & { motivo: string };
  version: number;
}

export interface Movimiento extends Autoria {
  id: string;
  trabajo: string;
  modulo: Modulo;
  tipo: string;
  cambios: { campo: string; antes: string; despues: string }[];
  /** Solo lo ve quien puede ver importes */
  reservado: boolean;
}

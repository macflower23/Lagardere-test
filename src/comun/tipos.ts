import type { Dia } from './fechas.ts';
import type { Bloque, ColorTipo, Respuesta } from './fichas.ts';
import type { Modulo } from './permisos.ts';
import type { Labor } from './vegetacion.ts';

export interface Aeropuerto { id: string; nombre: string; modulos: Modulo[] }

/** Autor de lo que viene de las apps anteriores sin decir quién lo hizo */
export const ANTERIOR = 'App anterior';
export const ESTADOS = ['previsto', 'curso', 'material', 'noaplica', 'completado'] as const;
export type Estado = (typeof ESTADOS)[number];

/** Quién y cuándo. `en` es la hora del servidor; `movil`, la del aparato si se hizo sin cobertura. */
export interface Autoria { por: string; nombre: string; en: string; movil?: string }

export interface Foto extends Autoria { archivo: string; tipo: string; ancho?: number; alto?: number; bloque?: string; baja?: Autoria }
export interface Comentario extends Autoria { texto: string; baja?: Autoria }
/** Material gastado en un trabajo. Lo ve todo el mundo; el precio va aparte. */
export interface Gasto extends Autoria { nombre: string; cantidad: number; material?: string; lugar?: string; baja?: Autoria }
/** Lo desbrozado en una pasada, medido con el contorno que tenía la zona ese día. */
export interface Pasada { forma: number; celdas: string; m2: number; total: number }
export type Pedido = '' | 'solicitado' | 'listo';
/** En qué punto está el presupuesto. Se calcula en el servidor a partir de los importes, que no todos ven. */
export type Paso = 'oferta' | 'propio' | 'aprobar' | 'interno' | 'aena' | 'rechazado';

/**
 * Un trabajo de cualquier módulo. Fotos, comentarios y respuestas van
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
  /** Nadie le ha puesto fecha: `previsto` es el día en que se apuntó. No cuenta como atrasado */
  sinFecha?: boolean;
  hora: string;
  tecnicos: Record<string, string>;
  /** Último día, si dura varios. No está atrasado hasta que pasa */
  hasta?: Dia | '';
  /** Solo si no es el día en que se apuntó */
  apertura?: Dia | '';
  /** Dónde está, como «latitud,longitud» */
  punto?: string;
  /** Actuación correctiva. Si no, es preventiva */
  correctiva?: boolean;
  /** Solo en vegetación: qué clase de trabajo es, en qué zona y lo que se ha pintado */
  labor?: Labor;
  zonaId?: string;
  pasada?: Pasada;
  estado: Estado;
  motivo: string;
  abierto: boolean;
  /** Lo que hay que mirar, medir o fotografiar, y lo que se ha contestado */
  bloques: Bloque[];
  respuestas: Record<string, Respuesta>;
  importante: string;
  herramienta: string;
  /** Tipo de preventivo del que sale, y con qué versión */
  tipo?: string;
  tipoVersion?: number;
  color?: ColorTipo;
  fotoOpcional?: boolean;
  /** Si es de una serie: cuál, la fecha de la regla y el día al que la llevó */
  serie?: string;
  base?: Dia;
  plan?: Dia;
  fotos: Record<string, Foto>;
  sinFoto: string;
  comentarios: Record<string, Comentario>;
  /** Número de aviso de AENA */
  aviso: string;
  maximo: boolean;
  /** Obra menor: se cobra por su importe, no por el material */
  menor: boolean;
  pedido: Pedido;
  horaInicio: string;
  horaFin: string;
  /** Nota que sale en el informe para AENA */
  informe: string;
  materiales: Record<string, Gasto>;
  presupuesto?: Paso;
  /** Terminado y con algo que cobrar, sin estar todavía en una certificación */
  porCobrar: boolean;
  sinCobro?: boolean;
  /** Mes de la certificación emitida que lo incluye */
  certificado?: string;
  completado?: Autoria & { dia: Dia };
  /** Al reabrir se guarda el día que tenía: corregir un dato no puede cambiarlo de fecha, de parte ni de mes. */
  hecho?: Dia;
  /** Día en que dejó de estar abierto, por completado o por «no aplica» */
  cerrado?: Dia;
  creado: Autoria;
  cambiado: Autoria;
  /** Quién puso lo que hay ahora en cada dato que dos personas pueden cambiar a la vez. `cambiado` es solo lo último que se tocó, sea lo que sea */
  tocado?: Record<string, Pick<Autoria, 'por' | 'nombre' | 'en'>>;
  /** `serie`: la quitó un cambio de la serie, no una persona */
  baja?: Autoria & { motivo: string; serie?: boolean };
  /** De qué app y con qué identificador viene, si se trajo de una anterior */
  origen?: string;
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
/** Cómo van las copias de seguridad. `mal` es la hora del último intento fallido. */
export interface Copias { en: string; completa: string; fichas: number; bytes: number; mal: string }
/** Gasto de un tramo gratuito. Con `mal`, no se ha podido medir. */
export interface Medida { id: 'lecturas' | 'escrituras' | 'fotos'; usado: number; tope: number; mal: string }
export interface Uso { en: string; medidas: Medida[] }
export const USO: Record<Medida['id'], { nombre: string; plazo: string }> = {
  lecturas: { nombre: 'Lecturas de la base', plazo: 'en 24 horas' },
  escrituras: { nombre: 'Escrituras de la base', plazo: 'en 24 horas' },
  fotos: { nombre: 'Cuenta de fotos', plazo: 'en 30 días' },
};
export const gasto = (m: Medida): number | null => (m.mal || !m.tope ? null : Math.round((m.usado / m.tope) * 100));
/** Aviso al 60 % y urgente al 80 %. */
export const nivelUso = (m: Medida): '' | 'ambar' | 'rojo' => { const g = gasto(m) ?? 0; return g >= 80 ? 'rojo' : g >= 60 ? 'ambar' : ''; };
/** Pasadas 26 horas sin una copia buena, hay que mirarlo. */
export const copiaVieja = (c: Copias | null | undefined, ahora: number): boolean => !c?.en || ahora - Date.parse(c.en) > 26 * 3_600_000;

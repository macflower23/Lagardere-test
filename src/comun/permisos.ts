export const MODULOS = ['incidencias', 'preventivos', 'vegetacion', 'limpieza'] as const;
export type Modulo = (typeof MODULOS)[number];

export const PERMISOS = ['trabajar', 'planificar', 'importes', 'aprobar', 'emitir', 'reabrir', 'personas'] as const;
export type Permiso = (typeof PERMISOS)[number];

export const PERFILES = ['tecnico', 'oficina', 'visor', 'jefe'] as const;
export type Perfil = (typeof PERFILES)[number];

/** Lo que una persona puede hacer en un aeropuerto. Sin esta ficha no hay acceso. */
export interface Miembro {
  nombre: string;
  perfil: Perfil;
  activo: boolean;
  modulos: Modulo[];
  permisos: Permiso[];
  /** Avisos que esta persona ha apagado */
  sinAviso?: string[];
}

export const MODULO: Record<Modulo, { nombre: string; uno: string; letra: string }> = {
  incidencias: { nombre: 'Incidencias', uno: 'Incidencia', letra: '' },
  preventivos: { nombre: 'Preventivos', uno: 'Preventivo', letra: 'P-' },
  vegetacion: { nombre: 'Vegetación', uno: 'Vegetación', letra: 'V-' },
  limpieza: { nombre: 'Limpieza', uno: 'Limpieza', letra: 'L-' },
};
export const PERMISO: Record<Permiso, string> = {
  trabajar: 'Completar, fotografiar y comentar',
  planificar: 'Crear, planificar y asignar',
  importes: 'Ver importes',
  aprobar: 'Aprobar presupuestos',
  emitir: 'Emitir certificaciones',
  reabrir: 'Reabrir una certificación',
  personas: 'Dar permisos',
};
export const PERFIL: Record<Perfil, { nombre: string; permisos: Permiso[] }> = {
  tecnico: { nombre: 'Técnico', permisos: ['trabajar'] },
  // Importes, aprobar y emitir se dan aparte, persona a persona.
  oficina: { nombre: 'Oficina', permisos: ['trabajar', 'planificar'] },
  visor: { nombre: 'Visor', permisos: [] },
  jefe: { nombre: 'Jefe de proyecto', permisos: [...PERMISOS] },
};
/** Piden confirmar con el segundo paso. */
export const SENSIBLES: readonly Permiso[] = ['aprobar', 'emitir', 'reabrir', 'personas'];

export const puede = (m: Miembro | null | undefined, p: Permiso): boolean => !!m?.activo && m.permisos.includes(p);
export const ve = (m: Miembro | null | undefined, mod: Modulo): boolean => !!m?.activo && m.modulos.includes(mod);

const lista = <T extends string>(v: unknown, validos: readonly T[]): v is T[] =>
  Array.isArray(v) && new Set(v).size === v.length && v.every((x) => validos.includes(x as T));
/** Permisos que se apoyan en otro: no tiene sentido aprobar un importe que no se ve. */
export function revisaMiembro(m: Miembro): string | null {
  if (!m.nombre?.trim() || m.nombre.length > 60) return 'Falta el nombre';
  if (!PERFILES.includes(m.perfil)) return 'Perfil desconocido';
  if (!lista(m.modulos, MODULOS) || !lista(m.permisos, PERMISOS)) return 'Permisos no válidos';
  if (!m.permisos.includes('importes') && (['aprobar', 'emitir', 'reabrir'] as const).some((p) => m.permisos.includes(p)))
    return 'Para aprobar o emitir hace falta también ver importes';
  return null;
}

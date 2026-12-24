import type { Modulo } from './permisos.ts';

export const AVISOS = ['mencion', 'asignado', 'nueva', 'limite', 'presupuesto'] as const;
export type TipoAviso = (typeof AVISOS)[number];
export const AVISO: Record<TipoAviso, string> = {
  mencion: 'Te nombran en una conversación', asignado: 'Te asignan un trabajo', nueva: 'Un técnico avisa de algo', limite: 'Una medida sale fuera de límite', presupuesto: 'Un presupuesto cambia de paso',
};
export interface Aviso { ap: string; trabajo: string; modulo: Modulo; tipo: TipoAviso; texto: string; titulo: string; por: string; en: string }

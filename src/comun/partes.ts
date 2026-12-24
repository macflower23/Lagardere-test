// Lo que llevan los documentos de Ibiza además de los trabajos: datos del contrato, textos y lo ya entregado.
import type { Dia } from './fechas.ts';
import { diaSemana, lunesDe, primerDia, sumaDias, ultimoDia } from './fechas.ts';
import type { Autoria } from './tipos.ts';

export const DATO = {
  expediente: 'Expediente', titulo: 'Título del expediente', servicio: 'Servicio', empresa: 'Empresa adjudicataria', cif: 'CIF', inicio: 'Fecha de inicio',
  responsable: 'Responsable de la empresa', director: 'Director del expediente', codigo: 'Código de los registros',
} as const;
export const TEXTO = {
  objeto: '1. Objeto', alcance: '2. Alcance', localizacion: '3. Localización', descripcion: '4. Descripción de los trabajos', plataforma: 'Limpieza de plataforma, cada semana', actuacion: 'Actuación del RGS01',
} as const;
export interface Contacto { nombre: string; cargo: string; telefono: string; correo: string }
export interface CfgPartes { datos: Record<keyof typeof DATO, string>; textos: Record<keyof typeof TEXTO, string>; contactos: Contacto[]; /** Logotipo del organismo, si se ha cargado */ logo?: string; version: number }
export const CFG_PARTES: CfgPartes = {
  datos: { expediente: '', titulo: '', servicio: '', empresa: '', cif: '', inicio: '', responsable: '', director: '', codigo: 'IBZ-OPE-65' },
  textos: { objeto: '', alcance: '', localizacion: '', descripcion: '', plataforma: '', actuacion: 'Desbroce y retirada de restos' }, contactos: [], version: 0,
};
/** Lo que se escribe a mano en el informe de un mes. */
export interface Informe { id: string; semanas: Record<Dia, string>; consideraciones: string; cambiado: Autoria; version: number }

export const DOCUMENTO = {
  rgs01: { nombre: 'RGS01', que: 'Control de vegetación por semana' }, rgs02: { nombre: 'RGS02', que: 'Altura en zonas no pavimentadas' }, rgs03: { nombre: 'RGS03', que: 'Vegetación en ayudas visuales' },
  limpieza: { nombre: 'Limpieza de plataforma', que: 'Parte diario 03-F00062' }, diario: { nombre: 'Resumen del día', que: 'Documento interno' }, informe: { nombre: 'Informe mensual', que: 'Informe del contrato' },
} as const;
export type Documento = keyof typeof DOCUMENTO;
/** Un documento entregado: el archivo tal como salió, aunque luego se corrija algo. */
export interface Entrega extends Autoria { id: string; documento: Documento; periodo: string; titulo: string; archivo: string; mes: string; baja?: Autoria }

/** Semana del año según la norma ISO, que es la que usa el registro. */
export function semanaIso(d: Dia): { n: number; a: number } {
  const j = sumaDias(d, 4 - diaSemana(d)), a = Number(j.slice(0, 4));
  return { n: Math.floor((Date.parse(j) - Date.parse(`${a}-01-01`)) / 604_800_000) + 1, a };
}
/** Semanas que tocan un mes. Cada trabajo va al mes de su fecha, así que nada se cuenta dos veces. */
export function semanasDe(mes: string): { lunes: Dia; de: Dia; a: Dia; n: number }[] {
  const l: { lunes: Dia; de: Dia; a: Dia; n: number }[] = [], p = primerDia(mes), u = ultimoDia(mes);
  for (let x = lunesDe(p); x <= u; x = sumaDias(x, 7)) l.push({ lunes: x, de: x < p ? p : x, a: sumaDias(x, 6) > u ? u : sumaDias(x, 6), n: semanaIso(x).n });
  return l;
}

import type { Dia } from './fechas.ts';
import type { Autoria } from './tipos.ts';

export interface Adjunto extends Autoria { nombre: string; archivo: string; tipo: string; baja?: Autoria }
export interface Albaran {
  id: string;
  codigo: string;
  titulo: string;
  fecha: Dia;
  proveedor: string;
  numero: string;
  trabajos: Record<string, { numero: string; titulo: string }>;
  adjuntos: Record<string, Adjunto>;
  creado: Autoria;
  cambiado: Autoria;
  baja?: Autoria;
  vivo: boolean;
  version: number;
}
export const adjuntosDe = (a: Albaran) => Object.entries(a.adjuntos).filter(([, x]) => !x.baja).sort(([, a], [, b]) => a.en.localeCompare(b.en));
/** Tipos de archivo que se admiten, por extensión: el navegador no siempre sabe decir cuál es. */
export const TIPO_DE: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ods: 'application/vnd.oasis.opendocument.spreadsheet', xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', odt: 'application/vnd.oasis.opendocument.text', doc: 'application/msword',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odp: 'application/vnd.oasis.opendocument.presentation', ppt: 'application/vnd.ms-powerpoint',
  csv: 'text/csv', txt: 'text/plain', zip: 'application/zip',
};
export const tipoDe = (nombre: string): string | undefined => TIPO_DE[nombre.toLowerCase().split('.').pop() ?? ''];

// Lo que se le hace a una zona: abrir su trabajo, pintarlo y saber qué se hizo hace poco.
import { diasEntre, type Dia } from '../../../comun/fechas.ts';
import { junta } from '../../../comun/geo.ts';
import { comentariosDe } from '../../../comun/operaciones.ts';
import { CATEGORIA, LABOR, midePasada, porCuadro, tituloLabor, type Labor, type Zona } from '../../../comun/vegetacion.ts';
import { lee, nuevoId, opera, trabajoEn, trabajos, type Vista } from '../../nucleo.ts';
import { abre } from '../../ruta.ts';
import { conBorrador } from '../ficha/borrador.ts';

export const laborDe = (z: Pick<Zona, 'clase'>): 'desbroce' | 'corte' => (z.clase === 'vallado' ? 'corte' : 'desbroce');
export const abreZona = (id: string) => abre(`z:${id}`);
/** Abiertos para apuntar algo ahora. Si se cierran sin marcar nada, no dejan rastro en la lista de pendientes. */
const deprisa = new Set<string>();
const vacio = (t: Vista) => t.estado === 'previsto' && !t.pasada && !t.informe && !t.horaInicio && !Object.keys(t.fotos).length && !comentariosDe(t).length;
/** Otra persona lo acaba de abrir y aún no ha marcado nada: si lo cierra así, se quita. No se comparte con ella. */
const deOtra = (t: Vista, uid: string) => t.creado.por !== uid && !t.serie && !Object.keys(t.tecnicos).length && vacio(t) && Date.now() - Date.parse(t.creado.en) < 15 * 60_000;
export async function sueltaVacio(id: string) {
  if (!deprisa.has(id) || conBorrador(id)) return;
  deprisa.delete(id);
  const t = trabajoEn(id);
  if (t && !t.baja && t.abierto && vacio(t)) await opera('baja', id, { motivo: 'Cerrado sin marcar nada' });
}
/** Crea el trabajo de esa zona o sigue con el que ya había para hoy o antes. Con `otro`, siempre uno nuevo. Si se llama después de esperar a algo, hay que decir el aeropuerto. */
export async function empieza(z: Zona, labor: Labor, dia?: Dia, otro = false, tecnicos: Record<string, string> = {}, ap = lee().ap): Promise<string | null> {
  const s = lee(), ya = !otro && trabajos(s).filter((t) => t.zonaId === z.id && t.labor === labor && t.abierto && !deOtra(t, s.yo!.uid) && (dia ? t.previsto === dia : t.previsto <= s.hoy)).sort((a, b) => b.previsto.localeCompare(a.previsto))[0];
  if (ya) return ya.id;
  const id = nuevoId();
  if (!dia) deprisa.add(id);
  return (await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor(labor, z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR[labor].nombre, previsto: dia ?? s.hoy, hora: '', tecnicos, labor, zonaId: z.id }, undefined, ap)) ? id : null;
}
/** Con algo hecho ya no se quita de un día sin abrirlo. */
export const conHecho = (t: Vista) => !t.abierto || !!t.pasada || Object.keys(t.fotos).length > 0;
/** Lo hecho hace tan poco que repetirlo suele ser un descuido. */
export function recientes(z: Zona, dia: Dia, freno: number, menos?: string): { S: Set<string>; dias: number } {
  const S = new Set<string>(), sin = menos ? { ...z, hechos: Object.fromEntries(Object.entries(z.hechos).filter(([k]) => k !== menos)) } : z;
  let dias = 99;
  for (const [k, h] of porCuadro(sin)) { const d = diasEntre(h.dia, dia); if (d >= 0 && d <= freno) { S.add(k); dias = Math.min(dias, d); } }
  return { S, dias };
}
export const haceDias = (n: number) => (n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);
export const pintaCeldas = (t: Vista, z: Zona, S: Iterable<string>) => opera('pintar', t.id, { forma: z.forma, ...midePasada(z.puntos, z.fuera, junta(S)), antes: t.pasada?.celdas ?? '' });

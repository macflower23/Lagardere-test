// El resumen de un día en PDF. Lo sacan Partes, con el resto del mes, y Planificación, desde el propio día.
import { collection, getDocsFromServer, query, where } from 'firebase/firestore';
import { lunesDe, mesDe, primerDia, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { CFG_PARTES, DOCUMENTO } from '../../../comun/partes.ts';
import type { MarcaP } from '../../../comun/partesPdf.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import type { Zona } from '../../../comun/vegetacion.ts';
import { db } from '../../firebase.ts';
import { apunta, lee, trabajos, zonas } from '../../nucleo.ts';
import { fotosPdf, marcado } from '../ficha/Pdf.tsx';

/** Todo lo hecho y lo previsto entre dos días. Solo del servidor: con lo guardado saldrían ceros falsos. */
export async function leeDias(ap: string, mods: readonly string[], de: Dia, a: Dia): Promise<Trabajo[]> {
  const r = collection(db, `aeropuertos/${ap}/trabajos`), d = await Promise.all(mods.flatMap((m) => ['cerrado', 'previsto'].map((k) => getDocsFromServer(query(r, where('modulo', '==', m), where(k, '>=', de), where(k, '<=', a))))));
  for (const x of d) apunta(ap, x.docs.map((t) => t.id));
  return [...new Map(d.flatMap((x) => x.docs.map((t) => [t.id, t.data() as Trabajo] as const))).values()].filter((t) => !t.baja);
}
/** `T`, lo de su mes: dice también lo desbrozado hasta ese día. `vivos`, lo que ya tiene el móvil: los avisos de meses atrás que siguen abiertos y lo que se acaba de cambiar. */
export const pdfDelDia = async (T: Trabajo[], vivos: Trabajo[], Z: Zona[], d: Dia, hoy: Dia, mods: readonly Modulo[], m: MarcaP) => (await import('../../../comun/partesPdf.ts')).pdfDiario([...new Map([...T, ...vivos.filter((t) => mods.includes(t.modulo))].map((t) => [t.id, t])).values()], Z, d, hoy, mods, fotosPdf, m);
export async function resumenDelDia(d: Dia, mods: readonly Modulo[]): Promise<{ nombre: string; b: Uint8Array }> {
  const s = lee(), mes = mesDe(d), Z = zonas(s);
  if (!s.enLinea) throw new Error('El resumen necesita conexión: con datos a medias saldría incompleto');
  if (mods.includes('vegetacion') && !Z) throw new Error('Las zonas aún se están cargando. Vuelve a intentarlo');
  // La marca y lo vivo se cogen antes de esperar: si mientras tanto se pasa al otro aeropuerto, la hoja sigue siendo de este.
  const marca = marcado(s.ap), vivos = trabajos(s), T = await leeDias(s.ap, mods, lunesDe(primerDia(mes)), sumaDias(lunesDe(ultimoDia(mes)), 6)).catch(() => { throw new Error('No se ha podido leer el día. Comprueba la conexión'); });
  return { nombre: `${DOCUMENTO.diario.nombre} ${d}.pdf`, b: await pdfDelDia(T, vivos, Z ?? [], d, s.hoy, mods, { ...(await marca), cfg: CFG_PARTES, giro: s.cfgVeg.mapa.giro }) };
}

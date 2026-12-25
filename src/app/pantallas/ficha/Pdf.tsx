// El PDF de un trabajo y lo que comparte con los demás documentos.
import { fotosDe } from '../../../comun/operaciones.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { direccion, reduce } from '../../fotos.ts';
import { logoBytes } from '../../logo.ts';
import { apDe, di, lee } from '../../nucleo.ts';
import { baja } from './Documento.tsx';

/** Las fotos se reducen para el documento: un informe de un mes no puede pesar cientos de megas. */
export const fotosPdf = async (t: Trabajo) => Object.fromEntries((await Promise.all(fotosDe(t).map(async ([k, f]) => {
  const u = await direccion(t.id, f.archivo), r = u ? await fetch(u).catch(() => null) : null;
  if (!r?.ok) return null;
  const b = await r.blob();
  return [k, { tipo: 'image/jpeg', bytes: new Uint8Array((await reduce(b, 900)).bytes) }] as const;
}).map((p) => p.catch(() => null)))).filter((x) => x !== null));
/** Lo que identifica un documento. El aeropuerto se dice siempre: es el de lo que lleva dentro, no el que se esté viendo. */
export const marcado = async (ap: string) => { return { aeropuerto: lee().aeropuertos[ap]?.nombre ?? ap, en: new Date().toISOString(), logo: await logoBytes() }; };
export const guardaPdf = (b: Uint8Array, nombre: string) => baja(new Blob([b as BlobPart], { type: 'application/pdf' }), `${nombre.replace(/[\\/:*?"<>|]/g, '-')}.pdf`);
export async function exporta(t: Trabajo) {
  try {
    const m = await import('../../../comun/documentos.ts');
    guardaPdf(await m.pdfPreventivo(t, fotosPdf, await marcado(apDe(t.id))), `${t.numero ?? 'Preventivo'} ${t.titulo} ${t.previsto}`);
    di('Documento descargado');
  } catch { di('No se ha podido crear el documento. Vuelve a intentarlo', 'alerta'); }
}

// Lo que se lee del histórico y su informe en PDF. Lo usan Histórico y Documentos.
import { collection, getDocs, query, where } from 'firebase/firestore';
import { refDe } from '../../../comun/certificacion.ts';
import { enCorto, nombreMes, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { aperturaDe, fotosDe } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { direccion } from '../../fotos.ts';
import type { Icono } from '../../iconos.tsx';
import { apunta, di } from '../../nucleo.ts';
import { baja } from '../ficha/Documento.tsx';
import { fotosPdf, guardaPdf, marcado } from '../ficha/Pdf.tsx';

/** «diciembre», o «diciembre de 2025» si no es de este año. */
export const enMes = (m: string, hoy: string) => { const [t, , a] = nombreMes(m).toLowerCase().split(' '); return a === hoy.slice(0, 4) ? t! : `${t} de ${a}`; };
/** Cada módulo con su nombre, el mismo que en Personas y en los permisos. */
export const QUE: Record<Modulo, [nombre: string, icono: Icono, cifra: string]> = { incidencias: [MODULO.incidencias.nombre, 'alerta', 'Incidencias completadas'], preventivos: [MODULO.preventivos.nombre, 'escudo', 'Preventivos completados'], vegetacion: [MODULO.vegetacion.nombre, 'verde', 'Trabajos de vegetación completados'], limpieza: [MODULO.limpieza.nombre, 'limpio', 'Trabajos de limpieza completados'] };
const entre = (k: string | undefined, desde: Dia, hasta: Dia) => !!k && k >= desde && k <= hasta;
export const cerradoEn = (t: Trabajo, desde: Dia, hasta: Dia) => entre(t.cerrado, desde, hasta);
/** Si se cerró, se abrió (incidencias) o estaba previsto (lo demás) entre dos días. */
export const cae = (t: Trabajo, desde: Dia, hasta: Dia) => cerradoEn(t, desde, hasta) || entre(t.modulo === 'incidencias' ? aperturaDe(t) : t.previsto, desde, hasta);
/** Lo cerrado, lo abierto (incidencias) o lo previsto (lo demás) entre dos días. `parte`: sin conexión, solo lo que hay guardado. */
export async function leeHistorico(ap: string, mods: Modulo[], desde: Dia, hasta: Dia): Promise<{ l: Trabajo[]; parte: boolean }> {
  const r = collection(db, `aeropuertos/${ap}/trabajos`);
  const d = await Promise.all(mods.flatMap((mod) => {
    const m = where('modulo', '==', mod), inc = mod === 'incidencias';
    // Las horas se guardan en hora universal: se pide un día más y se ajusta aquí.
    return [getDocs(query(r, m, where('cerrado', '>=', desde), where('cerrado', '<=', hasta))), getDocs(inc ? query(r, m, where('creado.en', '>=', sumaDias(desde, -1)), where('creado.en', '<=', sumaDias(hasta, 2))) : query(r, m, where('previsto', '>=', desde), where('previsto', '<=', hasta))), ...(inc ? [getDocs(query(r, m, where('apertura', '>=', desde), where('apertura', '<=', hasta)))] : [])];
  }));
  for (const k of d) apunta(ap, k.docs.map((t) => t.id));
  const parte = d.some((k) => k.metadata.fromCache);
  if (parte && d.every((k) => k.empty)) throw new Error('Sin conexión');
  return { parte, l: [...new Map(d.flatMap((k) => k.docs.map((t) => [t.id, t.data() as Trabajo] as const))).values()].filter((t) => cae(t, desde, hasta)) };
}
/** Lo que se contesta en vez de dar un informe hecho con datos a medias. */
export const sinRedNoHay = () => di('El informe necesita conexión', 'alerta');
/** Incidencias: las evidencias de las completadas, con sus fotos. Lo demás: la ficha de cada uno. `ap`: el aeropuerto de esa lista; mientras se prepara se puede pasar al otro. */
export async function bajaInforme(ap: string, mod: Modulo, l: Trabajo[], desde: Dia, hasta: Dia, cat = ''): Promise<void> {
  const inc = mod === 'incidencias', V = l.filter((t) => t.modulo === mod && !t.baja), marca = marcado(ap), fechas = `${enCorto(desde)} a ${enCorto(hasta)}`;
  if (!V.length) return di(inc ? 'No hay ninguna completada en esta lista' : 'No hay ninguno en esta lista', 'alerta');
  try {
    const m = await import('../../../comun/documentos.ts');
    if (!inc) { guardaPdf(await m.pdfPreventivos(V, fechas, fotosPdf, await marca, QUE[mod][0]), `${cat || QUE[mod][0]} ${desde} a ${hasta}`); return di(`Informe con ${V.length} ${V.length === 1 ? 'trabajo' : 'trabajos'}`); }
    const { aeropuerto, en, logo } = await marca;
    let faltan = 0;
    const b = await m.pdfEvidencias([...V].sort((a, c) => a.completado!.dia.localeCompare(c.completado!.dia) || refDe(a).localeCompare(refDe(c))), fechas, aeropuerto, async (t) => (await Promise.all(fotosDe(t).slice(0, 5).map(async ([, f]) => {
      const u = await direccion(t.id, f.archivo), r = u ? await fetch(u).catch(() => null) : null;
      if (!r?.ok) { faltan++; return null; }
      return { tipo: f.tipo, bytes: new Uint8Array(await r.arrayBuffer()) };
    }))).filter((y) => y !== null), en, logo);
    baja(new Blob([b as BlobPart], { type: 'application/pdf' }), `Evidencias ${desde} a ${hasta}.pdf`);
    di(faltan ? `Informe descargado, pero ${faltan === 1 ? 'falta una foto que no se ha podido' : `faltan ${faltan} fotos que no se han podido`} leer` : `Informe con ${V.length} ${V.length === 1 ? 'incidencia' : 'incidencias'}`, faltan ? 'alerta' : 'ok');
  } catch { di('No se ha podido crear el informe. Vuelve a intentarlo', 'alerta'); }
}

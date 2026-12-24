import { useState } from 'react';

import type { Tipo } from '../../comun/fichas.ts';
import { fotosDe } from '../../comun/operaciones.ts';
import { nombreRegla, turno, type Serie } from '../../comun/series.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { direccion, reduce } from '../fotos.ts';
import { Ic } from '../iconos.tsx';
import { logoBytes } from '../logo.ts';
import { di, lee, puedo, useEstado, type Vista } from '../nucleo.ts';
import { Apt, Datos } from '../piezas.tsx';
import { useDoc } from '../vivo.ts';
import { baja } from './Documento.tsx';
import { HojaRepite, HojaSerie } from './Series.tsx';

/** Lo que dice el tipo: aviso importante, herramienta, cada cuánto toca y a qué sitio le toca después. */
export function DeTipo({ t }: { t: Vista }) {
  const s = useEstado(), tipo = useDoc<Tipo>(t.tipo ? `aeropuertos/${s.ap}/tipos/${t.tipo}` : null).d, serie = useDoc<Serie>(t.serie ? `aeropuertos/${s.ap}/series/${t.serie}` : null).d, c = tipo?.ciclo, n = c ? turno(c, t.base ?? t.previsto) : 0, [todas, ponTodas] = useState(false), [ed, ponEd] = useState(false), [repite, ponRepite] = useState(false);
  const L = [t.herramienta && ['Herramienta', t.herramienta], serie && ['Se repite', nombreRegla(serie.regla)], c && c.lugares.length > 1 && [c.cada === 'mes' ? 'El mes que viene' : 'Después toca', c.lugares[(n + 1) % c.lugares.length]!]] as Parameters<typeof Datos>[0]['l'];
  return (
    <Apt i="nota" t="Antes de empezar">
      {t.importante && <p className="que imp-p"><b>Importante.</b> {t.importante}</p>}
      {L.some(Boolean) && <Datos l={L} />}
      {c && c.lugares.length > 1 && <button className="enlace" aria-expanded={todas} onClick={() => ponTodas(!todas)}>{todas ? 'Ocultar las ubicaciones' : `Ver las ${c.lugares.length} ubicaciones`}</button>}
      {c && todas && <ol className="ciclo">{c.lugares.map((x, i) => <li key={i} aria-current={i === n || undefined}><b>{i + 1}</b><span>{x}</span></li>)}</ol>}
      {serie?.activa && puedo('planificar', s) && <button className="b2" onClick={() => ponEd(true)}>Cambiar toda la serie</button>}
      {!t.serie && tipo?.activo && t.abierto && t.previsto >= s.hoy && !Object.keys(t.respuestas).length && !Object.keys(t.fotos).length && puedo('planificar', s) && <button className="b2" onClick={() => ponRepite(true)}><Ic n="repite" />Repetir este trabajo</button>}
      {repite && <HojaRepite t={t} cierra={() => ponRepite(false)} />}
      {ed && serie && tipo && <HojaSerie serie={serie} tipo={tipo} cierra={() => ponEd(false)} />}
    </Apt>
  );
}

/** Las fotos se reducen para el documento: un informe de un mes no puede pesar cientos de megas. */
export const fotosPdf = async (t: Trabajo) => Object.fromEntries((await Promise.all(fotosDe(t).map(async ([k, f]) => {
  const u = await direccion(t.id, f.archivo), r = u ? await fetch(u).catch(() => null) : null;
  if (!r?.ok) return null;
  const b = await r.blob();
  return [k, { tipo: 'image/jpeg', bytes: new Uint8Array((await reduce(b, 900)).bytes) }] as const;
}).map((p) => p.catch(() => null)))).filter((x) => x !== null));
export const marcado = async () => { const s = lee(); return { aeropuerto: s.aeropuertos[s.ap]?.nombre ?? s.ap, en: new Date().toISOString(), logo: await logoBytes() }; };
export const guardaPdf = (b: Uint8Array, nombre: string) => baja(new Blob([b as BlobPart], { type: 'application/pdf' }), `${nombre.replace(/[\\/:*?"<>|]/g, '-')}.pdf`);
export async function exporta(t: Trabajo) {
  try {
    const m = await import('../../comun/documentos.ts');
    guardaPdf(await m.pdfPreventivo(t, fotosPdf, await marcado()), `${t.numero ?? 'Preventivo'} ${t.titulo} ${t.previsto}`);
    di('Documento descargado');
  } catch { di('No se ha podido crear el documento. Vuelve a intentarlo', 'alerta'); }
}

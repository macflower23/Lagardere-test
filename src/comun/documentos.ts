// Los documentos que salen de la app. Se dibujan con los mismos datos que enseña la pantalla.
import type { Albaran } from './albaranes.ts';
import { EMPRESA, type Certificacion, type Empresa } from './certificacion.ts';
import { eur, numero } from './dinero.ts';
import { diaDe, enCorto, nombreMes } from './fechas.ts';
import { gastosDe } from './operaciones.ts';
import { GRIS, Pliego, SUAVE, VERDE, type Celda } from './pdf.ts';
import type { Trabajo } from './tipos.ts';

type Emision = NonNullable<Certificacion['emision']>;
export interface Imagen { bytes: Uint8Array; tipo: string }

/** Certificación emitida. `borrador` la marca para que nadie la envíe por error. */
export async function pdfCertificacion(e: Emision, num: string, logo?: Uint8Array, borrador = false): Promise<Uint8Array> {
  const { cuenta: c } = e, t = c.totales, mes = nombreMes(c.mes);
  const p = await Pliego.crea({ logo, titulo: `${borrador ? 'BORRADOR · ' : ''}Certificación${num ? ` nº ${num}` : ''}`, sub: [mes, e.expediente && `Expediente ${e.expediente}`].filter(Boolean).join(' · '), en: e.en });
  const parte = (n: string, x: Empresa, k: number) => {
    const w = (p.ancho - 12) / 2, x0 = p.m + k * (w + 12), l = [x.nombre, x.nif && `${EMPRESA.nif} ${x.nif}`, x.direccion, [x.cp, x.ciudad].filter(Boolean).join(' '), [x.telefono, x.correo].filter(Boolean).join(' · ')].filter(Boolean) as string[];
    p.caja(x0, p.y - 96, w, 96, undefined, SUAVE);
    p.texto(n, { x: x0 + 10, y: p.y - 16, t: 9, b: true, c: VERDE });
    l.forEach((v, i) => p.texto(p.parte(v, w - 20, 9, !i)[0]!, { x: x0 + 10, y: p.y - 32 - i * 13, t: 9, b: !i }));
  };
  parte('Contratista', e.empresa, 0);
  parte('Cliente', e.cliente, 1);
  p.y -= 114;
  const LIN = [{ t: 'Ref.', w: 62 }, { t: 'Concepto', w: 250 }, { t: 'Cantidad', w: 60, der: true }, { t: 'Precio', w: 70, der: true }, { t: 'Importe', w: 78, der: true }];
  p.titulo('1. Importe fijo', eur(t.neto));
  p.tabla(LIN, [['', `Importe fijo de ${mes.toLowerCase()}`, '1', eur(t.fijo), eur(t.fijo)], ...c.ajustes.map((a) => ['', `${a.tipo === 'penalizacion' ? 'Penalización' : 'Regularización'}: ${a.concepto}`, '1', eur(a.importe), eur(a.importe)])]);
  p.titulo('2. Material', eur(t.material));
  if (c.material.length) p.tabla(LIN, c.material.map((l) => [l.ref, l.nombre, numero(l.cantidad), eur(l.precio ?? 0), eur(l.importe)]));
  else p.parrafo('Sin material este mes.', { c: GRIS });
  p.titulo('3. Obras menores', eur(t.obras));
  if (c.obras.length) p.tabla([{ t: 'Ref.', w: 62 }, { t: 'Concepto', w: 380 }, { t: 'Importe', w: 78, der: true }], c.obras.map((o) => [o.ref, o.nombre, eur(o.importe)]));
  else p.parrafo('Sin obras menores este mes.', { c: GRIS });
  p.cabe(230);
  p.titulo('Resumen');
  p.tabla([{ t: 'Capítulo', w: 440 }, { t: 'Importe', w: 80, der: true }], [['Importe fijo', eur(t.fijo)], ...(t.ajustes ? [['Penalizaciones y regularizaciones', eur(t.ajustes)]] : []), ['Material', eur(t.material)], ['Obras menores', eur(t.obras)]]);
  p.y += 6;
  p.caja(p.m, p.y - 34, p.ancho, 34, VERDE);
  p.texto('Total sin IVA', { x: p.m + 12, y: p.y - 22, t: 13, b: true, c: [1, 1, 1] });
  p.texto(eur(t.total), { x: p.m, w: p.ancho - 12, y: p.y - 23, t: 16, b: true, c: [1, 1, 1], der: true });
  p.y -= 52;
  const w = (p.ancho - 12) / 2;
  p.cabe(96);
  ['Contratista', 'Cliente'].forEach((n, i) => { const x = p.m + i * (w + 12); p.caja(x, p.y - 88, w, 88, undefined, GRIS); p.texto(`Firma y sello · ${n}`, { x: x + 10, y: p.y - 15, t: 9, c: GRIS }); });
  p.y -= 100;
  return p.guarda();
}

/** Evidencias de lo completado entre dos fechas, con hasta cinco fotos por incidencia. */
export async function pdfEvidencias(l: Trabajo[], rango: string, aeropuerto: string, foto: (t: Trabajo) => Promise<Imagen[]>, en: string, logo?: Uint8Array): Promise<Uint8Array> {
  const p = await Pliego.crea({ logo, titulo: `Incidencias completadas en ${aeropuerto}`, sub: `${rango} · ${l.length} ${l.length === 1 ? 'incidencia' : 'incidencias'}`, en }, true), filas: Celda[][] = [];
  // De seis en seis: con cientos de fotos a la vez el navegador se atasca.
  const F: Imagen[][] = [];
  for (let i = 0; i < l.length; i += 6) F.push(...(await Promise.all(l.slice(i, i + 6).map(foto))));
  for (const [i, t] of l.entries()) {
    const im = (await Promise.all(F[i]!.slice(0, 5).map((f) => p.imagen(f.bytes, f.tipo)))).filter((x) => x !== null);
    filas.push([t.aviso || t.numero || '', t.titulo, t.lugar, enCorto(diaDe(t.creado.en)), t.completado ? enCorto(t.completado.dia) : '', gastosDe(t).map(([, g]) => `${numero(g.cantidad)} × ${g.nombre}`).join('\n'), t.informe, { imagenes: im }]);
  }
  if (filas.length) p.tabla([{ t: 'Ref.', w: 46 }, { t: 'Incidencia', w: 108 }, { t: 'Lugar', w: 74 }, { t: 'Apertura', w: 58 }, { t: 'Resolución', w: 58 }, { t: 'Material', w: 78 }, { t: 'Observaciones', w: 84 }, { t: 'Fotos', w: 270 }], filas, { t: 8, min: 62 });
  else p.parrafo('No hay incidencias completadas entre esas fechas.', { c: GRIS });
  return p.guarda();
}

/** Una página por albarán y, detrás, sus fotos y sus PDF tal cual. */
export async function pdfAlbaranes(l: Albaran[], rango: string, archivos: (a: Albaran) => Promise<(Imagen & { nombre: string })[]>, en: string, logo?: Uint8Array): Promise<Uint8Array> {
  const p = await Pliego.crea({ logo, titulo: 'Albaranes', sub: `${rango} · ${l.length} ${l.length === 1 ? 'albarán' : 'albaranes'}`, en });
  if (!l.length) p.parrafo('No hay albaranes entre esas fechas.', { c: GRIS });
  for (const [i, a] of l.entries()) {
    if (i) p.pagina();
    p.titulo(`${a.codigo} · ${enCorto(a.fecha)}`);
    p.parrafo(a.titulo || 'Sin título', { t: 13, b: true });
    if (a.proveedor || a.numero) p.parrafo([a.proveedor, a.numero && `Número ${a.numero}`].filter(Boolean).join(' · '), { c: GRIS });
    const ts = Object.values(a.trabajos), ar = await archivos(a), raros: string[] = [];
    if (ts.length) p.tabla([{ t: 'Ref.', w: 60 }, { t: 'Incidencia', w: 460 }], ts.map((t) => [t.numero, t.titulo]));
    for (const f of ar.filter((x) => x.tipo.startsWith('image/'))) {
      const im = await p.imagen(f.bytes, f.tipo);
      if (!im) { raros.push(f.nombre); continue; }
      const e = Math.min(1, p.ancho / im.width, 330 / im.height), h = im.height * e, w = im.width * e;
      p.cabe(h + 12);
      p.p.drawImage(im, { x: p.m + (p.ancho - w) / 2, y: p.y - h, width: w, height: h });
      p.y -= h + 12;
    }
    const pdfs = ar.filter((x) => x.tipo === 'application/pdf');
    raros.push(...ar.filter((x) => !x.tipo.startsWith('image/') && x.tipo !== 'application/pdf').map((x) => x.nombre));
    if (pdfs.length) p.parrafo(`${pdfs.length === 1 ? 'Documento adjunto' : 'Documentos adjuntos'} a continuación: ${pdfs.map((x) => x.nombre).join(', ')}`, { c: GRIS });
    for (const f of pdfs) if (!(await p.anexa(f.bytes))) raros.push(f.nombre);
    if (raros.length) { p.pagina(); p.parrafo(`Archivos de ${a.codigo} que no se pueden incluir aquí: ${raros.join(', ')}`, { c: GRIS }); }
  }
  return p.guarda();
}

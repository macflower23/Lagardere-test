// Los documentos que salen de la app. Se dibujan con los mismos datos que enseña la pantalla.
import type { Albaran } from './albaranes.ts';
import { EMPRESA, type Certificacion, type Empresa } from './certificacion.ts';
import { eur, numero } from './dinero.ts';
import { diaDe, enCorto, enLargo, conHora, nombreMes } from './fechas.ts';
import { aperturaDe, comentariosDe, enRespuesta, ESTADO, fotosDe, gastosDe, visibles } from './operaciones.ts';
import { celda as casilla, claveR, fueraDeLimite, responde } from './fichas.ts';
import { resumenMaterial } from './resumen.ts';
import { GRIS, Pliego, SUAVE, VERDE, type Celda } from './pdf.ts';
import { MODULO } from './permisos.ts';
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
  if (c.material.length) p.tabla(LIN, c.material.map((l) => [l.ref, l.nombre, numero(l.cantidad), l.precio === null ? '' : eur(l.precio), l.precio === null ? 'Sin importe' : eur(l.importe)]));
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
    filas.push([t.aviso || t.numero || '', t.titulo, t.lugar, enCorto(aperturaDe(t)), t.completado ? enCorto(t.completado.dia) : '', gastosDe(t).map(([, g]) => `${numero(g.cantidad)} × ${g.nombre}`).join('\n'), t.informe, { imagenes: im }]);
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

/* ---------- Preventivos ---------- */
export type FotosDe = (t: Trabajo) => Promise<Record<string, Imagen>>;
export interface Marcado { aeropuerto: string; en: string; logo?: Uint8Array | undefined }
/** Toda la ficha: es la misma en el documento de uno solo y en los informes. */
async function fichaPreventivo(p: Pliego, t: Trabajo, F: Record<string, Imagen>, entera: boolean) {
  const c = t.completado, estado = t.estado === 'noaplica' ? `No aplica: ${t.motivo}` : c ? `Completado el ${enCorto(c.dia)}${conHora(c.movil ?? c.en, ' a las ')}` : ESTADO[t.estado];
  const V = visibles(t).filter((b) => responde(b) || b.clase === 'titulo' || b.clase === 'subtitulo'), g = gastosDe(t);
  // Un trabajo no se parte entre dos páginas si cabe entero en una.
  if (!entera) p.cabe(Math.min(560, 70 + (V.some(responde) ? 28 + V.length * 20 : 0) + (g.length ? 28 + g.length * 20 : 0) + (fotosDe(t).length ? 160 : 20)));
  p.titulo(entera ? t.titulo : `${enCorto(t.previsto)} · ${t.titulo}`, t.numero ?? '');
  const datos: [string, string][] = [['Estado', estado], ['Técnico', c?.nombre ?? (Object.values(t.tecnicos).join(', ') || 'Sin técnico')], ['Lugar', t.lugar || 'Sin lugar'], ...(entera ? [['Previsto', `${enLargo(t.previsto)} de ${t.previsto.slice(0, 4)}`] as [string, string]] : []), ...(t.herramienta && entera ? [['Herramienta', t.herramienta] as [string, string]] : []), ...(t.horaInicio || t.horaFin ? [['Horas', [t.horaInicio, t.horaFin].filter(Boolean).join(' a ')] as [string, string]] : [])];
  if (entera) p.tabla([{ t: '', w: 120 }, { t: '', w: 400 }], datos.map(([a, b]) => [a, b]), { sinCab: true });
  else p.parrafo(datos.map(([a, b]) => (a === 'Horas' ? `De ${b}` : b)).join(' · '));
  if (entera && t.descripcion) p.parrafo(t.descripcion);
  if (entera && t.importante) p.parrafo(`Importante: ${t.importante}`, { b: true });
  if (V.some(responde)) p.tabla([{ t: 'Punto', w: 290 }, { t: 'Respuesta', w: 160 }, { t: 'Límite', w: 90 }], V.map((b) => {
    if (!responde(b)) return [b.texto.toUpperCase(), '', ''];
    const r = t.respuestas[b.id], lim = [b.min !== undefined && `mín. ${numero(b.min)}`, b.max !== undefined && `máx. ${numero(b.max)}`].filter(Boolean).join(', ');
    return [b.texto, `${enRespuesta(b, r) || 'Sin contestar'}${r && !r.na && fueraDeLimite(b, r.valor) ? ' (FUERA DE LÍMITE)' : ''}`, lim];
  }));
  for (const b of visibles(t)) if (b.clase === 'tabla' && b.filas && b.columnas) {
    if (b.texto) p.titulo(b.texto);
    let grupo = '';
    p.tabla([{ t: '', w: 240 }, ...b.columnas.map((c) => ({ t: c.texto, w: 280 / b.columnas!.length }))], b.filas.flatMap((f) => {
      const cab = f.grupo && f.grupo !== grupo ? [[f.grupo.toUpperCase(), ...b.columnas!.map(() => '')]] : [];
      grupo = f.grupo ?? '';
      return [...cab, [[f.a, f.sub].filter(Boolean).join(' · '), ...b.columnas!.map((c) => { const v = claveR(t.respuestas[casilla(b, f.id, c.id)]), i = c.opciones?.indexOf(String(v)) ?? -1; return v === null ? '' : typeof v === 'number' ? numero(v) : c.nombres?.[i] || v; })]];
    }));
  }
  if (g.length) p.tabla([{ t: 'Ubicación', w: 300 }, { t: 'Material', w: 160 }, { t: 'Unidades', w: 70, der: true }], g.map(([, x]) => [x.lugar || 'Sin ubicación', x.nombre, numero(x.cantidad)]));
  if (t.informe) p.parrafo(`Observaciones: ${t.informe}`);
  const nombres = Object.fromEntries(t.bloques.map((b) => [b.id, b.texto])), im: { im: NonNullable<Awaited<ReturnType<Pliego['imagen']>>>; pie: string }[] = [];
  let perdidas = 0;
  for (const [k, f] of fotosDe(t)) { const x = F[k], i = x ? await p.imagen(x.bytes, x.tipo) : null; if (i) im.push({ im: i, pie: [f.bloque && nombres[f.bloque], `${enCorto(diaDe(f.movil ?? f.en))}${conHora(f.movil ?? f.en, ' ')}`].filter(Boolean).join(' · ') }); else perdidas++; }
  if (im.length) p.fotos(im); else if (t.sinFoto) p.parrafo(`Sin foto: ${t.sinFoto}`, { c: GRIS });
  if (perdidas) p.parrafo(`${perdidas} ${perdidas === 1 ? 'foto no se ha podido leer' : 'fotos no se han podido leer'} al crear este documento.`, { c: GRIS });
  if (entera) for (const [, m] of comentariosDe(t)) p.parrafo(`${m.nombre}, ${enCorto(diaDe(m.en))}: ${m.texto}`, { c: GRIS });
}
export async function pdfPreventivo(t: Trabajo, fotos: FotosDe, m: Marcado): Promise<Uint8Array> {
  const p = await Pliego.crea({ logo: m.logo, titulo: `${MODULO[t.modulo].uno} ${t.numero ?? ''}`.trim(), sub: `Aeropuerto de ${m.aeropuerto} · ${enCorto(t.previsto)}`, en: m.en });
  await fichaPreventivo(p, t, await fotos(t), true);
  return p.guarda();
}
/** Informe entre dos fechas, un tipo detrás de otro. Con `material`, el total puesto y dónde se gasta más. `nombre`: cómo se llama ese apartado en su aeropuerto; es el título si hay varios tipos. */
export async function pdfPreventivos(l: Trabajo[], rango: string, fotos: FotosDe, m: Marcado, nombre = 'Preventivos'): Promise<Uint8Array> {
  const tipos = [...new Set(l.map((t) => t.categoria || t.titulo))].sort((a, b) => a.localeCompare(b, 'es'));
  const p = await Pliego.crea({ logo: m.logo, titulo: tipos.length === 1 ? tipos[0]! : nombre, sub: `Aeropuerto de ${m.aeropuerto} · ${rango}`, en: m.en });
  if (!l.length) p.parrafo(`No hay ${nombre.toLowerCase()} entre esas fechas.`, { c: GRIS });
  const cuenta = (x: Trabajo[]) => [x.length, x.filter((t) => t.estado === 'completado').length, x.filter((t) => t.estado === 'noaplica').length] as const;
  if (tipos.length > 1) { p.titulo('Resumen'); p.tabla([{ t: 'Tipo', w: 280 }, { t: 'Previstos', w: 70, der: true }, { t: 'Completados', w: 80, der: true }, { t: 'No aplica', w: 70, der: true }], [...tipos.map((k) => [k, ...cuenta(l.filter((t) => (t.categoria || t.titulo) === k)).map(String)]), ['Total', ...cuenta(l).map(String)]]); }
  for (const k of tipos) {
    const x = l.filter((t) => (t.categoria || t.titulo) === k).sort((a, b) => a.previsto.localeCompare(b.previsto)), [n, h, na] = cuenta(x), r = resumenMaterial(x);
    if (tipos.length > 1) p.pagina();
    p.parrafo(k, { t: 14, b: true });
    p.parrafo([`${h} de ${n} completados`, na && `${na} no ${na === 1 ? 'aplica' : 'aplican'}`].filter(Boolean).join(' · '), { c: GRIS });
    if (r.materiales.length) {
      p.titulo('Material puesto', `${numero(r.total)} unidades`);
      p.tabla([{ t: 'Material', w: 420 }, { t: 'Unidades', w: 100, der: true }], r.materiales.map(([a, c]) => [a, numero(c)]));
      p.titulo('Dónde se gasta más');
      p.barras(r.lugares.slice(0, 12).map((y) => ({ t: y.lugar, sub: y.detalle.map(([a, c]) => `${a} ${numero(c)}`).join(', '), n: y.n, texto: numero(y.n) })));
    }
    for (let i = 0; i < x.length; i += 6) { const g = x.slice(i, i + 6), F = await Promise.all(g.map(fotos)); for (const [j, t] of g.entries()) await fichaPreventivo(p, t, F[j]!, false); }
  }
  return p.guarda();
}

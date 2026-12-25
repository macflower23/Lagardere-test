// Los partes de Ibiza, con la forma de los modelos en papel. Cada casilla sale de un trabajo cerrado: si nadie lo hizo, no hay documento.
import type { PDFImage } from 'pdf-lib';
import { numero } from './dinero.ts';
import type { FotosDe, Marcado } from './documentos.ts';
import { diaDe, enCorto, enLargo, conHora, nombreMes, type Dia } from './fechas.ts';
import { claveR, type Bloque, type Fila, type Modelo } from './fichas.ts';
import { aMetros, centro, pares, sitioNombre, type Puntos } from './geo.ts';
import { fotosDe, minutos } from './operaciones.ts';
import { DATO, semanasDe, semanaIso, TEXTO, type CfgPartes, type Informe } from './partes.ts';
import { GRIS, GRISF, NEGRO, Pliego, VERDE, type Color } from './pdf.ts';
import { ANTERIOR, type Trabajo } from './tipos.ts';
import { AVISOS, CABLEADO, cifraZ, type Zona } from './vegetacion.ts';

export interface MarcaP extends Marcado { cfg: CfgPartes; ajeno?: Uint8Array | undefined; giro: number }
const hecho = (t: Trabajo) => !!t.completado && !t.baja;
const porDia = (a: Trabajo, b: Trabajo) => a.completado!.dia.localeCompare(b.completado!.dia) || (a.numero ?? '').localeCompare(b.numero ?? '', 'es', { numeric: true });
const firma = (t: Trabajo) => { const c = t.completado!, m = c.movil ?? c.en; return `Cerrado en la aplicación${t.origen ? ' anterior' : ''} el ${enCorto(diaDe(m))}${conHora(m, ' a las ')}`; };
export const tablaDe = (t: Trabajo, m: Modelo): Bloque | undefined => t.bloques.find((b) => b.clase === 'tabla' && b.modelo === m);
const celda = (t: Trabajo, b: Bloque, f: Fila, c: string) => { const v = claveR(t.respuestas[`${b.id}.${f.id}.${c}`]); return v === null ? '' : typeof v === 'number' ? numero(v) : v; };
/** Frases seguidas, con un punto entre una y otra. Si lo escrito ya acaba en punto, no se pone otro. */
export const frases = (l: readonly (string | false | undefined)[]) => l.map((x) => x && x.trim()).filter(Boolean).reduce<string>((a, x) => (a ? `${a}${/[.!?…:]$/.test(a) ? '' : '.'} ${x}` : `${x}`), '');
const nada = (que: string): never => { throw new Error(que); };

/* ---------- Piezas ---------- */
/** Contornos de las zonas a escala, girados con la pista. Las trabajadas van rellenas. */
export function esquema(p: Pliego, Z: Zona[], marcadas: ReadonlySet<string>, caja: { x: number; y: number; w: number; h: number }, giro: number) {
  const L = Z.filter((z) => z.clase !== 'senal' && !z.baja);
  if (!L.length) return;
  const o = centro(L.flatMap((z) => z.puntos)), a = (-giro * Math.PI) / 180, gira = (q: Puntos) => pares(q).map((s): [number, number] => { const [x, y] = aMetros(s, o); return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; });
  const G = L.map((z) => ({ z, l: gira(z.puntos) })), xs = G.flatMap((g) => g.l.map((q) => q[0])), ys = G.flatMap((g) => g.l.map((q) => q[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(caja.w / Math.max(1, x1 - x0), caja.h / Math.max(1, y1 - y0)), pon = ([x, y]: [number, number]): [number, number] => [caja.x + caja.w / 2 + (x - (x0 + x1) / 2) * k, caja.y + caja.h / 2 + (y - (y0 + y1) / 2) * k];
  for (const { z, l } of G) { const m = marcadas.has(z.id), v = z.clase === 'vallado'; p.trazo(l.map(pon), { c: m ? VERDE : [0.45, 0.5, 0.5], w: m ? 1.6 : 0.6, cierra: !v, ...(m && !v && { relleno: [0.45, 0.78, 0.3] as Color, op: 0.75 }), ...(v && !m && { raya: [3, 2] }) }); }
  const puestos: [number, number, number][] = [];
  for (const { z } of [...G].sort((q, r) => Number(marcadas.has(r.z.id)) - Number(marcadas.has(q.z.id)) || r.z.medida - q.z.medida)) {
    const m = marcadas.has(z.id), s = sitioNombre(z.puntos, z.clase === 'vallado'), [x, y] = pon(gira([s.lat, s.lng])[0]!), t = m ? 6.5 : 5, w = p.mide(z.codigo, t, m) / 2 + 1.5;
    if (!m && puestos.some(([a, b, c]) => Math.abs(a - x) < c + w && Math.abs(b - y) < 7)) continue;
    puestos.push([x, y, w]);
    if (m) p.caja(x - w, y - 4, w * 2, 8, [1, 1, 1]);
    p.texto(z.codigo, { x: x - w, w: w * 2, y: y - t / 2 + 0.8, t, b: m, c: m ? NEGRO : GRIS, centro: true });
  }
}
async function cabecera(p: Pliego, m: MarcaP, ancho: number, x: number) {
  const im = m.ajeno && (await p.imagen(m.ajeno, 'image/jpeg')), h = 30;
  if (im) { const w = Math.min(180, (im.width / im.height) * h); p.p.drawImage(im, { x, y: p.y - h, width: w, height: (w * im.height) / im.width }); }
  else p.texto(`Aeropuerto de ${m.aeropuerto}`, { x, y: p.y - 20, t: 13, b: true });
  if (m.logo) { const l = await p.imagen(m.logo, 'image/jpeg'); if (l) { const w = (l.width / l.height) * h; p.p.drawImage(l, { x: x + ancho - w, y: p.y - h, width: w, height: h }); } }
  p.y -= h + 10;
}
/** Una casilla gris con su nombre y, al lado, el dato. */
const dato = (p: Pliego, x: number, a: number, t: string, b = 0, v = '', alto = 17) => { p.caja(x, p.y - alto, a, alto, GRISF, NEGRO); p.texto(t, { x, w: a, y: p.y - alto / 2 - 3.5, t: 10, b: true, centro: true }); if (b) { p.caja(x + a, p.y - alto, b, alto, undefined, NEGRO); p.texto(v, { x: x + a, w: b, y: p.y - alto / 2 - 3.5, t: 10, b: true, centro: true }); } };
const barra = (p: Pliego, x: number, w: number, t: string, alto = 20) => { p.caja(x, p.y - alto, w, alto, GRISF, NEGRO); const q = Math.min(10, ((w - 20) / p.mide(t, 10, true)) * 10); p.texto(t, { x, w, y: p.y - alto / 2 - q * 0.35, t: q, b: true, centro: true }); p.y -= alto; };
function firmas(p: Pliego, x: number, l: { t: string; n: string; f: string }[], ancho: number, alto = 34) {
  const w = ancho / l.length;
  l.forEach((q, i) => {
    const px = x + i * w;
    p.caja(px, p.y - 16, w, 16, GRISF, NEGRO); p.texto(q.t, { x: px + 4, y: p.y - 11.5, t: 8, b: true });
    p.caja(px, p.y - 34, w, 18, undefined, NEGRO); p.parte(q.n, w - 8, 9).slice(0, 1).forEach((s) => p.texto(s, { x: px + 4, y: p.y - 28.5, t: 9 }));
    p.caja(px, p.y - 34 - alto, w, alto, undefined, NEGRO); p.texto('FIRMA:', { x: px + 4, y: p.y - 45, t: 8, b: true }); p.parte(q.f, w - 8, 7.5).slice(0, 2).forEach((s, k) => p.texto(s, { x: px + 4, y: p.y - 55 - k * 9, t: 7.5 }));
  });
  p.y -= 34 + alto;
}

/* ---------- RGS01 ---------- */
export interface FilaR1 { dia: Dia; zonas: string[]; pc: 'P' | 'C'; que: string; ids: string[]; quien: string }
/** Las actuaciones de una semana: una línea por día y clase, con las zonas de ese día. */
export function filasRgs01(T: Trabajo[], cfg: Pick<CfgPartes, 'textos'>, de: Dia, a: Dia): FilaR1[] {
  const m = new Map<string, FilaR1>();
  for (const t of T.filter((x) => hecho(x) && x.labor === 'desbroce' && x.pasada && x.completado!.dia >= de && x.completado!.dia <= a).sort(porDia)) {
    const que = t.informe.trim() || cfg.textos.actuacion || 'Desbroce', pc = t.correctiva ? 'C' : 'P', k = `${t.completado!.dia}|${pc}|${que}`, pct = t.pasada!.total ? Math.round((t.pasada!.m2 / t.pasada!.total) * 100) : 100, f = m.get(k) ?? { dia: t.completado!.dia, zonas: [], pc, que, ids: [], quien: '' };
    f.zonas.push(`${t.zona}${pct < 99 ? ` (${pct} %)` : ''}`); f.ids.push(t.zonaId!); f.quien = [...new Set([...f.quien.split(', ').filter(Boolean), t.completado!.nombre])].join(', ');
    m.set(k, f);
  }
  // Tres zonas por línea como mucho: más no caben en la casilla.
  return [...m.values()].flatMap((f) => Array.from({ length: Math.ceil(f.zonas.length / 3) }, (_, i) => ({ ...f, zonas: f.zonas.slice(i * 3, i * 3 + 3), ids: f.ids.slice(i * 3, i * 3 + 3) })));
}
export async function pdfRgs01(T: Trabajo[], Z: Zona[], semanas: { de: Dia; a: Dia }[], m: MarcaP): Promise<Uint8Array> {
  const p = await Pliego.crea({ titulo: 'RGS01', sub: `Semana ${semanas.map((s) => semanaIso(s.de).n).join(', ')}`, en: m.en, propia: true }, true), x = 40, w = p.ancho;
  let prim = true;
  for (const s of semanas) {
    const F = filasRgs01(T, m.cfg, s.de, s.a), n = semanaIso(s.de);
    for (let i = 0; i < F.length; i += 7) {
      const l = F.slice(i, i + 7);
      if (!prim) p.pagina();
      prim = false;
      await cabecera(p, m, w, x);
      dato(p, x, 150, `${m.cfg.datos.codigo} RGS01`); dato(p, x + w - 200, 80, 'SEMANA', 120, `${n.n} / ${n.a}`); p.y -= 27;
      barra(p, x, w, 'REGISTRO DE ACTUACIONES DE CONTROL DE VEGETACIÓN EN ZONAS NO PAVIMENTADAS DEL ÁREA DE MOVIMIENTOS'); p.y -= 8;
      p.rejilla(x, [{ t: 'FECHA', w: 80, centro: true }, { t: 'ZONA (señalar en plano)', w: 270 }, { t: 'P/C (1)', w: 46, centro: true }, { t: 'ACTUACIÓN REALIZADA', w: w - 396 }], Array.from({ length: 7 }, (_, k) => { const f = l[k]; return f ? [enCorto(f.dia), f.zonas.join(', '), f.pc, f.que] : ['', '', '', '']; }), { alto: 23, cab: 16, t: 8.5 });
      const alto = p.y - 32 - 84 - 12;
      esquema(p, Z, new Set(l.flatMap((f) => f.ids)), { x, y: p.y - 6 - alto, w, h: alto }, m.giro);
      p.y -= alto + 12;
      const quien = [...new Set(l.flatMap((f) => f.quien.split(', ')))].join(', ');
      firmas(p, x, [{ t: 'REALIZADO POR:', n: quien, f: quien === ANTERIOR ? 'Registrado en la aplicación anterior' : `Registrado en la aplicación por ${quien}` }, { t: 'RESPONSABLE EMPRESA ADJUDICATARIA:', n: m.cfg.datos.responsable, f: '' }, { t: 'DIRECTOR DEL EXPEDIENTE:', n: m.cfg.datos.director, f: '' }], w, 30);
      p.texto('(1) INDICAR SI ES UNA ACTUACIÓN PREVENTIVA (P) O CORRECTIVA (C)', { x, y: p.y - 11, t: 8 });
    }
  }
  return prim ? nada('No hay desbroces registrados en esas fechas') : p.guarda();
}

/* ---------- RGS02 ---------- */
export async function pdfRgs02(T: Trabajo[], Z: Zona[], m: MarcaP): Promise<Uint8Array> {
  const L = T.filter((t) => hecho(t) && tablaDe(t, 'rgs02')).sort(porDia);
  if (!L.length) nada('No hay ningún control de alturas cerrado en esas fechas');
  const p = await Pliego.crea({ titulo: 'RGS02', sub: L.map((t) => enCorto(t.completado!.dia)).join(', '), en: m.en, propia: true }), x = 40, w = p.ancho;
  for (const [i, t] of L.entries()) {
    const b = tablaDe(t, 'rgs02')!, F = b.filas!, num = b.columnas!.find((c) => c.clase === 'numero')!.id, est = b.columnas!.find((c) => c.clase === 'elige'), obs = b.columnas!.find((c) => c.clase === 'corto'), alto = Math.max(9, Math.min(17, 400 / F.length));
    if (i) p.pagina();
    await cabecera(p, m, w, x);
    dato(p, x, 150, `${m.cfg.datos.codigo} RGS02`); dato(p, x + w - 200, 80, 'FECHA', 120, enCorto(t.completado!.dia)); p.y -= 25;
    barra(p, x, w, 'REGISTRO DE CONTROL DE VEGETACIÓN EN ZONAS NO PAVIMENTADAS DEL ÁREA DE MOVIMIENTOS'); p.y -= 6;
    p.rejilla(x, [{ t: 'ZONA', w: 170, centro: true }, { t: 'ALTURA VEGETACIÓN (1)', w: 140, centro: true }, { t: 'ESTADO (2)', w: w - 310, centro: true }], F.map((f) => [`${f.a}${/se[ñn]ales/i.test(f.a) ? ' (3)' : ''}`, celda(t, b, f, num), frases([est && celda(t, b, f, est.id), obs && celda(t, b, f, obs.id)])]), { alto, cab: 17, t: Math.min(8.5, alto - 3), prim: true });
    const sitio = Math.min(130, p.y - 32 - 78 - 48);
    if (sitio > 50) { esquema(p, Z, new Set(), { x, y: p.y - 6 - sitio, w, h: sitio }, m.giro); p.y -= sitio + 12; } else p.y -= 6;
    firmas(p, x, [{ t: 'REALIZADO POR RSO ADJUDICATARIO:', n: t.completado!.nombre, f: firma(t) }, { t: 'DIRECTOR DEL EXPEDIENTE:', n: m.cfg.datos.director, f: '' }], w, 36);
    p.y -= 4;
    for (const s of ['(1) INDICAR LA ALTURA MEDIA EN CM', '(2) VERIFICAR QUE NO EXISTEN DEPRESIONES EN EL TERRENO, AGUJEROS O VARIACIONES SIGNIFICATIVAS EN EL ESTADO DE LA SUPERFICIE, Y QUE LA VEGETACIÓN SE MANTIENE DE TAL FORMA QUE SE PUEDE COMPROBAR LO ANTERIOR.', '(3) INDICAR EN ESTADO SI VEGETACIÓN O NUEVOS OBSTÁCULOS OCULTAN LA SEÑALIZACIÓN TOTAL O PARCIALMENTE.']) for (const q of p.parte(s, w, 7)) { p.texto(q, { x, y: p.y - 7, t: 7 }); p.y -= 9; }
  }
  return p.guarda();
}

/* ---------- RGS03 ---------- */
const TINTE: Record<string, Color> = { amarillo: [0.98, 0.82, 0.1], negro: [0.1, 0.1, 0.1], rojo: [0.8, 0.13, 0.13], blanco: [1, 1, 1], azul: [0.12, 0.33, 0.7], verde: [0.2, 0.6, 0.2], naranja: [0.95, 0.5, 0.1], gris: [0.6, 0.6, 0.6] };
export async function pdfRgs03(T: Trabajo[], m: MarcaP): Promise<Uint8Array> {
  const L = T.filter((t) => hecho(t) && tablaDe(t, 'rgs03')).sort(porDia);
  if (!L.length) nada('La comprobación de ayudas visuales de ese mes no está cerrada');
  const p = await Pliego.crea({ titulo: 'RGS03', sub: L.map((t) => nombreMes(t.previsto.slice(0, 7))).join(', '), en: m.en, propia: true }), x = 40, w = p.ancho;
  for (const [n, t] of L.entries()) {
    const b = tablaDe(t, 'rgs03')!, F = b.filas!, est = b.columnas!.find((c) => c.clase === 'elige')!, obs = b.columnas!.find((c) => c.clase === 'corto'), W = [70, 200, 60, w - 330], alto = 12.5;
    const cab = async () => { await cabecera(p, m, w, x); dato(p, x, 150, `${m.cfg.datos.codigo} RGS03`); dato(p, x + w - 220, 60, 'MES', 160, nombreMes(t.previsto.slice(0, 7))); p.y -= 25; barra(p, x, w, 'COMPROBACIÓN VEGETACIÓN AYUDAS VISUALES', 18); p.texto('Comprobación de la aparición de vegetación que oculten luces y letreros total o parcialmente', { x, w, y: p.y - 11, t: 8, centro: true }); p.y -= 17; p.rejilla(x, ['ELEMENTO', 'DESIGNACIÓN', 'ESTADO', 'OBSERVACIONES'].map((q, i) => ({ t: q, w: W[i]! })), [], { alto, cab: 15, t: 8 }); };
    if (n) p.pagina();
    await cab();
    for (const f of F) {
      if (p.y - alto < 46) { p.pagina(); await cab(); }
      const r = t.respuestas[`${b.id}.${f.id}.${est.id}`], v = celda(t, b, f, est.id), y = p.y, c = f.colores ?? [];
      p.rejilla(x, W.map((q, i) => ({ t: '', w: q, centro: i !== 3 && !(i === 1 && c.length > 0) })), [[f.a, c.length ? '' : (f.sub ?? f.grupo ?? ''), v, frases([obs && celda(t, b, f, obs.id), r && `Revisado ${enCorto(diaDe(r.movil ?? r.en)).slice(0, 5)}`])]], { alto, t: 7.5, prim: true });
      if (c.length) { const cw = 12; c.forEach((q, i) => p.caja(x + W[0]! + 4 + i * cw, y - alto + 2.5, cw, alto - 5, TINTE[q.toLowerCase()] ?? [0.8, 0.8, 0.8], NEGRO)); p.texto(p.parte(f.sub ?? '', W[1]! - c.length * cw - 14, 7.5)[0]!, { x: x + W[0]! + 10 + c.length * cw, y: y - alto + 4, t: 7.5 }); }
    }
    if (p.y < 32 + 96) { p.pagina(); await cabecera(p, m, w, x); }
    p.y -= 10;
    firmas(p, x, [{ t: 'REALIZADO POR:', n: t.completado!.nombre, f: firma(t) }], w / 2, 30);
    p.texto('OK: visible, sin vegetación que lo tape.   X: tapado total o parcialmente.', { x, y: p.y - 12, t: 8 });
  }
  return p.guarda();
}

/* ---------- Limpieza de plataforma ---------- */
export async function pdfLimpieza(T: Trabajo[], avisos: Trabajo[], fotos: FotosDe, m: MarcaP): Promise<Uint8Array> {
  const L = T.filter((t) => hecho(t) && tablaDe(t, 'limpieza')).sort(porDia);
  if (!L.length) nada('No hay ningún parte de limpieza cerrado en esas fechas');
  const p = await Pliego.crea({ titulo: 'Parte de limpieza de la plataforma', sub: L.map((t) => enCorto(t.completado!.dia)).join(', '), en: m.en, propia: true }), x = 40, w = p.ancho;
  for (const [i, t] of L.entries()) {
    const b = tablaDe(t, 'limpieza')!, C = b.columnas!, obs = C.find((c) => c.clase === 'corto')?.id ?? '', dia = t.completado!.dia, G = [...new Set(b.filas!.map((f) => f.grupo ?? ''))];
    if (i) p.pagina();
    p.texto('OPERACIONES', { x: x + w - 140, w: 140, y: p.y - 2, t: 8, b: true, centro: true }); p.y -= 8;
    await cabecera(p, m, w - 250, x); p.y += 34;
    p.caja(x + w - 240, p.y - 24, 90, 24, undefined, NEGRO); p.texto('03-F00062', { x: x + w - 240, w: 90, y: p.y - 15, t: 9, b: true, centro: true });
    p.texto('FECHA', { x: x + w - 140, y: p.y - 15, t: 8 });
    [...dia.slice(8), ...dia.slice(5, 7), ...dia.slice(2, 4)].forEach((q, k) => { const px = x + w - 108 + k * 16 + Math.floor(k / 2) * 6; p.caja(px, p.y - 20, 16, 16, undefined, NEGRO); p.texto(q, { x: px, w: 16, y: p.y - 15.5, t: 10, b: true, centro: true }); });
    p.y -= 32; p.texto('PARTE DE LIMPIEZA DE LA PLATAFORMA', { x, w, y: p.y - 9, t: 12, b: true, centro: true }); p.y -= 18;
    const total = b.filas!.length + G.length * 2, alto = Math.max(9, Math.min(13, (p.y - 100) / total));
    for (const g of G) {
      const F = b.filas!.filter((f) => (f.grupo ?? '') === g), cs = C.filter((c) => c.clase === 'elige' && F.some((f) => !f.solo || f.solo.includes(c.id))), W0 = 118, wc = 19, nc = cs.reduce((a, c) => a + c.opciones!.length, 0), cols = [W0, ...Array.from({ length: nc }, () => wc), w - W0 - nc * wc];
      // Dos líneas de cabecera: la pregunta y, debajo, las letras.
      let px = x + W0;
      p.caja(x, p.y - alto * 2, W0, alto * 2, GRISF, NEGRO); p.texto(p.parte((g || 'Estacionamiento').toUpperCase(), W0, 7.5, true)[0]!, { x, w: W0, y: p.y - alto - 2.5, t: 7.5, b: true, centro: true });
      for (const c of cs) { const q = c.opciones!.length * wc; p.caja(px, p.y - alto, q, alto, GRISF, NEGRO); p.texto(p.parte(c.texto.toUpperCase(), q + 4, 6, true)[0]!, { x: px, w: q, y: p.y - alto / 2 - 2, t: 6, b: true, centro: true }); c.opciones!.forEach((o, k) => { p.caja(px + k * wc, p.y - alto * 2, wc, alto, GRISF, NEGRO); p.texto(o, { x: px + k * wc, w: wc, y: p.y - alto * 1.5 - 2.5, t: 7, b: true, centro: true }); }); px += q; }
      p.caja(px, p.y - alto * 2, x + w - px, alto * 2, GRISF, NEGRO); p.texto('OBSERVACIONES', { x: px, w: x + w - px, y: p.y - alto - 2.5, t: 7.5, b: true, centro: true }); p.y -= alto * 2;
      p.rejilla(x, cols.map((q, k) => ({ t: '', w: q, centro: k < cols.length - 1 })), F.map((f) => [f.a, ...cs.flatMap((c) => { const v = celda(t, b, f, c.id); return c.opciones!.map((o) => (o === v ? 'X' : '')); }), obs ? celda(t, b, f, obs) : '']), { alto, t: Math.min(7.5, alto - 2.4) });
      p.y -= 5;
    }
    const min = minutos(t.horaInicio, t.horaFin), y = p.y - 8;
    [['Hora inicio:', t.horaInicio], ['Hora fin:', `${t.horaFin}${min ? ` (${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min)` : ''}`], ['Realizado por:', t.completado!.nombre]].forEach(([a, v], k) => { p.texto(a!, { x, y: y - k * 13, t: 8, b: true }); p.texto(v!, { x: x + 70, y: y - k * 13, t: 9 }); });
    p.texto('Firma:', { x: x + w / 2, y, t: 8, b: true }); p.texto(firma(t), { x: x + w / 2 + 34, y, t: 8 });
    if (t.informe) p.parte(t.informe, w / 2, 7.5).slice(0, 2).forEach((s, k) => p.texto(s, { x: x + w / 2, y: y - 13 - k * 9, t: 7.5 }));
    p.texto('B: buena    R: regular    M: mala        S: sí    N: no', { x, w, y: y - 42, t: 7.5, centro: true });
    const suyos = avisos.filter((a) => hecho(a) && a.completado!.dia === dia);
    if (suyos.length) { p.pagina(); p.texto(`Avisos de limpieza resueltos el ${enCorto(dia)}`, { x, y: p.y - 12, t: 12, b: true }); p.y -= 26; for (const a of suyos) await conFotos(p, a, fotos, 6); }
  }
  return p.guarda();
}
async function conFotos(p: Pliego, t: Trabajo, fotos: FotosDe, tope: number) {
  p.cabe(fotosDe(t).length ? 200 : 40);
  p.parrafo([t.numero, t.titulo, t.lugar, t.completado && enCorto(t.completado.dia), t.completado?.nombre].filter(Boolean).join(' · '), { b: true });
  if (t.informe) p.parrafo(t.informe);
  await soloFotos(p, [t], fotos, tope);
}
async function soloFotos(p: Pliego, l: Trabajo[], fotos: FotosDe, tope: number) {
  const im: { im: PDFImage; pie: string }[] = [];
  let faltan = 0;
  for (let i = 0; i < l.length; i += 6) { const g = l.slice(i, i + 6), F = await Promise.all(g.map(fotos)); for (const [j, t] of g.entries()) for (const [k] of fotosDe(t).slice(0, tope)) { const x = F[j]![k], q = x && (await p.imagen(x.bytes, x.tipo)); if (q) im.push({ im: q, pie: [t.titulo, t.completado && enCorto(t.completado.dia)].filter(Boolean).join(' · ') }); else faltan++; } }
  if (im.length) p.fotos(im);
  if (faltan) p.parrafo(`${faltan} ${faltan === 1 ? 'foto no se ha podido leer' : 'fotos no se han podido leer'} al crear este documento.`, { c: GRIS });
}

/* ---------- Resumen del día ---------- */
const suma = (l: Trabajo[], k: 'm2' | 'total' = 'm2') => l.reduce((a, t) => a + (t.pasada?.[k] ?? 0), 0);
/** `T`: los trabajos del mes hasta ese día. */
export async function pdfDiario(T: Trabajo[], Z: Zona[], dia: Dia, fotos: FotosDe, m: MarcaP): Promise<Uint8Array> {
  const del = T.filter((t) => !t.baja && (t.completado ? t.completado.dia === dia : t.previsto <= dia && (t.hasta || t.previsto) >= dia)), H = del.filter(hecho), F = (l: Trabajo['labor'][]) => del.filter((t) => t.labor && l.includes(t.labor));
  const p = await Pliego.crea({ logo: m.logo, titulo: 'Resumen de planificación diaria', sub: `Aeropuerto de ${m.aeropuerto} · ${enLargo(dia)} de ${dia.slice(0, 4)}`, en: m.en }), est = (t: Trabajo) => (hecho(t) ? `Hecho por ${t.completado!.nombre}` : t.estado === 'noaplica' ? `No aplica: ${t.motivo}` : 'Pendiente'), lista = (l: Trabajo[]) => p.tabla([{ t: 'Nº', w: 54 }, { t: 'Trabajo', w: 210 }, { t: 'Lugar', w: 120 }, { t: 'Situación', w: 140 }], l.map((t) => [t.numero ?? '', t.titulo, t.lugar, est(t)]));
  const extra = F(['extra']), av = F(['aviso', 'peligro']), ofi = del.filter((t) => t.tipo), des = H.filter((t) => t.labor === 'desbroce'), cor = H.filter((t) => t.labor === 'corte'), pun = F(['actuacion']), otras = del.filter((t) => !t.labor && !t.tipo);
  if (!del.length) p.parrafo('No hay nada previsto ni hecho ese día.', { c: GRIS });
  if (extra.length) { p.titulo('Actuación extraordinaria'); for (const t of extra) p.parrafo(frases([t.titulo, t.descripcion, est(t)])); }
  if (av.length) { p.titulo('Avisos y peligros', String(av.length)); lista(av); }
  if (ofi.length) { p.titulo('Partes y comprobaciones', `${ofi.filter(hecho).length} de ${ofi.length}`); lista(ofi); }
  if (des.length) {
    p.titulo('Desbroce', `${numero(suma(des))} m²`);
    const antes = (z: string) => suma(T.filter((t) => hecho(t) && t.zonaId === z && t.labor === 'desbroce' && t.completado!.dia <= dia));
    p.tabla([{ t: 'Zona', w: 210 }, { t: 'Hoy, m²', w: 80, der: true }, { t: 'De la zona', w: 70, der: true }, { t: 'En el mes, m²', w: 90, der: true }, { t: 'Técnico', w: 110 }], des.map((t) => [t.zona, numero(t.pasada!.m2), `${t.pasada!.total ? Math.round((t.pasada!.m2 / t.pasada!.total) * 100) : 0} %`, numero(antes(t.zonaId!)), t.completado!.nombre]));
  }
  if (cor.length) { p.titulo('Vallado', `${numero(suma(cor))} m`); p.tabla([{ t: 'Tramo', w: 300 }, { t: 'Metros', w: 80, der: true }, { t: 'Técnico', w: 140 }], cor.map((t) => [t.zona, numero(t.pasada?.m2 ?? 0), t.completado!.nombre])); }
  if (des.length + cor.length) { p.cabe(170); esquema(p, Z, new Set([...des, ...cor].map((t) => t.zonaId!)), { x: p.m, y: p.y - 150, w: p.ancho, h: 150 }, m.giro); p.y -= 164; }
  if (pun.length + otras.length) { p.titulo('Actuaciones puntuales', String(pun.length + otras.length)); lista([...pun, ...otras]); }
  const con = H.filter((t) => fotosDe(t).length);
  if (con.length) { p.titulo('Fotos'); await soloFotos(p, con, fotos, 4); }
  return p.guarda();
}

/* ---------- Informe mensual ---------- */
const y = (l: string[]) => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const dias = (l: Trabajo[]) => [...new Set(l.map((t) => t.completado!.dia))].sort();
/** Lo que se hizo entre dos días, contado con frases. La oficina lo corrige antes de entregar. */
export function textoSemana(T: Trabajo[], de: Dia, a: Dia): string {
  const H = T.filter((t) => hecho(t) && t.completado!.dia >= de && t.completado!.dia <= a), z = (l: string) => [...new Set(H.filter((t) => t.labor === l).map((t) => t.zona))], des = z('desbroce'), cor = z('corte'), pun = H.filter((t) => t.labor === 'actuacion' || t.labor === 'extra');
  return [des.length && `Se realizan trabajos de desbroce en ${y(des)}.`, cor.length && `Se corta la vegetación del vallado en ${y(cor)}.`, pun.length && `Actuaciones puntuales: ${y(pun.map((t) => t.titulo.replace(/\.$/, '')))}.`].filter(Boolean).join('\n') || 'Sin trabajos de desbroce registrados.';
}
export async function pdfInforme(mes: string, T0: Trabajo[], Z: Zona[], inf: Pick<Informe, 'semanas' | 'consideraciones'>, fotos: FotosDe, m: MarcaP): Promise<Uint8Array> {
  const T = T0.filter((t) => hecho(t) && t.completado!.dia.startsWith(mes)).sort(porDia), d = m.cfg.datos, tx = m.cfg.textos, S = semanasDe(mes);
  if (!T.length) nada('No hay nada hecho ese mes');
  const p = await Pliego.crea({ logo: m.logo, titulo: `Informe mensual · ${nombreMes(mes)}`, sub: [d.expediente && `Expediente ${d.expediente}`, `Aeropuerto de ${m.aeropuerto}`].filter(Boolean).join(' · '), en: m.en }), hay = (v: string) => v || 'Sin rellenar';
  // Portada
  const aj = m.ajeno && (await p.imagen(m.ajeno, 'image/jpeg'));
  p.y -= 60; if (aj) { const w = 200, h = (w * aj.height) / aj.width; p.p.drawImage(aj, { x: p.m, y: p.y - h, width: w, height: h }); p.y -= h + 30; }
  p.parrafo('INFORME MENSUAL', { t: 22, b: true, c: VERDE }); p.parrafo(nombreMes(mes), { t: 16, b: true }); p.y -= 16;
  p.tabla([{ t: '', w: 140 }, { t: '', w: 380 }], [['Título', hay(d.titulo)], ['Expediente', hay(d.expediente)], ['Servicio', hay(d.servicio)]], { sinCab: true, t: 11, min: 32 });
  p.y -= 40; firmas(p, p.m, [{ t: 'REALIZADO', n: d.empresa, f: d.responsable }, { t: 'FIRMA Y FECHA', n: '', f: '' }], p.ancho, 90);
  // Control de la documentación
  p.pagina(); p.titulo('Control de la documentación');
  p.tabla([{ t: '', w: 180 }, { t: '', w: 340 }], [...(['expediente', 'titulo', 'empresa', 'cif', 'inicio', 'responsable', 'director'] as const).map((k) => [DATO[k], hay(d[k])]), ['Mes', nombreMes(mes)]], { sinCab: true });
  if (m.cfg.contactos.length) { p.titulo('Contactos'); p.tabla([{ t: 'Nombre', w: 140 }, { t: 'Cargo', w: 140 }, { t: 'Teléfono', w: 90 }, { t: 'Correo', w: 160 }], m.cfg.contactos.map((c) => [c.nombre, c.cargo, c.telefono, c.correo])); }
  p.titulo('Contenido');
  for (const s of [TEXTO.objeto, TEXTO.alcance, TEXTO.localizacion, TEXTO.descripcion, '5. Seguimiento por semanas', ...S.map((q, i) => `5.${i + 1}. Semana ${q.n}, del ${enCorto(q.de)} al ${enCorto(q.a)}`), '6. Consideraciones']) p.parrafo(s);
  // 1 a 4
  p.pagina();
  for (const k of ['objeto', 'alcance', 'localizacion', 'descripcion'] as const) {
    p.titulo(TEXTO[k]); p.parrafo(tx[k] || 'Texto sin rellenar en los datos del contrato.', tx[k] ? {} : { c: GRIS });
    if (k === 'localizacion') { p.cabe(220); esquema(p, Z, new Set(), { x: p.m, y: p.y - 200, w: p.ancho, h: 200 }, m.giro); p.y -= 214; }
    p.y -= 6;
  }
  // 5
  p.pagina(); p.titulo('5. Seguimiento por semanas');
  for (const [i, q] of S.entries()) {
    const H = T.filter((t) => t.completado!.dia >= q.de && t.completado!.dia <= q.a), des = H.filter((t) => t.labor === 'desbroce'), cor = H.filter((t) => t.labor === 'corte'), pun = H.filter((t) => t.labor === 'actuacion' || t.labor === 'extra'), lim = H.filter((t) => tablaDe(t, 'limpieza')), pap = H.filter((t) => /papeleras/i.test(t.categoria)), avl = H.filter((t) => t.labor === 'aviso' && t.categoria === AVISOS[1]);
    if (i) { p.y -= 6; p.cabe(160); }
    p.parrafo(`Semana ${q.n}, del ${enCorto(q.de)} al ${enCorto(q.a)}`, { t: 13, b: true, c: VERDE });
    p.parrafo(inf.semanas[q.lunes] || textoSemana(T, q.de, q.a));
    if (des.length + cor.length) p.tabla([{ t: 'Fecha', w: 70 }, { t: 'Zona o tramo', w: 220 }, { t: 'Categoría', w: 130 }, { t: 'Medida', w: 90, der: true }], [...des, ...cor].sort(porDia).map((t) => [enCorto(t.completado!.dia), t.zona, t.lugar, cifraZ({ clase: t.labor === 'corte' ? 'vallado' : 'area' }, t.pasada?.m2 ?? 0)]));
    if (pun.length) { p.parrafo('Actuaciones puntuales', { b: true }); for (const t of pun) p.parrafo(frases([enCorto(t.completado!.dia), t.titulo, t.informe])); }
    await soloFotos(p, [...des, ...cor, ...pun, ...H.filter((t) => t.tipo && !tablaDe(t, 'limpieza') && !pap.includes(t))].filter((t) => fotosDe(t).length), fotos, 3);
    if (lim.length) { p.parrafo('Limpieza de plataforma', { b: true }); p.parrafo([tx.plataforma, `Partes cerrados: ${y(dias(lim).map((x) => enCorto(x).slice(0, 5)))}.`].filter(Boolean).join(' ')); }
    if (pap.length) { p.parrafo('Papeleras', { b: true }); p.parrafo(`Vaciado de papeleras los días ${y(dias(pap).map((x) => enCorto(x).slice(0, 5)))}.`); }
    if (avl.length) { p.parrafo('Avisos de limpieza', { b: true }); for (const t of avl) await conFotos(p, t, fotos, 4); }
  }
  // 6
  p.cabe(120); p.titulo('6. Consideraciones');
  const cab = T.filter((t) => t.labor === 'peligro' && t.categoria === CABLEADO);
  if (inf.consideraciones) p.parrafo(inf.consideraciones); else if (!cab.length) p.parrafo('Sin consideraciones este mes.');
  if (cab.length) { p.parrafo('Puntos con cableado eléctrico', { b: true }); for (const t of cab) await conFotos(p, t, fotos, 4); }
  return p.guarda();
}

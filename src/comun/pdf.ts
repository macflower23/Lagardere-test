// Lo justo para dibujar documentos: texto con saltos, tablas que siguen en la página siguiente e imágenes.
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';

export type Color = [number, number, number];
export const VERDE: Color = [0.17, 0.42, 0], GRIS: Color = [0.35, 0.4, 0.42], TINTA: Color = [0.1, 0.15, 0.16], SUAVE: Color = [0.94, 0.96, 0.93], GRISF: Color = [0.86, 0.86, 0.86], NEGRO: Color = [0, 0, 0], RAYA: Color = [0.8, 0.84, 0.84];
export interface Col { t: string; w: number; der?: boolean; centro?: boolean }
export type Celda = string | { imagenes: PDFImage[] };
/** `propia`: el documento sigue un modelo ajeno y dibuja su cabecera */
export interface Marca { logo?: Uint8Array; titulo: string; sub: string; en: string; propia?: boolean }

/** Las letras de serie no tienen todos los signos: se cambian por el más parecido. */
export const limpia = (t: string) => t.replace(/[\u2212\u2010\u2011]/g, '-').replace(/\u202f|\u00a0|\t/g, ' ').replace(/[^\n\u0020-\u007e\u00a1-\u00ff€‚„…–—‘’“”•™]/gu, '?');

export class Pliego {
  y = 0;
  readonly m = 40;
  readonly #d: PDFDocument;
  readonly #n: PDFFont;
  readonly #b: PDFFont;
  readonly #marca: Marca;
  readonly #logo: PDFImage | undefined;
  readonly #tam: [number, number];
  p!: PDFPage;
  private constructor(d: PDFDocument, n: PDFFont, b: PDFFont, marca: Marca, logo: PDFImage | undefined, tumbado: boolean) {
    this.#d = d; this.#n = n; this.#b = b; this.#marca = marca; this.#logo = logo; this.#tam = tumbado ? [841.89, 595.28] : [595.28, 841.89];
    this.pagina();
  }
  static async crea(marca: Marca, tumbado = false) {
    const d = await PDFDocument.create(), f = new Date(marca.en);
    d.setTitle(limpia(`${marca.titulo} ${marca.sub}`)); d.setAuthor('Saidres de Trasdeza'); d.setLanguage('es-ES'); d.setCreationDate(f); d.setModificationDate(f); d.setProducer('Saidres'); d.setCreator('Saidres');
    return new Pliego(d, await d.embedFont(StandardFonts.Helvetica), await d.embedFont(StandardFonts.HelveticaBold), marca, marca.logo && await d.embedJpg(marca.logo), tumbado);
  }
  get ancho() { return this.#tam[0] - this.m * 2; }
  get pie() { return 48; }
  async imagen(b: Uint8Array, tipo: string): Promise<PDFImage | null> {
    try { return tipo === 'image/png' ? await this.#d.embedPng(b) : tipo === 'image/jpeg' ? await this.#d.embedJpg(b) : null; } catch { return null; }
  }
  /** Añade tal cual las páginas de otro PDF. */
  async anexa(b: Uint8Array): Promise<boolean> {
    try {
      const o = await PDFDocument.load(b), l = await this.#d.copyPages(o, o.getPageIndices());
      for (const x of l) this.#d.addPage(x);
      return true;
    } catch { return false; }
  }
  pagina() {
    const [w, h] = this.#tam, m = this.m;
    this.p = this.#d.addPage([w, h]);
    if (this.#marca.propia) { this.y = h - 32; return; }
    const lh = 34;
    if (this.#logo) this.p.drawImage(this.#logo, { x: m, y: h - m - lh, height: lh, width: (this.#logo.width / this.#logo.height) * lh });
    this.texto(this.#marca.titulo, { x: m, w: this.ancho, y: h - m - 12, t: 14, b: true, der: true });
    this.texto(this.#marca.sub, { x: m, w: this.ancho, y: h - m - 28, t: 10, c: GRIS, der: true });
    this.p.drawLine({ start: { x: m, y: h - m - lh - 10 }, end: { x: w - m, y: h - m - lh - 10 }, thickness: 2, color: rgb(...VERDE) });
    this.y = h - m - lh - 30;
  }
  cabe(alto: number) { if (this.y - alto < this.pie) { this.pagina(); return false; } return true; }
  parte(t: string, w: number, tam: number, b = false): string[] {
    const f = b ? this.#b : this.#n, l: string[] = [];
    for (const parrafo of limpia(t).split('\n')) {
      let a = '';
      for (let pal of parrafo.split(' ')) {
        while (f.widthOfTextAtSize(pal, tam) > w && pal.length > 1) {
          if (a) { l.push(a); a = ''; }
          let n = pal.length - 1;
          while (n > 1 && f.widthOfTextAtSize(pal.slice(0, n), tam) > w) n--;
          l.push(pal.slice(0, n));
          pal = pal.slice(n);
        }
        const j = a ? `${a} ${pal}` : pal;
        if (f.widthOfTextAtSize(j, tam) > w) { l.push(a); a = pal; } else a = j;
      }
      l.push(a);
    }
    return l;
  }
  texto(t: string, o: { x: number; y: number; w?: number; t?: number; b?: boolean; c?: Color; der?: boolean; centro?: boolean }) {
    const f = o.b ? this.#b : this.#n, s = o.t ?? 10, q = limpia(t).replace(/\n/g, ' '), an = f.widthOfTextAtSize(q, s), x = o.der ? o.x + (o.w ?? 0) - an : o.centro ? o.x + ((o.w ?? 0) - an) / 2 : o.x;
    this.p.drawText(q, { x, y: o.y, size: s, font: f, color: rgb(...(o.c ?? TINTA)) });
  }
  caja(x: number, y: number, w: number, h: number, c?: Color, borde?: Color) {
    this.p.drawRectangle({ x, y, width: w, height: h, ...(c && { color: rgb(...c) }), ...(borde && { borderColor: rgb(...borde), borderWidth: 0.75 }) });
  }
  titulo(t: string, der = '') {
    this.cabe(70);
    this.caja(this.m, this.y - 22, this.ancho, 22, SUAVE);
    this.texto(t, { x: this.m + 8, y: this.y - 15, t: 11, b: true, c: VERDE });
    if (der) this.texto(der, { x: this.m, w: this.ancho - 8, y: this.y - 15, t: 11, b: true, der: true });
    this.y -= 26;
  }
  parrafo(t: string, o: { t?: number; b?: boolean; c?: Color } = {}) {
    const s = o.t ?? 10;
    for (const l of this.parte(t, this.ancho - 16, s, o.b)) { this.cabe(s + 4); this.texto(l, { ...o, x: this.m + 8, y: this.y - s }); this.y -= s + 4; }
    this.y -= 4;
  }
  tabla(cols: Col[], filas: Celda[][], { t = 9, min = 20, sinCab = false }: { t?: number; min?: number; sinCab?: boolean } = {}) {
    const total = cols.reduce((s, c) => s + c.w, 0), W = cols.map((c) => (c.w / total) * this.ancho), X = W.map((_, i) => this.m + W.slice(0, i).reduce((a, b) => a + b, 0));
    const cab = () => {
      if (sinCab) return;
      cols.forEach((c, i) => this.texto(c.t, { x: X[i]! + 6, w: W[i]! - 12, y: this.y - 13, t: t - 0.5, b: true, c: GRIS, der: !!c.der, centro: !!c.centro }));
      this.y -= 18;
      this.p.drawLine({ start: { x: this.m, y: this.y }, end: { x: this.m + this.ancho, y: this.y }, thickness: 0.75, color: rgb(...GRIS) });
    };
    this.cabe(18 + min);
    cab();
    for (const f of filas) {
      const max = Math.floor((this.#tam[1] - 160) / (t + 3)), L = f.map((c, i) => { if (typeof c !== 'string') return []; const l = this.parte(c, W[i]! - 12, t); return l.length > max ? [...l.slice(0, max - 1), '…'] : l; });
      const alto = Math.max(min, ...L.map((l) => l.length * (t + 3) + 8));
      if (!this.cabe(alto)) cab();
      f.forEach((c, i) => {
        if (typeof c !== 'string') {
          const lado = min - 10;
          c.imagenes.forEach((im, k) => { const e = Math.min(lado / im.width, lado / im.height), w = im.width * e, h = im.height * e; this.p.drawImage(im, { x: X[i]! + 6 + k * (lado + 4) + (lado - w) / 2, y: this.y - alto / 2 - h / 2, width: w, height: h }); });
          return;
        }
        const l = L[i]!, y0 = this.y - alto / 2 + (l.length * (t + 3)) / 2 - t + 0.5;
        l.forEach((x, k) => this.texto(x, { x: X[i]! + 6, w: W[i]! - 12, y: y0 - k * (t + 3), t, der: !!cols[i]!.der, centro: !!cols[i]!.centro }));
      });
      this.y -= alto;
      this.p.drawLine({ start: { x: this.m, y: this.y }, end: { x: this.m + this.ancho, y: this.y }, thickness: 0.5, color: rgb(...RAYA) });
    }
    this.y -= 14;
  }
  /** Trazo libre en puntos del papel, con la «y» hacia arriba. */
  trazo(l: [number, number][], o: { c?: Color; w?: number; relleno?: Color; op?: number; cierra?: boolean; raya?: number[] }) {
    if (l.length < 2) return;
    const h = this.#tam[1], d = l.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${(h - y).toFixed(2)}`).join('') + (o.cierra ? 'Z' : '');
    this.p.drawSvgPath(d, { x: 0, y: h, ...(o.relleno && { color: rgb(...o.relleno), opacity: o.op ?? 1 }), ...(o.c && { borderColor: rgb(...o.c), borderWidth: o.w ?? 0.75 }), ...(o.raya && { borderDashArray: o.raya }) });
  }
  mide(t: string, tam: number, b = false) { return (b ? this.#b : this.#n).widthOfTextAtSize(limpia(t), tam); }
  /** Cuadrícula con todos los bordes, como en los modelos en papel. Las filas miden todas lo mismo. */
  rejilla(x: number, cols: Col[], filas: string[][], o: { alto: number; t?: number; cab?: number; b?: boolean; prim?: boolean }) {
    const t = o.t ?? 9;
    const fila = (l: string[], alto: number, cab: boolean) => { let px = x; l.forEach((v, i) => { const c = cols[i]!; this.caja(px, this.y - alto, c.w, alto, cab ? GRISF : undefined, NEGRO); const L = this.parte(v, c.w - 6, t, cab || (!!o.prim && !i)).slice(0, Math.max(1, Math.floor((alto - 2) / (t + 1.5)))); L.forEach((s, k) => this.texto(s, { x: px + 3, w: c.w - 6, y: this.y - alto / 2 + (L.length * (t + 1.5)) / 2 - t + 0.8 - k * (t + 1.5), t, b: cab || (!!o.prim && !i), centro: cab || !!c.centro })); px += c.w; }); this.y -= alto; };
    if (o.cab) fila(cols.map((c) => c.t), o.cab, true);
    for (const f of filas) fila(f, o.alto, false);
  }
  /** Fotos de tres en tres, enteras y con su pie. */
  fotos(l: { im: PDFImage; pie: string }[]) {
    const n = 3, g = 10, w = (this.ancho - g * (n - 1)) / n, h = w * 0.75;
    for (let i = 0; i < l.length; i += n) {
      this.cabe(h + 22);
      l.slice(i, i + n).forEach(({ im, pie }, k) => {
        const x = this.m + k * (w + g), e = Math.min(w / im.width, h / im.height);
        this.caja(x, this.y - h, w, h, SUAVE);
        this.p.drawImage(im, { x: x + (w - im.width * e) / 2, y: this.y - h + (h - im.height * e) / 2, width: im.width * e, height: im.height * e });
        this.texto(this.parte(pie, w, 8)[0]!, { x, w, y: this.y - h - 11, t: 8, c: GRIS, centro: true });
      });
      this.y -= h + 22;
    }
    this.y -= 6;
  }
  /** Una barra por línea, con su nombre, su detalle y su cifra. */
  barras(l: { t: string; sub: string; n: number; texto: string }[]) {
    const max = Math.max(1, ...l.map((x) => x.n)), wt = this.ancho * 0.5, wb = this.ancho * 0.4;
    for (const x of l) {
      this.cabe(34);
      this.texto(this.parte(x.t, wt - 12, 9, true)[0]!, { x: this.m + 6, y: this.y - 13, t: 9, b: true });
      this.texto(this.parte(x.sub, wt - 12, 8)[0]!, { x: this.m + 6, y: this.y - 25, t: 8, c: GRIS });
      this.caja(this.m + wt, this.y - 23, Math.max(2, (x.n / max) * wb), 12, VERDE);
      this.texto(x.texto, { x: this.m, w: this.ancho - 6, y: this.y - 21, t: 10, b: true, der: true });
      this.y -= 32;
    }
    this.y -= 8;
  }
  async guarda(): Promise<Uint8Array> {
    const l = this.#d.getPages();
    l.forEach((p, i) => { const s = `Página ${i + 1} de ${l.length}`, w = this.#n.widthOfTextAtSize(s, 8); p.drawText(s, { x: p.getWidth() / 2 - w / 2, y: 22, size: 8, font: this.#n, color: rgb(...GRIS) }); });
    return this.#d.save();
  }
}
/** Varios documentos en uno solo, en el orden dado. */
export async function junta(l: Uint8Array[]): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  for (const b of l) { const o = await PDFDocument.load(b); for (const p of await d.copyPages(o, o.getPageIndices())) d.addPage(p); }
  return d.save();
}

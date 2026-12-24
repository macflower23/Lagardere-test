// Lee lo que dicen las hojas de cálculo, sin formato, para poder verlas sin salir de la app.
import { strFromU8, unzipSync } from 'fflate';

export interface HojaLeida { nombre: string; filas: string[][] }
const MAXF = 500, MAXC = 40;
const xml = (b: Uint8Array | undefined) => (b ? new DOMParser().parseFromString(strFromU8(b), 'application/xml') : null);
const de = (x: Element | Document | null, n: string) => (x ? [...x.getElementsByTagNameNS('*', n)] : []);
const columna = (r: string) => [...r.replace(/\d/g, '')].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0) - 1;
const bonito = (v: string) => { const n = Number(v); return v !== '' && Number.isFinite(n) ? n.toLocaleString('es-ES', { maximumFractionDigits: 4 }) : v; };

export function leeHojas(b: Uint8Array, tipo: string): HojaLeida[] {
  if (tipo === 'text/csv') {
    const t = strFromU8(b), sep = (t.split('\n')[0]?.split(';').length ?? 0) > 1 ? ';' : ',';
    return [{ nombre: 'Hoja', filas: t.split(/\r?\n/).slice(0, MAXF).map((l) => l.split(sep).slice(0, MAXC).map((c) => c.replace(/^"|"$/g, ''))) }];
  }
  let suma = 0;
  const z = unzipSync(b, { filter: (f) => { const vale = /\.xml(\.rels)?$/.test(f.name) && !/styles|theme|drawing/.test(f.name); if (vale) suma += f.originalSize; if (suma > 60e6) throw new Error('Demasiado grande'); return vale; } });
  if (z['content.xml']) return de(xml(z['content.xml']), 'table').map((t) => ({
    nombre: t.getAttribute('table:name') ?? 'Hoja',
    filas: quitaCola(de(t, 'table-row').slice(0, MAXF).map((f) => {
      const l: string[] = [];
      for (const c of [...f.children].filter((x) => /table-cell$/.test(x.localName))) { const v = de(c, 'p').map((p) => p.textContent).join(' '); for (let k = Math.min(Number(c.getAttribute('table:number-columns-repeated') ?? 1), MAXC - l.length); k > 0; k--) l.push(v); }
      return l;
    })),
  }));
  const textos = de(xml(z['xl/sharedStrings.xml']), 'si').map((s) => de(s, 't').map((t) => t.textContent).join(''));
  const rel = Object.fromEntries(de(xml(z['xl/_rels/workbook.xml.rels']), 'Relationship').map((r) => [r.getAttribute('Id'), (r.getAttribute('Target') ?? '').replace(/^\/?(xl\/)?/, 'xl/')]));
  return de(xml(z['xl/workbook.xml']), 'sheet').map((s) => ({
    nombre: s.getAttribute('name') ?? 'Hoja',
    filas: quitaCola(de(xml(z[rel[s.getAttribute('r:id') ?? ''] ?? '']), 'row').slice(0, MAXF).map((f) => {
      const l: string[] = [];
      for (const c of de(f, 'c')) { const k = columna(c.getAttribute('r') ?? 'A1'), t = c.getAttribute('t'), v = de(c, 'v')[0]?.textContent ?? ''; if (k < MAXC) l[k] = t === 's' ? (textos[Number(v)] ?? '') : t === 'inlineStr' ? de(c, 't').map((x) => x.textContent).join('') : t === 'str' ? v : bonito(v); }
      return Array.from(l, (x) => x ?? '');
    })),
  }));
}
function quitaCola(f: string[][]): string[][] {
  const vacia = (l: string[]) => l.every((c) => !c.trim());
  while (f.length && vacia(f.at(-1)!)) f.pop();
  const an = Math.max(0, ...f.map((l) => l.findLastIndex((c) => c.trim()) + 1));
  return f.map((l) => Array.from({ length: an }, (_, i) => l[i] ?? ''));
}

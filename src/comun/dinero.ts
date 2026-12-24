// El dinero son céntimos enteros. Nunca se suma con decimales.
export type Centimos = number;

export const esImporte = (v: unknown): v is Centimos => Number.isSafeInteger(v);

export function eur(c: Centimos): string {
  const t = (Math.abs(c) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
  return `${c < 0 ? '−' : ''}${t} €`;
}

/** Lee un número escrito a la española: «1.234,56», «12,5», «46.7». null si no se entiende. */
export function leeNumero(texto: string): number | null {
  let t = texto.trim().replace(/\s|€/g, '').replace('−', '-');
  if (!/^-?[\d.,]+$/.test(t)) return null;
  const coma = t.lastIndexOf(',');
  if (coma >= 0) {
    if (t.indexOf(',') !== coma || !/^-?(\d+|\d{1,3}(\.\d{3})+)?,\d*$/.test(t)) return null;
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) && /\d/.test(t) ? n : null;
}

/** Redondeo de medio céntimo hacia fuera de cero, sin los errores de los decimales binarios. */
export const redondea = (n: number): number => {
  const r = Math.sign(n) * Math.round(Number((Math.abs(n)).toPrecision(15)));
  return r === 0 ? 0 : r;
};
export function leeImporte(texto: string): Centimos | null {
  const n = leeNumero(texto);
  return n === null ? null : redondea(n * 100);
}
/** Cantidad por precio, redondeado al céntimo en cada línea. */
export const porCantidad = (cantidad: number, precio: Centimos): Centimos => redondea(cantidad * precio);
export const numero = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: 3, useGrouping: 'always' });
